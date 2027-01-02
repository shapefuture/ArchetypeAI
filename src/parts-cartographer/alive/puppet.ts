/**
 * The puppet: a real button whose body carries the feeling. Near, tap (three in a row are three different answers), hold,
 * stroke, pull, and the keyboard each have an answer, a threshold and an end. It writes no copy: it says what happened
 * through `tell`, and the page answers with words. Its state is in the DOM: `data-pose`, `data-act`.
 */
import { backLayer, clockNow, dropLayer, each, later, Spring, type Layer } from './clock';
import { CAST, type Kind, type Moment, type Pose } from './cast';
import { found } from './finds';
import * as mark from './marks';
import { motionNow } from './motion';
import { C } from './pack';
import { motif, sfx } from './sound';

/** The character itself (cosmos/live.ts): the puppet tells it what to show, and moves it about. */
export interface Actor { show(pose: Pose): void; hold(on: boolean): void; face(x: number, y?: number): void; swing(): void; /** A hand in its fur, or none. */ touch(x?: number, y?: number): void; /** Its fur is left behind. */ push(x: number, y: number): void }
export interface PuppetParts { actor: Actor; root: HTMLElement; rig: HTMLElement; card: HTMLButtonElement; ground: HTMLElement; back: HTMLCanvasElement; guest: HTMLElement | null }
const HOLD = 480;
const AGAIN = 6; // seconds in which another tap continues the last
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

export class Puppet {
  private squash = new Spring(1, 520, 15);
  private tilt = new Spring(0, 260, 10);
  private pop = new Spring(1, 300, 12);
  private breath = new Spring(1, 30, 7);
  private lean = new Spring(0, 120, 14);
  private pullX = new Spring(0, 700, 18);
  private pullY = new Spring(0, 700, 18);
  private height = 0; // above the ground, in pixels
  private rise = 0; // pixels a second
  private layer: Layer;
  private running = false;
  private gone = false;
  private act = 0; // what is left of an older act is cancelled
  private press = 0;
  private from: { x: number; y: number; id: number } | null = null;
  private pulling = false;
  private hugging = false;
  private hugs = 0;
  private skipClick = false;
  private tapped = -1e9;
  private streak = 0;
  private noticed = -1e9;
  private strokeWay = 0;
  private strokeAt: { x: number; y: number; t: number } | null = null;
  private stroking = false;
  private strokeEnd: (() => void) | null = null;
  private thinking = false;
  private rest: Pose = 'idle';
  private undo: (() => void)[] = [];
  /** How warm the critic is: 0 guarded, 1 bashful, 2 warm for good. */
  private warmth = 0;

  constructor(private el: PuppetParts, readonly kind: Kind, private tell: (moment: Moment) => void, private guestKind: Kind) {
    this.layer = backLayer(el.back);
    const { root, card } = el;
    const on = <K extends keyof HTMLElementEventMap>(target: HTMLElement | Document | Window, type: K | string, run: (event: never) => void, options?: AddEventListenerOptions) => {
      target.addEventListener(type, run as unknown as EventListener, options);
      this.undo.push(() => target.removeEventListener(type, run as unknown as EventListener, options));
    };
    on(root, 'pointerenter', (event: PointerEvent) => this.near(event));
    on(root, 'pointermove', (event: PointerEvent) => this.over(event), { passive: true });
    on(root, 'pointerleave', () => { this.lean.to = 0; this.el.actor.face(0); this.el.actor.touch(); this.strokeAt = null; this.strokeWay = 0; this.wake(); });
    on(card, 'pointerdown', (event: PointerEvent) => this.down(event));
    on(card, 'pointermove', (event: PointerEvent) => this.drag(event));
    on(card, 'pointerup', () => this.release(true));
    // Whatever takes the hand away ends the gesture: nothing may be left hugged or pulled.
    for (const type of ['pointercancel', 'lostpointercapture', 'blur']) on(card, type, () => this.release(false));
    on(document, 'visibilitychange', () => { if (document.hidden) this.release(false); });
    on(window, 'blur', () => this.release(false));
    on(card, 'click', () => { if (this.skipClick) { this.skipClick = false; return; } this.tap(); });
    on(card, 'contextmenu', (event: Event) => event.preventDefault());
    let key = '';
    on(card, 'keydown', (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (event.repeat || key) return;
      key = event.key;
      this.hold();
    });
    on(card, 'keyup', (event: KeyboardEvent) => {
      if (event.key !== key) return;
      event.preventDefault();
      key = '';
      const hugged = this.hugging;
      this.release(false);
      if (!hugged) this.tap();
    });
    on(card, 'blur', () => { key = ''; });
  }
  dispose(): void { this.gone = true; this.act += 1; this.hugging = false; for (const undo of this.undo) undo(); dropLayer(this.layer); }

  /* ---------- what it can show ---------- */
  private show(pose: Pose): void {
    this.el.actor.show(pose);
    this.el.root.dataset.pose = pose;
  }
  private say(act: string, moment?: Moment): void { this.el.root.dataset.act = act; if (moment) this.tell(moment); }
  /** A point beside the character, in halves of its own size, in page pixels. */
  private at(dx = 0, dy = 0) { const { left, top, width } = this.el.rig.getBoundingClientRect(); return { x: left + width / 2 + (dx * width) / 2, y: top + width / 2 + (dy * width) / 2, w: width }; }
  private beats(steps: [number, () => void][]): void {
    const mine = ++this.act;
    for (const [ms, beat] of steps) { if (ms <= 0) beat(); else later(ms, () => { if (mine === this.act && !this.gone) beat(); }); }
  }
  private settle(): void { this.show(this.rest); this.el.root.dataset.act = 'rest'; }
  private jump(speed: number): void { if (motionNow() !== 'still') { this.rise = Math.max(this.rise, speed); this.el.actor.push(0, -speed / 160); this.wake(); } }
  private kick(change: () => void): void { if (motionNow() === 'still') return; change(); this.wake(); }

  get busy(): boolean { return this.hugging || this.pulling || this.stroking || this.el.root.dataset.act !== 'rest' || clockNow() - this.tapped < 2.5; }

  /* ---------- near ---------- */
  private near(event: PointerEvent): void {
    if (event.pointerType === 'touch' || clockNow() - this.noticed < 3) return;
    this.noticed = clockNow();
    this.blink();
  }
  private over(event: PointerEvent): void {
    if (event.pointerType === 'touch' || motionNow() === 'still') return;
    const box = this.el.rig.getBoundingClientRect();
    const side = clamp((event.clientX - box.left - box.width / 2) / (box.width / 2), -1.5, 1.5);
    this.lean.to = side * 2; this.el.actor.touch(event.clientX, event.clientY);
    if (!this.pulling) this.el.actor.face(side / 1.5, clamp((box.top + box.height * 0.5 - event.clientY) / box.height, -1, 1));
    this.wake();
    if (event.buttons || this.hugging) { this.strokeAt = null; return; }
    // A stroke: a slow hand going to and fro over it, with no button pressed.
    const last = this.strokeAt;
    this.strokeAt = { x: event.clientX, y: event.clientY, t: event.timeStamp };
    if (!last) return;
    const way = Math.hypot(event.clientX - last.x, event.clientY - last.y);
    const pace = (way / Math.max(1, event.timeStamp - last.t)) * 1000;
    if (pace < 30 || pace > 420) { if (pace > 900) this.strokeWay = 0; return; }
    this.strokeWay += way;
    if (this.strokeWay < 150) return;
    if (!this.stroking && !this.busy) this.startStroke();
    if (this.stroking) this.keepStroking();
  }
  private startStroke(): void {
    this.stroking = true;
    const mine = ++this.act;
    this.show('blink');
    this.say('stroke', 'stroke');
    found(`purr:${this.kind}`);
    const purr = () => { if (!this.stroking || mine !== this.act || this.gone) return; sfx.purr(); this.kick(() => { this.breath.v += 0.05; }); later(240, purr); };
    purr();
  }
  private keepStroking(): void {
    this.strokeEnd?.();
    this.strokeEnd = later(650, () => { if (!this.stroking) return; this.stroking = false; this.strokeWay = 0; this.act += 1; this.settle(); });
  }

  /* ---------- the hand ---------- */
  private down(event: PointerEvent): void {
    if (event.button > 0) return;
    this.from = { x: event.clientX, y: event.clientY, id: event.pointerId };
    if (this.stroking) { this.stroking = false; this.strokeWay = 0; this.settle(); }
    this.hold();
  }
  private hold(): void {
    this.kick(() => { this.squash.to = 0.92; });
    const mine = ++this.press;
    later(HOLD, () => { if (mine === this.press && !this.gone && !this.pulling) this.hug(); });
  }
  private drag(event: PointerEvent): void {
    if (!this.from || this.hugging || motionNow() === 'still') return;
    const dx = event.clientX - this.from.x; const dy = event.clientY - this.from.y; const d = Math.hypot(dx, dy);
    if (!this.pulling) {
      if (d < 14) return;
      this.pulling = true; this.press += 1; this.act += 1;
      this.el.card.setPointerCapture?.(this.from.id);
      this.squash.to = 1; this.show('startled'); this.say('pull', 'pull');
    }
    const give = 0.62 / (1 + d / 150); // the further, the more it resists
    this.pullX.to = dx * give; this.pullY.to = dy * give;
    this.el.actor.face(clamp(dx / 110, -1.2, 1.2), clamp(-dy / 160, -1, 1));
    this.wake();
  }
  private release(byHand: boolean): void {
    this.press += 1;
    this.from = null;
    this.kick(() => { this.squash.to = 1; });
    if (this.pulling) {
      this.pulling = false;
      this.pullX.to = this.pullY.to = 0;
      this.el.actor.face(0);
      if (byHand) this.ignoreClick();
      sfx.boing();
      this.beats([[380, () => this.settle()]]);
      this.wake();
    }
    if (this.hugging) this.letGo(byHand);
  }
  private ignoreClick(): void { this.skipClick = true; later(400, () => { this.skipClick = false; }); }

  /* ---------- hold: a hug ---------- */
  private hug(): void {
    this.hugging = true;
    this.hugs = 0;
    this.act += 1;
    this.show('happy');
    this.el.actor.hold(true);
    this.say('hug', 'hug');
    found(`hug:${this.kind}`);
    this.kick(() => { this.squash.to = 0.87; });
    const heartbeat = () => { // about 73 a minute: lub, dub, rest
      if (!this.hugging || this.gone) return;
      this.hugs += 1;
      const top = this.at(0, -0.9); const u = top.w / 190;
      sfx.beat(); later(170, () => { if (this.hugging) sfx.beat(true); });
      this.kick(() => { this.squash.v -= 1.1; });
      mark.hearts(top.x, top.y, { n: this.hugs === 3 ? 5 : 2, size: 11 * u, spread: 48 * u, rise: 34 * u, life: 0.95, gap: 0.12 });
      if (this.hugs === 3) this.el.root.dataset.act = 'hug-deep';
      later(820, heartbeat);
    };
    heartbeat();
  }
  private letGo(byHand: boolean): void {
    this.hugging = false;
    this.el.actor.hold(false);
    if (byHand) this.ignoreClick();
    const top = this.at(0, -0.95); const u = top.w / 190;
    this.kick(() => { this.pop.x = 0.92; this.tilt.v = 46; });
    mark.hearts(top.x, top.y, { n: 5, size: 12 * u, spread: 70 * u, rise: 44 * u, life: 1.05 });
    if (this.kind === 'critic') { this.warmth = 2; this.rest = 'happy'; } // a hug leaves it warm for good
    this.beats([[1700, () => this.settle()]]);
  }

  /* ---------- tap ---------- */
  private tap(): void {
    this.streak = clockNow() - this.tapped < AGAIN ? this.streak + 1 : 1;
    this.tapped = clockNow();
    const turn = ((this.streak - 1) % 3) + 1;
    const peak = this.perform();
    const mine = this.act;
    if (turn > 1) later(peak, () => { if (mine === this.act && !this.gone) { if (turn === 2) this.overdo(); else this.visit(); } });
  }
  /** The kind's own act. Returns when its top is, in ms. */
  private perform(): number {
    const u = this.at().w / 190; const p = (dx: number, dy: number) => this.at(dx, dy);
    const end = (ms: number): [number, () => void] => [ms, () => { this.settle(); this.kick(() => { this.pop.x = 0.95; }); }];
    switch (this.kind) {
      case 'critic': {
        if (this.warmth === 0) {
          this.warmth = 1;
          this.beats([[0, () => { this.show('startled'); this.say('act', 'start'); this.kick(() => { this.squash.x = 1.14; }); this.jump(430); const a = p(-1.02, -0.8); const b = p(1.02, -0.5); mark.bang(a.x, a.y, { size: 27 * u }); mark.bolt(b.x, b.y, { size: 26 * u, rot: 0.3 }); }],
            [700, () => { this.show('bashful'); this.say('act', 'top'); this.kick(() => { this.squash.x = 0.93; this.tilt.v = -46; }); const a = p(0.95, -0.62); mark.drops(a.x, a.y, { n: 3, size: 10 * u, spread: 30 * u, fall: 54 * u, life: 0.8 }); }], end(2600)]);
          return 900;
        }
        const first = this.warmth === 1;
        this.warmth = 2; this.rest = 'happy';
        this.beats([[0, () => { this.show('happy'); this.say('act', 'warm'); const c = p(0, 0); const h = p(0.86, -0.78); if (first) { this.kick(() => { this.pop.x = 0.86; }); mark.rays(c.x, c.y, { r: c.w * 0.56, size: c.w * 0.18, n: 12, life: 1, layer: this.layer }); } else this.kick(() => { this.squash.x = 0.92; this.tilt.v = 50; }); mark.hearts(h.x, h.y, { n: first ? 2 : 1, size: 9 * u, spread: 12 * u, rise: 30 * u, col: C.yellow, gap: 0.14 }); }], end(1500)]);
        return 350;
      }
      case 'soother':
        this.beats([[0, () => { this.show('bright'); this.say('act', 'start'); this.kick(() => { this.squash.x = 1.1; }); this.jump(240); }],
          [250, () => { this.show('happy'); this.say('act', 'top'); this.kick(() => { this.squash.x = 0.84; }); const l = p(-1, 0.4); const r = p(1, 0.4); const top = p(0, -0.95); mark.hearts(top.x, top.y, { n: 5, size: 12 * u, spread: 66 * u, rise: 38 * u, life: 1 }); mark.clouds(l.x, l.y, { dir: -1, size: 13 * u, far: 24 * u, col: C.mist }); mark.clouds(r.x, r.y, { dir: 1, size: 13 * u, far: 24 * u, col: C.mist }); }], end(1900)]);
        return 640;
      case 'explorer':
        this.beats([[0, () => { this.show('ready'); this.say('act', 'start'); this.kick(() => { this.squash.to = 0.8; }); }],
          [300, () => { this.show('bright'); this.el.actor.swing(); this.say('act', 'top'); this.kick(() => { this.squash.to = 1; this.squash.x = 1.16; }); this.jump(560); const g = p(0, 0.8); const s = p(0.5, -0.62); mark.streaks(g.x, g.y, { n: 6, size: 30 * u, spread: g.w * 0.62, layer: this.layer }); mark.stars(s.x, s.y, { n: 5, size: 9 * u, far: 58 * u, dir: -1.1, arc: 2.2, fall: 80 * u, life: 0.85 }); }], end(2000)]);
        return 950;
      case 'planner':
        this.beats([[0, () => { this.show('aim'); this.say('act', 'start'); this.kick(() => { this.squash.x = 1.08; this.tilt.v = -44; }); }],
          [420, () => { this.show('bright'); this.say('act', 'top'); this.kick(() => { this.squash.x = 0.9; this.tilt.v = 60; }); const c = p(-1.05, -0.42); const a = p(-0.4, -1); mark.check(c.x, c.y, { size: 28 * u, life: 1.05 }); mark.plane(a.x, a.y, { size: 16 * u, far: 74 * u, dir: -2.55 }); }], end(1900)]);
        return 860;
      case 'pleaser':
        this.beats([[0, () => { this.show('bright'); this.say('act', 'start'); this.kick(() => { this.pop.x = 0.9; }); const c = p(0, 0.1); const h = p(-0.7, -0.95); mark.heartPulse(c.x, c.y, { from: c.w * 0.38, to: c.w * 0.7, width: 9 * u, life: 0.65, layer: this.layer }); mark.hearts(h.x, h.y, { n: 3, size: 11 * u, spread: 24 * u, rise: 30 * u, col: C.pink }); }],
          [800, () => { this.show('happy'); this.say('act', 'top'); this.kick(() => { this.squash.x = 0.93; this.tilt.v = 44; }); [[1, -0.42, 13], [-1.02, 0.12, 11], [0.92, 0.6, 9]].forEach(([dx, dy, size], i) => later(i * 120, () => { const q = p(dx, dy); mark.blossom(q.x, q.y, { size: size * u }); })); }], end(2300)]);
        return 1150;
      case 'freespirit':
        this.beats([[0, () => { this.show('ready'); this.say('act', 'start'); this.kick(() => { this.squash.to = 0.82; }); }],
          [280, () => { this.show('bright'); this.say('act', 'top'); this.kick(() => { this.squash.to = 1; this.squash.x = 1.16; this.tilt.v = 130; }); this.jump(540); const c = p(0, -0.9); mark.confetti(c.x, c.y, { n: 16, size: 7.5 * u, far: 78 * u, fall: 200 * u, arc: Math.PI * 1.3, life: 1.05 }); }], end(1900)]);
        return 900;
    }
  }
  /** The second tap: the same, overdone. */
  private overdo(): void {
    const c = this.at(); const u = c.w / 190;
    this.el.root.dataset.act = 'overdo';
    switch (this.kind) {
      case 'critic': { this.kick(() => { this.tilt.v = 120; }); const a = this.at(0, -0.95); mark.drops(a.x, a.y, { n: 5, size: 8 * u, spread: 90 * u, fall: 60 * u, life: 0.8 }); break; }
      case 'soother': { const top = this.at(0, -1); this.kick(() => { this.squash.x = 0.78; }); mark.hearts(top.x, top.y, { n: 6, size: 14 * u, spread: 80 * u, rise: 46 * u, life: 1.1 }); break; }
      case 'explorer': { const s = this.at(0.5, -0.62); this.jump(500); mark.stars(s.x, s.y, { n: 7, size: 10 * u, far: 78 * u, dir: -1.2, arc: 2.6, fall: 80 * u, life: 0.95 }); break; }
      case 'planner': { const a = this.at(-1.1, -0.02); const b = this.at(-1.04, 0.4); mark.check(a.x, a.y, { size: 20 * u, life: 0.9 }); later(130, () => mark.check(b.x, b.y, { size: 15 * u, life: 0.8 })); this.kick(() => { this.tilt.v = -90; }); break; }
      case 'pleaser': mark.heartPulse(c.x, c.y + c.w * 0.05, { from: c.w * 0.42, to: c.w * 0.84, width: 10 * u, life: 0.7, layer: this.layer }); this.kick(() => { this.pop.x = 1.1; }); break;
      case 'freespirit': { this.kick(() => { this.tilt.v = 260; }); this.jump(520); for (const side of [-1, 1]) { const q = this.at(side * 0.7, -0.8); mark.confetti(q.x, q.y, { n: 10, size: 7 * u, far: 60 * u, dir: side < 0 ? -2.1 : -1.05, arc: 1.2, fall: 200 * u, life: 0.95 }); } break; }
    }
  }
  /** The third tap: a friend looks in. */
  private visit(): void {
    const { guest } = this.el;
    if (!guest || motionNow() === 'still') return;
    const face = guest.firstElementChild as HTMLElement | null;
    if (!face) return;
    this.el.root.dataset.act = 'guest';
    found(`guest:${this.guestKind}`);
    motif(this.guestKind, { at: 0.15 });
    const y = new Spring(104, 240, 15); const r = new Spring(0, 200, 9);
    y.to = 4;
    let leaving = false;
    guest.hidden = false;
    later(260, () => { r.v = 110; const box = guest.getBoundingClientRect(); mark.stars(box.left + box.width / 2, box.top + 6, { n: 3, size: 6, far: 20, arc: 1.4, fall: 40, life: 0.7 }); });
    later(1900, () => { leaving = true; y.to = 108; });
    each((dt) => {
      const yy = y.step(dt); const rr = r.step(dt);
      face.style.transform = `translateY(${yy.toFixed(1)}%) rotate(${rr.toFixed(1)}deg)`;
      if (!this.gone && !(leaving && yy > 100)) return true;
      guest.hidden = true; face.style.transform = '';
      return false;
    });
  }

  /* ---------- by itself, when the director asks; each returns whether it did anything ---------- */
  blink(): boolean {
    if (this.busy || motionNow() !== 'lively' || this.rest !== 'idle') return false;
    this.show('blink');
    later(130, () => { if (this.el.root.dataset.pose === 'blink' && !this.stroking) this.show(this.rest); });
    return true;
  }
  think(within: HTMLElement): boolean {
    if (this.thinking || this.busy || motionNow() !== 'lively') return false;
    this.thinking = true; // once a visit
    const left = this.at(-0.86, -0.9); const u = left.w / 190; const box = within.getBoundingClientRect();
    const side = left.x - 110 * u < box.left + 8 ? 1 : -1; const from = side < 0 ? left : this.at(0.86, -0.9);
    mark.thought(from.x, from.y, CAST[this.kind].thinks, { size: 13 * u, side, within: box, here: () => !this.gone });
    motif(this.kind, { soft: true, at: 0.4 });
    return true;
  }
  /** One small thing, then rest: mostly a blink, else a breath, a look aside, a sigh, a hum. */
  ambient(): boolean {
    if (this.busy || motionNow() !== 'lively') return false;
    const dice = Math.random();
    if (dice < 0.38 && this.blink()) return true;
    if (dice < 0.6) this.kick(() => { this.breath.x = 1.03; });
    else if (dice < 0.74) { const side = dice < 0.67 ? -1 : 1; this.kick(() => { this.lean.to = side * 2.6; }); later(900, () => { this.lean.to = 0; this.wake(); }); }
    else if (dice < 0.86) this.kick(() => { this.squash.x = 1.05; this.squash.v = -0.5; });
    else { const q = this.at(0.7, -0.8); motif(this.kind, { soft: true }); mark.leaf(q.x, q.y, { size: 6 }); this.kick(() => { this.tilt.v = 22; }); }
    return true;
  }
  /** It has just come, or its looks have changed: one hop, and it lands in a little dust. */
  arrive(withSun = false): void {
    // Its picture can be ready late, after it was touched: the answer that has begun goes on.
    if (this.el.root.dataset.act !== 'rest') return;
    const c = this.at(); const u = c.w / 190;
    this.settle();
    if (withSun) {
      this.kick(() => { this.pop.x = 0.3; this.pop.v = 0; this.pop.d = 17; });
      mark.rays(c.x, c.y, { r: c.w * 0.56, size: c.w * 0.22, n: 14, life: 1.1, layer: this.layer });
      mark.confetti(c.x, c.y, { n: 20, size: 8.5 * u, far: 130 * u, fall: 120 * u, arc: Math.PI * 1.9, life: 1.15 });
      return;
    }
    this.kick(() => { this.squash.x = 0.9; });
    this.jump(330 * Math.min(1.3, u));
  }

  /* ---------- the body ---------- */
  private still(): boolean {
    return this.squash.to === 1 && this.squash.resting() && this.pop.resting() && this.tilt.resting(0.03, 0.3) && this.breath.resting(0.001, 0.005) && this.lean.resting(0.02, 0.3)
      && this.pullX.resting(0.2, 2) && this.pullY.resting(0.2, 2) && this.height === 0 && this.rise === 0;
  }
  private wake(): void {
    if (this.running || this.gone) return;
    this.running = true;
    each((dt) => this.frame(dt));
  }
  private frame(dt: number): boolean {
    const { card, ground } = this.el;
    if (this.gone || motionNow() === 'still') {
      for (const spring of [this.squash, this.pop, this.breath]) spring.rest(1);
      for (const spring of [this.tilt, this.lean, this.pullX, this.pullY]) spring.rest(0);
      this.height = this.rise = 0;
    }
    if (this.height > 0 || this.rise !== 0) { // a real jump: thrown up, pulled back at 2400 px/s²
      this.height += this.rise * dt; this.rise -= 2400 * dt;
      if (this.height <= 0 && this.rise < 0) this.land(-this.rise); // on the way down only: a first step can take no time at all
    }
    const y = this.squash.step(dt) * (1 + clamp(Math.abs(this.rise) / 9000, 0, 0.09)); const p = this.pop.step(dt) * this.breath.step(dt);
    const lean = this.lean.step(dt); const turn = this.tilt.step(dt) + lean; const px = this.pullX.step(dt); const py = this.pullY.step(dt);
    if (this.still()) {
      card.style.transform = ground.style.transform = this.lean.to ? `rotate(${this.lean.to.toFixed(2)}deg)` : '';
      if (this.lean.to) ground.style.transform = '';
      this.running = false;
      return false;
    }
    const wide = 1 + (1 - y) * 0.7; // it keeps its volume
    card.style.transform = `translate(${(lean * 1.3 + px).toFixed(2)}px, ${(py - this.height).toFixed(2)}px) rotate(${(turn + px * 0.05).toFixed(2)}deg) scale(${(wide * p).toFixed(4)}, ${(y * p).toFixed(4)})`;
    ground.style.transform = `translateX(${(px * 0.5).toFixed(2)}px) scaleX(${(clamp(1 - this.height / 130, 0.45, 1) * wide * Math.min(1, p)).toFixed(3)})`;
    return true;
  }
  private land(speed: number): void {
    this.height = 0; this.rise = 0;
    if (speed < 120) return;
    const force = Math.min(1, speed / 700); const l = this.at(-0.55, 0.96); const r = this.at(0.55, 0.96); const u = l.w / 190;
    this.el.actor.push(0, 5 * force); this.squash.x = 1 - 0.2 * force; this.squash.v = -1.5 * force;
    mark.clouds(l.x, l.y, { dir: -1, size: 12 * u * force, far: 26 * u }); mark.clouds(r.x, r.y, { dir: 1, size: 12 * u * force, far: 26 * u });
    this.el.root.dataset.landed = String(Number(this.el.root.dataset.landed ?? 0) + 1);
  }
}

import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { useApp } from '../app.jsx';
import { later } from '../alive/clock.ts';
import { CAST, kindOf, lineFor } from '../alive/cast.ts';
import { enrol } from '../alive/director.ts';
import { move } from '../alive/body.ts';
import { motionNow } from '../alive/motion.ts';
import { Puppet } from '../alive/puppet.ts';
import { speak } from '../alive/sound.ts';
import { partName, useMapLinks } from '../core/use-part-links.ts';
import { glowOf, worldOf } from '../cosmos/who.ts';
import { Character } from '../pal/Character.tsx';

/**
 * Stands in for the character until its 3D has loaded, and passes everything on once it has: a touch that comes first is
 * answered in words at once, and the face follows.
 */
function understudy() {
  const now = { pose: 'idle', held: false, actor: null };
  return {
    take(actor) { now.actor = actor; if (actor) { actor.show(now.pose); if (now.held) actor.hold(true); } },
    show(pose) { now.pose = pose; now.actor?.show(pose); }, hold(on) { now.held = on; now.actor?.hold(on); },
    face(x, y) { now.actor?.face(x, y); }, swing() { now.actor?.swing(); }, touch(x, y) { now.actor?.touch(x, y); }, push(x, y) { now.actor?.push(x, y); },
  };
}

/**
 * A person's part as a living character: a button that leans, blinks, acts, can be hugged, stroked and pulled. `speaks`
 * shows what it says under it, as text that is also read out. A protector has the one it protects going round it, like a moon.
 */
export function AlivePart({ part, apiRef, speaks = true, arrives = false, className = '' }) {
  const { lang, t, parts } = useApp();
  const world = useMemo(() => worldOf(part), [part]);
  const glow = glowOf(part);
  const look = `${JSON.stringify(world)}|${glow}`;
  const kind = kindOf(part);
  const { links } = useMapLinks(parts);
  const ward = useMemo(() => { const link = links.find((one) => one.kind === 'protects' && one.from === part.id); return (link && parts.find((other) => other.id === link.to)) || null; }, [links, parts, part.id]);
  const guest = useMemo(() => { const others = parts.filter((other) => other.id !== part.id && other.id !== ward?.id); return others.find((other) => kindOf(other) === CAST[kind].friend) ?? others[0] ?? null; }, [parts, part.id, ward?.id, kind]);
  const [line, setLine] = useState('');
  const root = useRef(null); const rig = useRef(null); const card = useRef(null); const ground = useRef(null); const back = useRef(null); const door = useRef(null); const view = useRef(null);
  const puppet = useRef(null);
  const actor = useRef(null);
  actor.current ??= understudy();
  const body = useRef(null); // the 3D character, once it is here
  const latest = useRef(null);
  latest.current = { part, lang, ward, world, glow };

  useEffect(() => {
    let over = false; let made = null; let watch = null;
    import('../cosmos/live').then(({ LiveWorld }) => {
      if (over || !view.current) return;
      made = new LiveWorld(view.current, latest.current.world, latest.current.glow);
      body.current = made; actor.current.take(made); made.keep(latest.current.ward ? worldOf(latest.current.ward) : null);
      watch = new ResizeObserver(() => made.redraw()); watch.observe(view.current);
      const sliding = root.current.closest('.sheet')?.getAnimations?.() ?? [];
      // It hops when it comes, once the panel it is on has stopped sliding.
      Promise.allSettled(sliding.map((one) => one.finished)).then(() => { if (!over) puppet.current?.arrive(arrives); });
    }).catch(() => { /* its name and its words are still here */ });
    return () => { over = true; watch?.disconnect(); actor.current.take(null); made?.dispose(); body.current = null; };
  }, [part.id]);
  // Other looks for the same part: it changes into them, and hops.
  const worn = useRef(look);
  useEffect(() => { if (worn.current === look) return; worn.current = look; body.current?.dress(world, glow); puppet.current?.arrive(false); }, [look]);
  useEffect(() => { body.current?.keep(ward ? worldOf(ward) : null); }, [ward?.id]);

  useEffect(() => {
    let told = 0;
    const tell = (moment) => {
      const { part: who, lang: language, ward: kept } = latest.current;
      if (moment === 'top') told += 1;
      const text = lineFor(who, moment, language, kept && told % 2 === 0 ? partName(kept, language === 'ru' ? 'ru' : 'en') : undefined);
      setLine(text); speak(kind, text, { soft: moment === 'hug' || moment === 'stroke', at: 0.08 });
    };
    const made = new Puppet({ root: root.current, rig: rig.current, card: card.current, ground: ground.current, back: back.current, guest: door.current, actor: actor.current }, kind, tell, guest ? kindOf(guest) : CAST[kind].friend);
    puppet.current = made;
    const stage = root.current.closest('.alive-stage') ?? root.current;
    // In the editor its thoughts would cover the buttons.
    const leave = enrol({ el: root.current, act: () => made.ambient(), think: stage.matches('.studio-stage') ? undefined : () => made.think(stage) });
    return () => { leave(); made.dispose(); puppet.current = null; };
  }, [kind, guest?.id, part.id]);
  useEffect(() => { setLine(''); }, [part.id]);
  useImperativeHandle(apiRef, () => ({ arrive: (sun) => puppet.current?.arrive(sun) }), []);

  return (
    <div className={`alive ${className}`} ref={root} data-puppet={kind} data-pose="idle" data-act="rest" data-keeps={ward?.id}>
      <canvas className="alive-back" ref={back} aria-hidden="true" />
      <div className="alive-scene">
        <div className="alive-rig" ref={rig}>
          <i className="alive-ground" ref={ground} />
          <button type="button" className="alive-card" ref={card} aria-label={t('aliveLabel').replace('{part}', part.name)}>
            <canvas className="alive-view" ref={view} data-world={world.kind} aria-hidden="true" />
          </button>
        </div>
        <div className="alive-guest" ref={door} aria-hidden="true" hidden>{guest && <span><Character part={guest} pose="happy" showShadow={false} /></span>}</div>
      </div>
      {speaks && <p className={`alive-line ${line ? 'said' : ''}`} role="status">{line || t('aliveHint')}</p>}
    </div>
  );
}

/** A character that is only a picture, on a card that does something else. It blinks or breathes when the director asks. */
export function AliveFace({ part, ...rest }) {
  const root = useRef(null);
  const shut = useRef(null);
  const key = `${JSON.stringify(worldOf(part))}|${glowOf(part)}`;
  useEffect(() => {
    shut.current = null;
    const el = root.current;
    const breathe = () => { move(el, (m) => { m.w.k = m.h.k = 30; m.w.d = m.h.d = 7; m.w.x = 1.025; m.h.x = 1.045; }); return true; };
    const blink = () => {
      const img = el.querySelector('img');
      if (!img) return false;
      if (!shut.current) { shut.current = 'sewing'; import('../cosmos/studio').then(({ pictureOf }) => pictureOf(worldOf(part), glowOf(part), { pose: 'blink' })).then((src) => { shut.current = src; }, () => { /* it breathes instead */ }); }
      if (shut.current === 'sewing') return breathe();
      const open = img.src;
      img.src = shut.current;
      later(130, () => { if (img.src === shut.current) img.src = open; });
      return true;
    };
    const act = () => (Math.random() < 0.65 ? blink() : breathe());
    const near = (event) => { if (event.pointerType === 'mouse' && motionNow() === 'lively') blink(); };
    const holder = el.closest('button, .part-card') ?? el;
    holder.addEventListener('pointerenter', near);
    const leave = enrol({ el, act });
    return () => { leave(); holder.removeEventListener('pointerenter', near); };
  }, [key]);
  return <span ref={root} className="alive-face"><Character part={part} {...rest} /></span>;
}

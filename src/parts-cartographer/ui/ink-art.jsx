import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../app.jsx';
import { later } from '../alive/clock.ts';
import { enrol } from '../alive/director.ts';
import { found } from '../alive/finds.ts';
import * as mark from '../alive/marks.ts';
import { bob, world as touchWorld } from '../alive/moments.ts';
import { move } from '../alive/body.ts';
import { motionNow } from '../alive/motion.ts';
import { sfx } from '../alive/sound.ts';
import { AliveFace } from './alive-part.jsx';
import skyArt from '../assets/hero-sky.webp';
import sun from '../assets/hero-sun.webp';
import green from '../assets/hero-green.webp';
import blue from '../assets/hero-blue.webp';
import fire from '../assets/hero-fire.webp';
import violet from '../assets/hero-violet.webp';

/* Drawn art shared by screens. The sun is the Self; the characters are always the person's own felt parts. */

export function SunMascot({ size = 48, className }) {
  return (
    <svg viewBox="0 0 96 96" width={size} height={size} fill="none" className={className} aria-hidden="true">
      <path className="sun-rays" d="M48 6l6 15 15-8-4 16 16 2-12 11 12 11-16 2 4 16-15-8-6 15-6-15-15 8 4-16-16-2 12-11-12-11 16-2-4-16 15 8 6-15z"
        fill="#FBE047" stroke="#1A1A1A" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="48" cy="42" r="21" fill="#FBE047" stroke="#1A1A1A" strokeWidth="3" />
      <circle cx="41" cy="39" r="2.6" fill="#1A1A1A" /><circle cx="55" cy="39" r="2.6" fill="#1A1A1A" />
      <path d="M41 48c3.5 4 10.5 4 14 0" stroke="#1A1A1A" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

const night = () => { const hour = new Date().getHours(); return hour >= 23 || hour < 6; };
const RAYS = 'M48 6l6 15 15-8-4 16 16 2-12 11 12 11-16 2 4 16-15-8-6 15-6-15-15 8 4-16-16-2 12-11-12-11 16-2-4-16 15 8 6-15z';
/**
 * The sun in the greeting is a small puppet, and a secret: nothing says that it can be touched. Its eyes follow the
 * pointer, it blinks, every fifth touch is the big one, and at night it sleeps until it is woken.
 */
export function Sun({ size = 54 }) {
  const { t } = useApp();
  const root = useRef(null);
  const [mood, setMood] = useState(() => (night() ? 'asleep' : 'awake'));
  const taps = useRef(0);
  const awake = useRef(0);
  const look = (next, ms, back = 'awake') => { setMood(next); later(ms, () => setMood((now) => (now === next ? back : now))); };
  useEffect(() => {
    const el = root.current;
    const pupils = el.querySelectorAll('.pupil');
    let waiting = false;
    const follow = (event) => {
      if (waiting || motionNow() === 'still') return;
      waiting = true;
      requestAnimationFrame(() => {
        waiting = false;
        const box = el.getBoundingClientRect();
        const dx = event.clientX - box.left - box.width / 2; const dy = event.clientY - box.top - box.height * 0.45; const d = Math.hypot(dx, dy) || 1;
        const reach = Math.min(1, d / 160) * 2.1;
        for (const pupil of pupils) pupil.setAttribute('transform', `translate(${((dx / d) * reach).toFixed(2)} ${((dy / d) * reach).toFixed(2)})`);
      });
    };
    window.addEventListener('pointermove', follow, { passive: true });
    window.addEventListener('pointerdown', follow, { passive: true });
    const leave = enrol({ el, act: () => { if (el.dataset.mood !== 'awake') return false; look('shut', 130); return true; } });
    return () => { window.removeEventListener('pointermove', follow); window.removeEventListener('pointerdown', follow); leave(); };
  }, []);
  const touch = () => {
    const el = root.current; const box = el.getBoundingClientRect(); const x = box.left + box.width * 0.82; const y = box.top + box.height * 0.12;
    if (mood === 'asleep') {
      look('wow', 700); found('night');
      move(el, (m) => { m.y.k = 300; m.y.d = 12; m.y.v = -150; m.r.v = 60; }, '50% 50%');
      mark.moon(x, y, { size: 9, life: 1.2 });
      const since = ++awake.current;
      later(6000, () => { if (since === awake.current && night()) setMood('asleep'); });
      return;
    }
    taps.current += 1; awake.current += 1;
    sfx.boing();
    if (taps.current % 5 === 0) {
      look('wow', 800); found('sun');
      move(el, (m) => { m.y.k = 300; m.y.d = 10; m.y.v = -330; m.r.k = 90; m.r.d = 9; m.r.x = -360; }, '50% 50%');
      mark.confetti(x, y, { n: 14, size: 7, far: 52, arc: 1.7, dir: -1.2, fall: 120, life: 1 });
      return;
    }
    look('shut', 120);
    move(el, (m) => { m.y.k = 320; m.y.d = 11; m.y.v = -210; m.r.k = 160; m.r.d = 8; m.r.v = taps.current % 2 ? 220 : -220; }, '50% 50%');
    [() => mark.stars(x, y, { n: 3, size: 7.5, dir: -1, arc: 1.2, far: 28, fall: 40, life: 0.7 }), () => mark.hearts(x, y, { n: 2, size: 8, spread: 12, rise: 20 }),
      () => { mark.twinkle(x, y, { size: 9 }); later(110, () => mark.twinkle(x + 14, y + 8, { size: 6.5 })); }, () => mark.leaf(x, y, { size: 8, far: 20, dir: -0.9 })][(taps.current - 1) % 4]();
  };
  const eye = (cx) => <g key={cx}><circle cx={cx} cy="40" r="5.2" fill="#FFFFFF" stroke="#1A1A1A" strokeWidth="2" /><circle className="pupil" cx={cx} cy="40.4" r="2.5" fill="#1A1A1A" /><g className="lid"><circle cx={cx} cy="40" r="6.5" fill="#FBE047" /><path d={`M${cx - 3.6} 41c2.2 2 5 2 7.2 0`} stroke="#1A1A1A" strokeWidth="2" strokeLinecap="round" /></g></g>;
  return (
    <button type="button" className="sun" ref={root} data-mood={mood} data-puppet="sun" aria-label={t('sunLabel')} onClick={touch}>
      <svg viewBox="0 0 96 96" width={size} height={size} fill="none" aria-hidden="true">
        <path d={RAYS} fill="#FBE047" stroke="#1A1A1A" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="48" cy="43" r="21" fill="#FBE047" stroke="#1A1A1A" strokeWidth="3" />
        {eye(40.5)}{eye(55.5)}
        <path className="m-smile" d="M41.5 51c3.5 3.8 9.5 3.8 13 0" stroke="#1A1A1A" strokeWidth="2.8" strokeLinecap="round" />
        <ellipse className="m-wow" cx="48" cy="53" rx="3.4" ry="4" fill="#1A1A1A" />
        <path className="m-sleep" d="M44.5 52.5h7" stroke="#1A1A1A" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    </button>
  );
}

const RITUAL_ART = [
  <><path d="M22 16c0-6 5-10 11-10s11 4 11 10v14H22V16z" fill="#1A1A1A" /><circle cx="33" cy="20" r="7" fill="#FAD2B8" stroke="#1A1A1A" strokeWidth="2" /><path d="M18 46c2-11 8-15 15-15s13 4 15 15l4 10H14l4-10z" fill="#A589F9" stroke="#1A1A1A" strokeWidth="2" /><path d="M25 46l8 5 8-5" stroke="#1A1A1A" strokeWidth="2" strokeLinecap="round" /></>,
  <><path d="M14 28c0-9 9-15 19-15s19 6 19 15-9 15-19 15c-3 0-6-.5-8-1.5L17 47l2-7c-3-3-5-7-5-12z" fill="#68B5F8" stroke="#1A1A1A" strokeWidth="2.2" /><circle cx="26" cy="28" r="2" fill="#1A1A1A" /><circle cx="33" cy="28" r="2" fill="#1A1A1A" /><circle cx="40" cy="28" r="2" fill="#1A1A1A" /></>,
  <><path d="M33 54S14 41 14 26c0-7 6-12 12-12 4 0 7 2 7 5 0-3 3-5 7-5 6 0 12 5 12 12 0 15-19 28-19 28z" fill="#F49AC1" stroke="#1A1A1A" strokeWidth="2.2" /><circle cx="28" cy="29" r="1.8" fill="#1A1A1A" /><circle cx="38" cy="29" r="1.8" fill="#1A1A1A" /><path d="M30 35c2 2 4 2 6 0" stroke="#1A1A1A" strokeWidth="2" strokeLinecap="round" /></>,
];
/** Notice, ask, thank: the three steps of the five-minute ritual. */
export function RitualArt({ step, size = 56 }) {
  return <svg viewBox="8 2 50 56" width={size} height={size} fill="none" aria-hidden="true">{RITUAL_ART[step]}</svg>;
}

/** The sun in the middle and one part from each family on the rings around it. */
export function OrbitArt({ parts }) {
  const seats = ['manager', 'exile', 'firefighter', 'resource'].map((family) => parts.find((part) => part.family === family)).filter(Boolean);
  return (
    <div className="orbit-art" aria-hidden="true">
      <svg viewBox="0 0 320 210" className="orbit-rings" fill="none" stroke="#8E93E0" strokeWidth="1.2" strokeDasharray="1.5 5" strokeLinecap="round">
        <ellipse cx="160" cy="105" rx="82" ry="50" /><ellipse cx="160" cy="105" rx="124" ry="76" /><ellipse cx="160" cy="105" rx="170" ry="104" />
        <g fill="#FBE047" stroke="none">{[[30, 24], [286, 40], [214, 18], [96, 190], [262, 186], [14, 128]].map(([x, y]) => <path key={x} d={`M${x} ${y - 5}l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4z`} />)}</g>
      </svg>
      <SunMascot size={96} className="orbit-sun" />
      {seats.map((part, i) => (
        <span key={part.id} className={`orbit-seat s${i}`}><AliveFace traits={part.traits} lite showShadow={false} /></span>
      ))}
    </div>
  );
}

/** Up to five of the person's own parts, standing together. They arrive one after another. */
export function Gathering({ parts, innerRef }) {
  const crowd = parts.slice(0, 5);
  return (
    <div className="gathering" ref={innerRef} aria-hidden="true" onClick={(event) => { const box = event.currentTarget.getBoundingClientRect(); move(event.currentTarget, (m) => { m.w.x = 1.04; m.h.x = 0.94; }); mark.hearts(event.clientX, event.clientY - 10, { n: 4, size: 11, spread: box.width * 0.14, rise: 40 }); }}>
      {/* Every second one stands a little behind, so the group overlaps like a real huddle. */}
      {crowd.map((part, i) => (
        <span key={part.id} className={`gathering-seat ${i % 2 ? 'behind' : ''}`} style={{ left: `${50 + (i - (crowd.length - 1) / 2) * (crowd.length > 3 ? 17 : 24)}%`, '--i': i }}>
          <AliveFace traits={part.traits} lite showShadow={false} />
        </span>
      ))}
    </div>
  );
}

/* The owner's hero picture, cut into its characters so that each can move: place and width in per cent, and how near it is. */
const WORLDS = [
  { id: 'green', src: green, left: 17.88, top: 12.63, width: 15.77, near: 9 }, { id: 'blue', src: blue, left: 68.9, top: 11.59, width: 15.19, near: -11 },
  { id: 'sun', src: sun, left: 29.43, top: 21.22, width: 42.08, near: 4 }, { id: 'fire', src: fire, left: 10.03, top: 51.56, width: 17.44, near: 15 },
  { id: 'violet', src: violet, left: 72.89, top: 61.46, width: 15.84, near: -7 },
];
/**
 * The night scene on the home page. The worlds lean away from the pointer and answer a touch, each in its own way; they are
 * secrets, so nothing says so. Otherwise they rest, and now and then one of them bobs.
 */
export function HeroScene() {
  const scene = useRef(null);
  const met = useRef(new Set());
  useEffect(() => {
    const card = scene.current?.parentElement;
    if (!card) return undefined;
    const lean = (x, y) => { scene.current?.style.setProperty('--px', x.toFixed(3)); scene.current?.style.setProperty('--py', y.toFixed(3)); };
    const over = (event) => {
      if (event.pointerType !== 'mouse' || motionNow() === 'still') return;
      const box = card.getBoundingClientRect();
      lean(((event.clientX - box.left) / box.width - 0.5) * 2, ((event.clientY - box.top) / box.height - 0.5) * 2);
    };
    const leave = () => lean(0, 0);
    card.addEventListener('pointermove', over);
    card.addEventListener('pointerleave', leave);
    const exits = [...scene.current.querySelectorAll('.world > span')].map((el) => enrol({ el, act: () => bob(el) }));
    return () => { card.removeEventListener('pointermove', over); card.removeEventListener('pointerleave', leave); for (const exit of exits) exit(); };
  }, []);
  // The sky itself answers too: a star where it was touched.
  const sky = (event) => mark.twinkle(event.clientX, event.clientY, { size: 11, life: 0.7 });
  const touch = (event, id) => { event.stopPropagation(); touchWorld(event.currentTarget.firstChild, id); met.current.add(id); if (met.current.size === WORLDS.length) found('worlds'); };
  return (
    <div className="hero-scene" ref={scene} aria-hidden="true" onClick={sky}>
      <div className="hero-sky">
        <img className="hero-stars" src={skyArt} alt="" width="880" height="491" decoding="async" />
        {WORLDS.map(({ id, src, left, top, width, near }, i) => (
          <span key={id} className={`world w-${id}`} style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, '--near': near, '--i': i }} onClick={(event) => touch(event, id)}>
            <span><img src={src} alt="" decoding="async" draggable="false" /></span>
          </span>
        ))}
      </div>
    </div>
  );
}

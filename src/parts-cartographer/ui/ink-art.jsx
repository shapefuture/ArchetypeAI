import React, { useEffect, useRef } from 'react';
import { Character } from '../pal/Character.tsx';
import { motionNow, react } from '../services/react-fx.ts';
import sky from '../assets/hero-sky.webp';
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
      <SunMascot size={96} className="orbit-sun animate-idle" />
      {seats.map((part, i) => (
        <span key={part.id} className={`orbit-seat s${i}`}><span className="animate-float" style={{ animationDelay: `${-i * 1.3}s` }}><Character traits={part.traits} lite showShadow={false} /></span></span>
      ))}
    </div>
  );
}

/** Up to five of the person's own parts, standing together. They arrive one after another. */
export function Gathering({ parts, innerRef }) {
  const crowd = parts.slice(0, 5);
  return (
    <div className="gathering" ref={innerRef} aria-hidden="true">
      {/* Every second one stands a little behind, so the group overlaps like a real huddle. */}
      {crowd.map((part, i) => (
        <span key={part.id} className={`gathering-seat ${i % 2 ? 'behind' : ''}`} style={{ left: `${50 + (i - (crowd.length - 1) / 2) * (crowd.length > 3 ? 17 : 24)}%`, '--i': i }}>
          <Character traits={part.traits} lite showShadow={false} />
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
/** The night scene on the home page. The worlds drift, lean away from the pointer, and hop when they are touched. */
export function HeroScene() {
  const scene = useRef(null);
  useEffect(() => {
    const card = scene.current?.parentElement;
    if (!card) return undefined;
    const lean = (x, y) => { scene.current?.style.setProperty('--px', x.toFixed(3)); scene.current?.style.setProperty('--py', y.toFixed(3)); };
    const move = (event) => {
      if (event.pointerType !== 'mouse' || motionNow() === 'still') return;
      const box = card.getBoundingClientRect();
      lean(((event.clientX - box.left) / box.width - 0.5) * 2, ((event.clientY - box.top) / box.height - 0.5) * 2);
    };
    const leave = () => lean(0, 0);
    card.addEventListener('pointermove', move);
    card.addEventListener('pointerleave', leave);
    return () => { card.removeEventListener('pointermove', move); card.removeEventListener('pointerleave', leave); };
  }, []);
  const poke = (event) => {
    if (motionNow() === 'still') return;
    const world = event.currentTarget;
    react(world, 'poke');
    world.firstChild.animate?.([
      { transform: 'scale(1.12, .84)' }, { transform: 'translateY(-26px) scale(.92, 1.12) rotate(-7deg)', offset: 0.34 },
      { transform: 'scale(1.12, .86)', offset: 0.64 }, { transform: 'translateY(-7px) scale(.98, 1.03)', offset: 0.82 }, { transform: 'none' },
    ], { duration: 640, easing: 'cubic-bezier(.3, .7, .4, 1)' });
  };
  return (
    <div className="hero-scene" ref={scene} aria-hidden="true">
      <div className="hero-sky">
        <img className="hero-stars" src={sky} alt="" width="880" height="491" decoding="async" />
        {WORLDS.map(({ id, src, left, top, width, near }, i) => (
          <span key={id} className={`world w-${id}`} style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, '--near': near, '--i': i }} onPointerDown={poke}>
            <span><img src={src} alt="" decoding="async" draggable="false" /></span>
          </span>
        ))}
      </div>
    </div>
  );
}

const STARS = [[8, 58, 11], [31, 88, 8], [63, 52, 9], [91, 68, 12], [79, 94, 8], [46, 60, 7]];
/** A few stars over the night illustration that glint one after another. */
export function Twinkles() {
  return <span className="twinkles" aria-hidden="true">{STARS.map(([left, top, size], i) => <svg key={left} viewBox="-6 -6 12 12" width={size} height={size} style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${i * -1.1}s` }}><path d="M0-6C.8-1.2 1.2-.8 6 0 1.2.8.8 1.2 0 6-.8 1.2-1.2.8-6 0-1.2-.8-.8-1.2 0-6Z" fill="#FBE047" /></svg>)}</span>;
}

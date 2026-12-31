import React from 'react';
import { Character } from '../pal/Character.tsx';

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

const STARS = [[8, 58, 11], [31, 88, 8], [63, 52, 9], [91, 68, 12], [79, 94, 8], [46, 60, 7]];
/** A few stars over the night illustration that glint one after another. */
export function Twinkles() {
  return <span className="twinkles" aria-hidden="true">{STARS.map(([left, top, size], i) => <svg key={left} viewBox="-6 -6 12 12" width={size} height={size} style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${i * -1.1}s` }}><path d="M0-6C.8-1.2 1.2-.8 6 0 1.2.8.8 1.2 0 6-.8 1.2-1.2.8-6 0-1.2-.8-.8-1.2 0-6Z" fill="#FBE047" /></svg>)}</span>;
}

import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../app.jsx';
import { breath } from '../alive/moments.ts';

const SIZE = { in: 1.14, hold: 1.14, out: 0.76 };
const WORD = { in: 'breathIn', hold: 'breathHold', out: 'breathOut' };

/** Where a breath is after so many seconds: the phase, how long it lasts and how much of it is left. */
export function breathAt(seconds, phases) {
  let left = seconds % phases.reduce((sum, [, length]) => sum + length, 0);
  for (const [name, length] of phases) {
    if (left < length) return { name, length, left: length - left };
    left -= length;
  }
  return { name: phases[0][0], length: phases[0][1], left: phases[0][1] };
}

/** Breathing along, after the player in the supplied app: the circle grows and shrinks with the phase, named and counted. */
export function BreathGuide({ phases }) {
  const { t } = useApp();
  const [seconds, setSeconds] = useState(null); // null until it is started
  const running = seconds !== null;
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setSeconds((now) => (now === null ? null : now + 1)), 1000);
    return () => clearInterval(timer);
  }, [running]);
  const now = running ? breathAt(seconds, phases) : null;
  const ball = useRef(null);
  const phase = now?.name ?? '';
  // Each breath is drawn around the circle: air comes in, and a ring of it goes out.
  useEffect(() => { breath(ball.current, phase); }, [phase]);
  return (
    <div className="breath-guide">
      <div className="breath-ball" ref={ball} aria-hidden="true" style={{ transform: `scale(${now ? SIZE[now.name] : 0.9})`, transitionDuration: `${now ? now.length : 0.6}s` }}>
        <b style={{ transform: `scale(${1 / (now ? SIZE[now.name] : 0.9)})`, transitionDuration: `${now ? now.length : 0.6}s` }}>{now ? t(WORD[now.name]) : t('breathReady')}<span key={seconds}>{now ? now.left : phases.map(([, length]) => length).join(' – ')}</span></b>
      </div>
      <span className="sr-only" role="status">{now ? t(WORD[now.name]) : ''}</span>
      <button type="button" className={`btn ${running ? 'ghost' : 'primary'}`} onClick={() => setSeconds(running ? null : 0)}>{t(running ? 'breathStop' : 'breathStart')}</button>
    </div>
  );
}

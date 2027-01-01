import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { useApp } from '../app.jsx';
import { later } from '../alive/clock.ts';
import { CAST, kindOf, lineFor, poseTraits } from '../alive/cast.ts';
import { enrol } from '../alive/director.ts';
import { move } from '../alive/body.ts';
import { motionNow } from '../alive/motion.ts';
import { Puppet } from '../alive/puppet.ts';
import { speak } from '../alive/sound.ts';
import { Character } from '../pal/Character.tsx';

const sew = (traits) => import('../services/felt-engine').then(({ feltThumbnail }) => feltThumbnail(traits));

/**
 * How to place a picture so that the body itself stands on the ground and fills the stage: felt pictures have empty
 * margins, wide ones more than tall ones. Every pose has the same body, so one answer serves them all.
 */
async function fitOf(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const w = 80; const h = 86;
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const k = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  g.drawImage(img, (w - img.naturalWidth * k) / 2, (h - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
  const { data } = g.getImageData(0, 0, w, h);
  let left = w; let right = 0; let top = h; let bottom = 0;
  for (let i = 3, n = 0; i < data.length; i += 4, n += 1) {
    if (data[i] < 90) continue;
    const x = n % w; const y = Math.floor(n / w);
    left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
  }
  if (right <= left) return '';
  const size = Math.min(1.35, (0.98 * w) / (right - left), (0.95 * h) / (bottom - top));
  return `translate(${(50 - (size * (left + right) * 50) / w).toFixed(2)}%, ${(97 - (size * bottom * 100) / h).toFixed(2)}%) scale(${size.toFixed(3)})`;
}

/** The pictures of a character's poses, as they are sewn: its own face first, then the blink, then the act's faces. */
function usePoses(traits, kind) {
  const key = JSON.stringify(traits);
  const [faces, setFaces] = useState({ key: '', own: {} });
  useEffect(() => {
    let over = false;
    let fit = '';
    const keep = (pose, src) => { if (!over) setFaces((all) => ({ key, fit, own: { ...(all.key === key ? all.own : {}), [pose]: src } })); };
    // The character's own face uses the plain traits, which the wardrobe has sewn already.
    sew(traits).then(async (src) => {
      fit = await fitOf(src).catch(() => '');
      keep('idle', src);
      for (const pose of new Set(['blink', 'startled', ...CAST[kind].poses])) { if (over) return; keep(pose, await sew(poseTraits(traits, pose))); }
    }).catch(() => { /* the drawn silhouette stays */ });
    return () => { over = true; };
  }, [key, kind]);
  return faces; // while a new look is sewn these are the last one's
}

/**
 * A person's part as a living character: a button that leans, blinks, acts, can be hugged, stroked and pulled. `speaks`
 * shows what it says under it, as text that is also read out. `arrives` brings it in front of a sun.
 */
export function AlivePart({ part, apiRef, speaks = true, arrives = false, className = '' }) {
  const { lang, t, parts } = useApp();
  const kind = useMemo(() => kindOf(part), [part.id, part.family]);
  const guest = useMemo(() => { const others = parts.filter((other) => other.id !== part.id); return others.find((other) => kindOf(other) === CAST[kind].friend) ?? others[0] ?? null; }, [parts, part.id, kind]);
  const faces = usePoses(part.traits, kind);
  const [line, setLine] = useState('');
  const root = useRef(null); const rig = useRef(null); const card = useRef(null); const ground = useRef(null); const back = useRef(null); const door = useRef(null);
  const puppet = useRef(null);
  const language = useRef(lang);
  language.current = lang;

  useEffect(() => {
    const tell = (moment) => { const text = lineFor(kind, moment, language.current); setLine(text); speak(kind, text, { soft: moment === 'hug' || moment === 'stroke', at: 0.08 }); };
    const made = new Puppet({ root: root.current, rig: rig.current, card: card.current, ground: ground.current, back: back.current, guest: door.current }, kind, tell, guest ? kindOf(guest) : CAST[kind].friend);
    puppet.current = made;
    const stage = root.current.closest('.alive-stage') ?? root.current;
    const leave = enrol({ el: root.current, act: () => made.ambient(), think: () => made.think(stage) });
    return () => { leave(); made.dispose(); puppet.current = null; };
  }, [kind, guest?.id]);
  // It hops when it comes, once the panel it is on has stopped sliding, and again when its looks change.
  const landed = useRef('');
  useEffect(() => {
    if (!faces.own.idle || landed.current === faces.key) return;
    landed.current = faces.key;
    const sliding = root.current.closest('.sheet')?.getAnimations?.() ?? [];
    Promise.allSettled(sliding.map((one) => one.finished)).then(() => puppet.current?.arrive(arrives));
  }, [faces]);
  useImperativeHandle(apiRef, () => ({ arrive: (sun) => puppet.current?.arrive(sun) }), []);

  return (
    <div className={`alive ${className}`} ref={root} data-puppet={kind} data-pose="idle" data-act="rest">
      <canvas className="alive-back" ref={back} aria-hidden="true" />
      <div className="alive-scene">
      <div className="alive-rig" ref={rig}>
        <i className="alive-ground" ref={ground} />
        <button type="button" className="alive-card" ref={card} aria-label={t('aliveLabel').replace('{part}', part.name)}>
          {faces.own.idle ? Object.entries(faces.own).map(([pose, src]) => <img key={pose} data-pose={pose} className={pose === (root.current?.dataset.pose ?? 'idle') ? 'on' : ''} src={src} style={{ transform: faces.fit || undefined }} alt="" draggable="false" />)
            : <span className="alive-wait" style={{ background: part.traits.color }} aria-hidden="true" />}
        </button>
      </div>
      <div className="alive-guest" ref={door} aria-hidden="true" hidden>{guest && <span><Character traits={poseTraits(guest.traits, 'happy')} showShadow={false} /></span>}</div>
      </div>
      {speaks && <p className={`alive-line ${line ? 'said' : ''}`} role="status">{line || t('aliveHint')}</p>}
    </div>
  );
}

/** A character that is only a picture, on a card that does something else. It blinks or breathes when the director asks. */
export function AliveFace({ traits, ...rest }) {
  const root = useRef(null);
  const shut = useRef(null);
  const key = JSON.stringify(traits);
  useEffect(() => {
    shut.current = null;
    const el = root.current;
    const breathe = () => { move(el, (m) => { m.w.k = m.h.k = 30; m.w.d = m.h.d = 7; m.w.x = 1.025; m.h.x = 1.045; }); return true; };
    const blink = () => {
      const img = el.querySelector('img');
      if (!img) return false;
      if (!shut.current) { shut.current = 'sewing'; sew(poseTraits(traits, 'blink')).then((src) => { shut.current = src; }, () => { /* it breathes instead */ }); }
      if (shut.current === 'sewing') return breathe();
      const open = img.src;
      img.src = shut.current;
      later(130, () => { if (img.src === shut.current) img.src = open; });
      return true;
    };
    const act = () => (Math.random() < 0.65 ? blink() : breathe());
    const near = (event) => { if (event.pointerType === 'mouse' && motionNow() === 'lively') blink(); };
    const card = el.closest('button, .part-card') ?? el;
    card.addEventListener('pointerenter', near);
    const leave = enrol({ el, act });
    return () => { leave(); card.removeEventListener('pointerenter', near); };
  }, [key]);
  return <span ref={root} className="alive-face"><Character traits={traits} {...rest} /></span>;
}

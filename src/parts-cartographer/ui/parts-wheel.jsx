import React, { useMemo, useState } from 'react';
import { useApp } from '../app.jsx';
import { Character } from '../pal/Character.tsx';
import { FAMILY_LABELS } from '../pal/traits.ts';
import { WHEEL, wheelSectors, wheelView } from '../core/parts-wheel.ts';
import { energyText } from '../core/universe-controls.ts';
import { isExamplePart } from '../core/assessment-routes.ts';
import { react } from '../services/react-fx.ts';
import { useDesktop } from './use-desktop.ts';

/* A rim name wraps at its space rather than being cut. */
const rimLines = (name) => (name.length > 11 && name.includes(' ') ? [name.slice(0, name.lastIndexOf(' ')), name.slice(name.lastIndexOf(' ') + 1)] : [name]);

/** Every part as a sector around the Self, as long as its energy now. A sector opens its part. */
export function PartsWheel({ parts, onOpen }) {
  const { t, lang } = useApp();
  const desktop = useDesktop();
  const sectors = useMemo(() => wheelSectors(parts), [parts]);
  const [start, side] = wheelView(sectors.length);
  const pct = (value) => `${(value / side) * 100}%`;
  const [near, setNear] = useState(null); // the sector under a pointer or focus, named below the wheel
  const byId = useMemo(() => new Map(parts.map((part) => [part.id, part])), [parts]);
  const shown = near ? byId.get(near) : null;
  const unknown = sectors.some((sector) => !sector.known);
  return (
    <div className="card frame wheel-card">
      <div className="wheel" onPointerLeave={() => setNear(null)}>
        <svg viewBox={`${start} ${start} ${side} ${side}`} role="group" aria-label={t('wheelT')}>
          <circle className="wheel-guide" cx={WHEEL.centre} cy={WHEEL.centre} r={WHEEL.outer} />
          <circle className="wheel-guide" cx={WHEEL.centre} cy={WHEEL.centre} r={(WHEEL.inner + WHEEL.outer) / 2} />
          {sectors.map((sector, i) => {
            const part = byId.get(sector.id);
            const open = (event) => { react(event.currentTarget, 'choose'); onOpen(sector.id); };
            return (
              <g key={sector.id} role="button" tabIndex={0} className={`wheel-sector f-${sector.family} ${sector.known ? '' : 'unknown'} ${near === sector.id ? 'near' : ''}`} style={{ '--i': i }}
                aria-label={`${part.name}, ${FAMILY_LABELS[part.family][lang]}, ${t('wheelEnergy')}: ${energyText(part, lang)}`}
                onClick={open} onPointerEnter={() => setNear(sector.id)} onFocus={() => setNear(sector.id)} onBlur={() => setNear(null)}
                onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(event); } }}>
                <path d={sector.path} />
                {sector.label && rimLines(part.name).map((line, n, all) => (
                  <text key={n} x={sector.label.x} y={sector.label.y + (n - (all.length - 1) / 2) * 12} textAnchor="middle" dominantBaseline="central">{line}</text>
                ))}
              </g>
            );
          })}
          <circle className="wheel-self" cx={WHEEL.centre} cy={WHEEL.centre} r={WHEEL.self} />
          <circle className="wheel-self-ring" cx={WHEEL.centre} cy={WHEEL.centre} r={WHEEL.self - 7} />
          <text className="wheel-self-name" x={WHEEL.centre} y={WHEEL.centre} textAnchor="middle" dominantBaseline="central">{t('wheelSelf')}</text>
        </svg>
        {sectors.map((sector, i) => sector.face && (
          <span key={sector.id} className="wheel-face" aria-hidden="true" style={{ '--i': i, left: pct(sector.face.x - start), top: pct(sector.face.y - start), width: pct(sector.face.size) }}>
            <Character traits={byId.get(sector.id).traits} lite showShadow={false} />
          </span>
        ))}
      </div>
      {/* A wide window has room for every name, which the rim does not. */}
      {desktop && (
        <ul className="wheel-list" aria-label={t('wheelList')}>
          {sectors.map((sector) => { const part = byId.get(sector.id); return (
            <li key={sector.id}><button className={`f-${sector.family} ${near === sector.id ? 'near' : ''}`} onClick={() => onOpen(sector.id)}
              onPointerEnter={() => setNear(sector.id)} onPointerLeave={() => setNear(null)} onFocus={() => setNear(sector.id)} onBlur={() => setNear(null)}>
              <i aria-hidden="true" /><span className="grow">{part.name}</span><b>{energyText(part, lang)}</b>
            </button></li>
          ); })}
        </ul>
      )}
      <p className="wheel-caption" aria-hidden="true">
        {shown ? <><b>{shown.name}</b> · {energyText(shown, lang)}</> : t('wheelHint')}
      </p>
      {unknown && <p className="faint center" style={{ fontSize: 12.5 }}>{t('wheelUnknown')}</p>}
      {parts.some(isExamplePart) && <p className="faint center" style={{ fontSize: 12.5 }}>{t('wheelExamples')}</p>}
    </div>
  );
}

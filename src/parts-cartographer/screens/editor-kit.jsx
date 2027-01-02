import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { useApp } from '../app.jsx';
import { BADGES, COAT_NAMES, DYES, EXTRAS, HEADS, KINDS, MOODS, PATTERNS, usualPattern, wear } from '../cosmos/world.ts';
import { Character } from '../pal/Character.tsx';
import { AlivePart } from '../ui/alive-part.jsx';

/** The stage of the editor: the part itself, alive under a night sky. It changes as it is dressed. */
export function PartStage({ part, onShuffle, onUndo }) {
  const { t } = useApp();
  return (
    <div className={`alive-stage studio-stage t-${part.family}`}>
      <AlivePart part={part} />
      <b className="studio-name">{part.name}</b>
      <div className="studio-tools">
        <button className="ibtn" aria-label={t('stShuffle')} title={t('stShuffle')} onClick={onShuffle}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7h3.5c5 0 6 10 11 10H21M3 17h3.5c1.8 0 3-1.3 4-3M13.5 10c1-1.7 2.2-3 4-3H21M18 4l3 3-3 3M18 14l3 3-3 3" /></svg>
        </button>
        {onUndo && <button className="ibtn" aria-label={t('stUndo')} title={t('stUndo')} onClick={onUndo}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 5L4 9l4 4M4 9h10a6 6 0 0 1 0 12h-4" /></svg>
        </button>}
      </div>
    </div>
  );
}

const TABS = [['who', 'stWho'], ['mood', 'stMood'], ['wear', 'stWear'], ['colour', 'stColour'], ['now', 'stNow']];
const THINGS = [...HEADS.slice(1), ...EXTRAS];

/** One choice, shown on the person's own character. */
function Try({ part, world, on, label, close, onPick }) {
  return (
    <button type="button" className={`try ${on ? 'on' : ''}`} aria-pressed={on} onClick={onPick}>
      <span className="try-art"><Character part={{ ...part, traits: { ...part.traits, world } }} close={close} showShadow={false} /></span>
      <span>{label}</span>
    </button>
  );
}
function Dial({ label, ends, value, onChange }) {
  const id = useId();
  return (
    <div className="world-dial">
      <label htmlFor={id}>{label}</label>
      <div><span aria-hidden="true">{ends[0]}</span><input id={id} type="range" min="0" max="100" value={Math.round(value * 100)} aria-valuetext={`${ends[0]} – ${ends[1]}: ${Math.round(value * 100)}%`} onChange={(event) => onChange(Number(event.target.value) / 100)} /><span aria-hidden="true">{ends[1]}</span></div>
    </div>
  );
}
function Choice({ title, options, value, name, onPick }) {
  return (
    <div className="mt16" role="group" aria-label={title}>
      <h3 className="world-h">{title}</h3>
      <div className="row wrap" style={{ gap: 8 }}>
        {options.map((option) => <button key={option} type="button" className={`chip world-chip ${value === option ? 'on' : ''}`} aria-pressed={value === option} onClick={() => onPick(option)}>{name(option)}</button>)}
      </div>
    </div>
  );
}

/** One group of choices. The character on the stage wears each of them at once. */
export function WorldChoices({ part, world, onChange, tab }) {
  const { t } = useApp();
  // Only what is being chosen is different in the small pictures, and nothing hides it.
  const bare = { ...world, badge: 'none', head: 'none', extras: [], open: 1, big: 0.9 };
  if (tab === 'who') return <div className="try-grid">{KINDS.map((kind) => <Try key={kind} part={part} world={{ ...bare, kind, pattern: usualPattern(kind, world.pattern) }} on={world.kind === kind} label={t(`world_${kind}`)} onPick={() => onChange({ ...world, kind, pattern: usualPattern(kind, world.pattern) })} />)}</div>;
  if (tab === 'mood') return <div className="try-grid">{MOODS.map((mood) => <Try key={mood} part={part} close world={{ ...bare, mood }} on={world.mood === mood} label={t(`mood_${mood}`)} onPick={() => onChange({ ...world, mood })} />)}</div>;
  if (tab === 'wear') return <div className="try-grid">{THINGS.map((thing) => <Try key={thing} part={part} world={wear(bare, thing)} on={world.head === thing || world.extras.includes(thing)} label={t(`wear_${thing}`)} onPick={() => onChange(wear(world, thing))} />)}</div>;
  if (tab === 'colour') return (
    <div>
      <div className="row wrap" style={{ gap: 10 }} role="group" aria-label={t('stColour')}>
        {DYES.map(([wool], dye) => <button key={wool} type="button" className={`swatch ${world.dye === dye ? 'on' : ''}`} style={{ background: wool }} title={t(`dye_${dye}`)} aria-label={t(`dye_${dye}`)} aria-pressed={world.dye === dye} onClick={() => onChange({ ...world, dye })} />)}
      </div>
      <Choice title={t('stCoat')} options={COAT_NAMES} value={world.coat ?? 'plush'} name={(coat) => t(`coat_${coat}`)} onPick={(coat) => onChange({ ...world, coat })} />
      <Choice title={t('stPattern')} options={PATTERNS} value={world.pattern} name={(pattern) => t(`pattern_${pattern}`)} onPick={(pattern) => onChange({ ...world, pattern })} />
      <Choice title={t('stBadge')} options={BADGES} value={world.badge} name={(badge) => t(`badge_${badge}`)} onPick={(badge) => onChange({ ...world, badge })} />
    </div>
  );
  return (
    <div>
      <Dial label={t('stBlanket')} ends={[t('stHides'), t('stOpen')]} value={world.open} onChange={(open) => onChange({ ...world, open })} />
      <Dial label={t('stSize')} ends={[t('stSmall'), t('stBig')]} value={world.big} onChange={(big) => onChange({ ...world, big })} />
      <p className="sub mt12" style={{ fontSize: 13.5 }}>{t('stGlowNote')}</p>
    </div>
  );
}

/** One group of choices at a time, so the character stays in view while it changes. */
export function StudioTabs({ part, world, onChange }) {
  const { t } = useApp();
  const [tab, setTab] = useState('who');
  const id = useId();
  const list = useRef(null);
  const panel = useRef(null);
  // Another group starts from its beginning, also when the last one was scrolled far down.
  useLayoutEffect(() => {
    panel.current.scrollTop = 0;
    if (panel.current.getBoundingClientRect().top < list.current.getBoundingClientRect().bottom) panel.current.scrollIntoView?.({ block: 'start' });
  }, [tab]);
  const onKeyDown = (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (TABS.findIndex(([name]) => name === tab) + step + TABS.length) % TABS.length;
    setTab(TABS[next][0]);
    list.current.children[next].focus();
  };
  return (
    <div>
      <div className="studio-tabs" role="tablist" aria-label={t('stLook')} ref={list} onKeyDown={onKeyDown}>
        {TABS.map(([name, label]) => (
          <button key={name} role="tab" id={`${id}-${name}`} aria-selected={tab === name} aria-controls={`${id}-panel`} tabIndex={tab === name ? 0 : -1} onClick={() => setTab(name)}>{t(label)}</button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${tab}`} className="studio-panel" ref={panel}>
        <WorldChoices key={tab} part={part} world={world} onChange={onChange} tab={tab} />
      </div>
    </div>
  );
}

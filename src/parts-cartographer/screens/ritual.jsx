import React, { useEffect, useId, useRef, useState } from 'react';
import { useApp } from '../app.jsx';
import { Character } from '../pal/Character.tsx';
import { Gathering, RitualArt } from '../ui/ink-art.jsx';
import { Steps } from '../ui/ui.jsx';
import { addJournalEntry } from '../core/journal.ts';
import { hearts } from '../alive/marks.ts';
import { arrive, saved, together } from '../alive/moments.ts';

/* Five minutes: notice a feeling, ask which part feels it, thank that part. Every field is optional and nothing is
   scored. It keeps what was written only when the person asks for that at the end. */
export function Ritual() {
  const { t, parts, setOverlay, toast } = useApp();
  const [step, setStep] = useState(0);
  const [feeling, setFeeling] = useState('');
  const [partId, setPartId] = useState(null);
  const feelingId = useId();
  const heading = useRef(null);
  const crowd = useRef(null);
  const part = parts.find((item) => item.id === partId) ?? null;
  const close = () => setOverlay(null);

  // A new step is a new page: its heading takes focus so it is read out, and the scroll starts at the top.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    heading.current?.focus();
    if (step === 3) together(crowd.current);
  }, [step]);

  const keep = (event) => {
    const kept = addJournalEntry({ kind: 'jSensation', what: feeling.trim() || t('ritualT'), part: part?.name });
    if (!kept) return; // the app says that storage is full; what was written stays on this screen
    saved(event.currentTarget);
    toast('✓ ' + t('savedLocally'));
    close();
  };
  // The chosen part stands in the middle of the group it belongs to.
  const group = part ? (() => { const rest = parts.filter((item) => item !== part).slice(0, 4); return [...rest.slice(0, 2), part, ...rest.slice(2)]; })() : parts;

  return (
    <div className="overlay">
      <div className="ov-head">
        <button className="ibtn" aria-label={t(step ? 'back' : 'close')} onClick={() => (step ? setStep(step - 1) : close())}>{step ? '‹' : '✕'}</button>
        <div className="ov-title center" style={{ fontSize: 15 }}>{t('ritualT')}</div>
        {step ? <button className="ibtn" aria-label={t('close')} onClick={close}>✕</button> : <span style={{ width: 46 }} />}
      </div>
      <div className="ov-body ritual" key={step}>
        {step < 3 && <div style={{ width: 120, margin: '0 auto 18px' }}><Steps total={3} at={step} /></div>}
        <div className="card frame ritual-card">
          {step === 0 && <>
            <span className="ritual-art"><RitualArt step={0} size={104} /></span>
            <h2 className="h2" tabIndex={-1} ref={heading}>{t('ritual1T')}</h2>
            <p className="sub">{t('ritual1B')}</p>
            <div className="field"><label htmlFor={feelingId}>{t('ritual1L')}</label>
              <textarea id={feelingId} rows={2} value={feeling} onChange={(event) => setFeeling(event.target.value)} placeholder={t('ritual1Ph')} /></div>
          </>}
          {step === 1 && <>
            <span className="ritual-art"><RitualArt step={1} size={104} /></span>
            <h2 className="h2" tabIndex={-1} ref={heading}>{t('ritual2T')}</h2>
            <p className="sub">{t('ritual2B')}</p>
            <div className="ritual-parts" role="group" aria-label={t('ritual2T')}>
              {parts.map((item) => (
                <button key={item.id} className={`ritual-part ${item.id === partId ? 'on' : ''} t-${item.family}`} aria-pressed={item.id === partId}
                  onClick={(event) => { const next = item.id === partId ? null : item.id; setPartId(next); if (next) { arrive(event.currentTarget, 0.8); hearts(event.clientX || 0, event.clientY - 20 || 0, { n: event.clientX ? 2 : 0, size: 9, spread: 10, rise: 26 }); } }}>
                  <span className="ritual-part-art"><Character traits={item.traits} lite showShadow={false} /></span>
                  <span>{item.name}</span>
                </button>
              ))}
            </div>
          </>}
          {step === 2 && <>
            <div className="breath" aria-hidden="true">
              <i className="breath-disc" />
              <span className="breath-who">{part ? <Character traits={part.traits} lite showShadow={false} /> : <RitualArt step={2} size={96} />}</span>
            </div>
            <p className="breath-words" aria-hidden="true"><span>{t('breathIn')}</span><span>{t('breathHold')}</span><span>{t('breathOut')}</span></p>
            <h2 className="h2" tabIndex={-1} ref={heading}>{part ? t('ritual3For').replace('{part}', part.name) : t('ritual3T')}</h2>
            <p className="sub">{t('ritual3B')}</p>
          </>}
          {step === 3 && <>
            <Gathering parts={group} innerRef={crowd} />
            <h2 className="h2" style={{ fontSize: 25 }} tabIndex={-1} ref={heading}>{t('ritualEndT')}</h2>
            <p className="sub">{t('ritualEndB')}</p>
          </>}
        </div>
        {step < 3
          ? <button className="btn primary block mt16" onClick={() => setStep(step + 1)}>{t(step === 2 ? 'done' : 'next')}</button>
          : <>
            <button className="btn primary block mt16" onClick={keep}>{t('ritualKeep')}</button>
            <button className="btn ghost block mt12" onClick={close}>{t('ritualLeave')}</button>
          </>}
        {step === 1 && <p className="faint center mt12" style={{ fontSize: 13 }}>{t('ritual2Skip')}</p>}
      </div>
    </div>
  );
}

import React, { useEffect, useId, useRef, useState } from 'react';
import { useApp } from '../app.jsx';
import { COLORS, EYES, FACES, HEADS, MOUTHS, SHAPES } from '../pal/traits.ts';
import { Character, EyesIcon, FaceIcon, HeadIcon, MouthIcon, ShapeIcon } from '../pal/Character.tsx';
import { motionNow } from '../services/react-fx.ts';
import { Seg } from '../ui/ui.jsx';

/* Names of the shapes, eyes and mouths the customizer offers, for tooltips and screen readers, in the active language. */
const TRAIT_NAMES = {
  en: {
    shape: { cloud: 'Cloud', frog: 'Frog', triangle: 'Triangle', heart: 'Heart', bean: 'Bean', drop: 'Drop', crescent: 'Crescent', square: 'Square', flower: 'Flower', mochi: 'Mochi', pentagon: 'Pentagon', pill: 'Pill', egg: 'Egg' },
    eyes: { ovals: 'Oval eyes', googly: 'Googly eyes', closed: 'Closed eyes', wink: 'Wink', tiny: 'Tiny eyes' },
    mouth: { none: 'No mouth', smile: 'Smile', o: 'Open mouth', flat: 'Flat mouth', grin: 'Grin' },
    face: { none: 'No glasses', glasses: 'Glasses', shades: 'Sunglasses' },
  },
  ru: {
    shape: { cloud: 'Облако', frog: 'Лягушка', triangle: 'Треугольник', heart: 'Сердце', bean: 'Фасолина', drop: 'Капля', crescent: 'Полумесяц', square: 'Квадрат', flower: 'Цветок', mochi: 'Моти', pentagon: 'Пятиугольник', pill: 'Таблетка', egg: 'Яйцо' },
    eyes: { ovals: 'Овальные глаза', googly: 'Глаза навыкате', closed: 'Закрытые глаза', wink: 'Подмигивание', tiny: 'Маленькие глаза' },
    mouth: { none: 'Без рта', smile: 'Улыбка', o: 'Открытый рот', flat: 'Ровный рот', grin: 'Широкая улыбка' },
    face: { none: 'Без очков', glasses: 'Очки', shades: 'Солнцезащитные очки' },
  },
};

/* Russian names of the colours (pal/traits.ts names them in English only), for screen readers in the Russian UI. */
const COLOUR_NAMES_RU = {
  Azure: 'Лазурный', Lime: 'Лаймовый', Yolk: 'Желток', Magenta: 'Пурпурный', Tomato: 'Томатный', Tang: 'Мандариновый',
  Mint: 'Мятный', Grape: 'Виноградный', Sky: 'Небесный', Cocoa: 'Шоколадный', Ink: 'Чернильный', Chalk: 'Меловой',
};

function Section({ title, kicker, children }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <h3 style={{ fontFamily: 'var(--font-round)', fontSize: 15, fontWeight: 700 }}>{title}</h3>
        <span className="faint" style={{ fontSize: 12 }}>{kicker}</span>
      </div>
      <div className="row wrap" style={{ gap: 9 }}>{children}</div>
    </div>
  );
}

/** `section` shows one group of controls (the studio tabs); without it every group is shown. */
export function CustomizerLike({ traits, onChange, disabled, section }) {
  const { t, lang } = useApp();
  const headLabels = lang === 'ru' ? { none: 'Без украшения', beret: 'Лунный гребень', halo: 'Кольцо Сатурна', horns: 'Планета', party: 'Звёздный росток' } : { none: 'No topper', beret: 'Moon crest', halo: 'Saturn ring', horns: 'Planet stalk', party: 'Star sprout' };
  const names = TRAIT_NAMES[lang === 'ru' ? 'ru' : 'en'];
  const colourName = (colour) => (lang === 'ru' ? COLOUR_NAMES_RU[colour.name] ?? colour.name : colour.name);
  const show = (name) => !section || section === name;
  const option = (trait, value, label, icon) => (
    <button key={value} title={label} aria-label={label} aria-pressed={traits[trait] === value} disabled={disabled}
      className={`trait-btn ${traits[trait] === value ? 'on' : ''}`} onClick={() => onChange({ [trait]: value })}>{icon}</button>
  );
  const extra = (trait, label) => (
    <button disabled={disabled} aria-pressed={Boolean(traits[trait])} className={`chip ${traits[trait] ? 'on' : ''}`} style={{ minHeight: 44, padding: '0 16px' }}
      onClick={() => onChange({ [trait]: !traits[trait] })}>{label} {traits[trait] ? t('onT') : t('offT')}</button>
  );
  return (
    <div>
      {show('shape') && <Section title={t('edSil')} kicker={t('edAnat')}>
        {SHAPES.map((s) => option('shape', s, names.shape[s], <ShapeIcon shape={s} className="" />))}
      </Section>}
      {show('colour') && <Section title={t('edFleece')} kicker={t('edDye')}>
        {COLORS.map((c) => (
          <button key={c.value} title={colourName(c)} aria-label={colourName(c)} aria-pressed={traits.color === c.value} disabled={disabled}
            className={`swatch ${traits.color === c.value ? 'on' : ''}`} style={{ background: c.value }} onClick={() => onChange({ color: c.value })} />
        ))}
      </Section>}
      {show('face') && <>
        <Section title={t('edGaze')} kicker={t('edWindows')}>{EYES.map((e) => option('eyes', e, names.eyes[e], <EyesIcon style={e} />))}</Section>
        <Section title={t('edMug')} kicker={t('edOpt')}>{MOUTHS.map((m) => option('mouth', m, names.mouth[m], <MouthIcon style={m} />))}</Section>
        <Section title={t('edFace')} kicker={t('edOptic')}>{FACES.map((f) => option('face', f, names.face[f], <FaceIcon style={f} />))}</Section>
      </>}
      {show('detail') && <>
        <Section title={t('edLid')} kicker={t('edHead')}>{HEADS.map((h) => option('head', h, headLabels[h], <HeadIcon style={h} />))}</Section>
        <Section title={t('edExtras')} kicker={t('edDrama')}>{extra('bow', t('edBow'))}{extra('cheeks', t('edBlush'))}</Section>
      </>}
    </div>
  );
}

const LIGHTS = ['studio', 'golden', 'neon'];
/* The studio stage, after the character creators the owner supplied: a live character on a turntable, with camera views,
   lights, drifting fog, a pulsing rim and film grain. Where there is no WebGL it shows the still picture instead. */
export function PartStage({ traits, family, name, stageRef, onShuffle, onUndo }) {
  const { t } = useApp();
  const [view, setView] = useState('whole');
  const [light, setLight] = useState('studio');
  const [spinning, setSpinning] = useState(false);
  const [live, setLive] = useState(false);
  const [turned, setTurned] = useState(false); // the hint has done its work
  const canvas = useRef(null);
  const stage = useRef(null);
  const lookKey = JSON.stringify(traits);
  const latest = useRef(traits);
  latest.current = traits;

  useEffect(() => {
    if (typeof WebGLRenderingContext === 'undefined') return undefined;
    let over = false;
    let watch;
    import('../services/felt-stage.ts').then(({ createFeltStage }) => {
      if (over || !canvas.current) return;
      const made = createFeltStage(canvas.current, (angle) => { canvas.current?.setAttribute('aria-valuenow', String(angle)); });
      if (!made) return;
      stage.current = made;
      const follow = () => { const on = motionNow() !== 'still'; made.setMotion(on); if (!on) setSpinning(false); };
      follow();
      const phone = canvas.current.closest('.phone');
      if (phone) { watch = new MutationObserver(follow); watch.observe(phone, { attributes: true, attributeFilter: ['data-motion'] }); }
      made.setTraits(latest.current).then(() => { if (!over) setLive(true); }, () => { /* the still picture stays */ });
    }).catch(() => { /* the still picture stays */ });
    return () => { over = true; watch?.disconnect(); stage.current?.dispose(); stage.current = null; };
  }, []);
  // A changed look flashes like a shutter as it arrives, and is swept by a line of light. Two identical animations take
  // turns to restart, at most twice a second, so quick changes never flicker.
  const [shots, setShots] = useState(0);
  const shown = useRef({ key: lookKey, at: 0 });
  useEffect(() => {
    if (!live || shown.current.key === lookKey) return;
    shown.current.key = lookKey;
    stage.current?.setTraits(latest.current).then(() => {
      if (Date.now() - shown.current.at < 500) return;
      shown.current.at = Date.now();
      setShots((n) => n + 1);
    }, () => { /* the last look stays */ });
  }, [lookKey, live]);
  useEffect(() => { stage.current?.setView(view); }, [view, live]);
  useEffect(() => { stage.current?.setLight(light); }, [light, live]);
  useEffect(() => { stage.current?.setSpinning(spinning); }, [spinning, live]);

  const shot = shots ? `shot-${shots % 2}` : '';

  const lean = (event) => {
    if (event.pointerType !== 'mouse') return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width - 0.5) * 2;
    const y = ((event.clientY - box.top) / box.height - 0.5) * 2;
    stage.current?.lean(x, y);
    event.currentTarget.style.setProperty('--px', x.toFixed(3));
    event.currentTarget.style.setProperty('--py', y.toFixed(3));
  };
  const rest = (event) => { stage.current?.lean(0, 0); event.currentTarget.style.setProperty('--px', '0'); event.currentTarget.style.setProperty('--py', '0'); };
  const onKeyDown = (event) => {
    const step = { ArrowRight: 15, ArrowLeft: -15 }[event.key];
    if (!step) return;
    event.preventDefault();
    setSpinning(false); setTurned(true);
    stage.current?.turn(step);
  };
  return (
    <div className={`studio-stage t-${family} light-${light} view-${view} ${live ? 'live' : ''}`} onPointerMove={lean} onPointerLeave={rest}>
      <i className="studio-fog" aria-hidden="true" />
      <i className="studio-light" aria-hidden="true" />
      <i className="studio-floor" aria-hidden="true" />
      <div className="studio-camera" ref={stageRef}>
        {!live && <div className="studio-sway"><div className="studio-breathe"><Character traits={traits} showShadow={false} keepLast /></div></div>}
      </div>
      {/* Turning is a slider from 0 to 359 degrees: dragged, or moved with the arrow keys. */}
      <canvas ref={canvas} className={`studio-live ${shot}`} role="slider" tabIndex={live ? 0 : -1} aria-hidden={live ? undefined : true}
        aria-label={t('stTurn')} aria-valuemin={0} aria-valuemax={359} aria-valuenow={0} onKeyDown={onKeyDown}
        onPointerDown={() => { setSpinning(false); setTurned(true); }} />
      <i className="studio-rim" aria-hidden="true" />
      <i className="studio-grain" aria-hidden="true" />
      {shot && <i className={`studio-shot ${shot}`} aria-hidden="true" />}
      <b className="studio-name"><i className="live-dot" aria-hidden="true" />{name}</b>
      {live && !turned && <span className="studio-hint" aria-hidden="true">↔ {t('stDrag')}</span>}
      <div className="studio-lights" role="group" aria-label={t('stLight')}>
        {LIGHTS.map((id) => <button key={id} className={`l-${id}`} aria-pressed={light === id} aria-label={t(`stLight_${id}`)} title={t(`stLight_${id}`)} onClick={() => setLight(id)} />)}
      </div>
      <div className="studio-tools">
        <button className="ibtn" aria-label={t('stShuffle')} title={t('stShuffle')} onClick={onShuffle}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7h3.5c5 0 6 10 11 10H21M3 17h3.5c1.8 0 3-1.3 4-3M13.5 10c1-1.7 2.2-3 4-3H21M18 4l3 3-3 3M18 14l3 3-3 3" /></svg>
        </button>
        {live && motionNow() !== 'still' && <button className={`ibtn ${spinning ? 'on' : ''}`} aria-pressed={spinning} aria-label={t('stSpin')} title={t('stSpin')} onClick={() => { setSpinning((on) => !on); setTurned(true); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12c0 2.2-4 4-9 4s-9-1.8-9-4 4-4 9-4c2.3 0 4.4.4 6 1M18.5 5.5l.5 3.5-3.5.8M12 3v18" /></svg>
        </button>}
        {onUndo && <button className="ibtn" aria-label={t('stUndo')} title={t('stUndo')} onClick={onUndo}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 5L4 9l4 4M4 9h10a6 6 0 0 1 0 12h-4" /></svg>
        </button>}
      </div>
      <div className="studio-views" role="group" aria-label={t('stView')}>
        <Seg options={[{ v: 'whole', l: t('stWhole') }, { v: 'portrait', l: t('stPortrait') }, { v: 'face', l: t('stFace') }]} value={view} onChange={setView} />
      </div>
    </div>
  );
}

const STUDIO_TABS = [['shape', 'stShape'], ['colour', 'stColour'], ['face', 'stFace'], ['detail', 'stDetail']];
/** One group of controls at a time, so the character stays in view while it changes. */
export function StudioTabs({ traits, onChange }) {
  const { t } = useApp();
  const [tab, setTab] = useState('shape');
  const id = useId();
  const list = useRef(null);
  const onKeyDown = (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (STUDIO_TABS.findIndex(([name]) => name === tab) + step + STUDIO_TABS.length) % STUDIO_TABS.length;
    setTab(STUDIO_TABS[next][0]);
    list.current.children[next].focus();
  };
  return (
    <div>
      <div className="studio-tabs" role="tablist" aria-label={t('stLook')} ref={list} onKeyDown={onKeyDown}>
        {STUDIO_TABS.map(([name, label]) => (
          <button key={name} role="tab" id={`${id}-${name}`} aria-selected={tab === name} aria-controls={`${id}-panel`} tabIndex={tab === name ? 0 : -1} onClick={() => setTab(name)}>{t(label)}</button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${tab}`} className="studio-panel">
        <CustomizerLike key={tab} traits={traits} onChange={onChange} section={tab} />
      </div>
    </div>
  );
}

import React from 'react';
import { useApp } from '../app.jsx';
import { SunMascot } from './ink-art.jsx';
import { store } from '../core/local-store';
import { ROUTE_KEYS, reportScreen } from '../core/assessment-routes.ts';

/* One line icon per place, drawn on a 24 px grid. */
const ICONS = {
  base: 'M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1Z',
  sky: 'M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9Z',
  cabinet: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  journal: 'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM8 8h7M8 12h7M8 16h4',
  coach: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9ZM19 15v5M16.5 17.5h5',
  universe: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM4 16.5c-2-2.5 1.5-7 7-9.8s10.5-3 11-.7-3.5 6.2-9 9-8 3-9 1.5Z',
  checkin: 'M12 20S4 15 4 9.3C4 6.5 6 4.5 8.3 4.5c1.7 0 3 .9 3.7 2.3.7-1.4 2-2.3 3.7-2.3C18 4.5 20 6.5 20 9.3 20 15 12 20 12 20Z',
  practice: 'M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0',
  synastry: 'M9 6a6 6 0 1 0 0 12A6 6 0 0 0 9 6ZM15 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z',
  report: 'M5 20V11M12 20V4M19 20v-6',
  you: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0',
};
const Icon = ({ name }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>
);

/** The desktop menu. It stays in reach beside a page opened from it, and choosing a place closes that page. */
export function SideNav({ inert, onMapHover }) {
  const { t, state, go, dockTab, setDockTab, overlay, setOverlay, profile, premium, user } = useApp();
  const page = typeof overlay === 'string' ? overlay : overlay?.kind ?? null;
  const tab = (id) => () => { setOverlay(null); setDockTab(id); if (state !== 'intro') go('intro'); };
  const screen = (id) => () => { setOverlay(null); if (state !== id) go(id); };
  const open = (kind) => () => setOverlay(kind);
  const onTab = (id) => !page && state === 'intro' && dockTab === id;
  const main = [
    { id: 'base', label: t('base'), on: onTab('base'), go: tab('base') },
    { id: 'sky', label: t('sky'), on: onTab('sky'), go: tab('sky') },
    { id: 'cabinet', label: t('cabinet'), on: !page && state === 'cabinet', go: screen('cabinet') },
    { id: 'journal', label: t('journalT'), on: page === 'journal', go: open('journal') },
    { id: 'coach', label: t('coach'), on: page === 'coach' || page === 'paywall', go: open(premium ? 'coach' : 'paywall'), locked: !premium },
  ];
  const tools = [
    { id: 'universe', label: t('universe'), on: !page && (state === 'universe' || state === 'innerverse'), go: screen('universe') },
    { id: 'checkin', label: t('checkin'), on: page === 'checkin', go: open('checkin') },
    { id: 'practice', label: t('practice'), on: page === 'practice', go: open('practice') },
    { id: 'synastry', label: t('synastry'), on: page === 'synastry', go: open('synastry') },
    { id: 'report', label: t('report'), on: !page && state === 'assessment-results', go: () => screen(reportScreen(Boolean(profile), Boolean(store.load(ROUTE_KEYS.parts2.result, null))))() },
  ];
  const item = ({ id, label, on, go: act, locked }) => (
    <button key={id} className={`side-item ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined} onClick={act} data-fx={id === 'universe' && !on ? 'dive' : undefined}
      onPointerEnter={id === 'universe' ? onMapHover : undefined}>
      <Icon name={id} /><span className="grow">{label}</span>{locked && <span aria-hidden="true" style={{ fontSize: 11 }}>🔒</span>}
    </button>
  );
  return (
    <nav className="side-nav" aria-label={t('menu')} inert={inert ? '' : undefined}>
      <button className="side-brand" onClick={tab('base')}><SunMascot size={38} /><span>Innerverse</span></button>
      <div>{main.map(item)}</div>
      <div className="side-tools"><div className="side-kicker">{t('tools')}</div>{tools.map(item)}</div>
      <div className="side-foot">{item({ id: 'you', label: user?.email ?? t('you'), on: onTab('you'), go: tab('you') })}</div>
    </nav>
  );
}

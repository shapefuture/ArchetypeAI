import React, { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ModalLayer } from './ui/modal-layer.jsx';
import { SideNav } from './ui/side-nav.jsx';
import { useDesktop } from './ui/use-desktop.ts';
import { installPress } from './alive/body.ts';
import { clearMarks, lab } from './alive/clock.ts';
import { liveOnce, startDirector } from './alive/director.ts';
import { finds, onFinds } from './alive/finds.ts';
import { installUnfolding } from './alive/moments.ts';
import { revealFromFocus } from './alive/motion.ts';
import { twinkle } from './alive/marks.ts';
import { setSound } from './alive/sound.ts';
import { store, KEYS } from './core/local-store';
import { REMINDERS_KEY, readReminderSettings, reminderDecision } from './core/reminder-policy.ts';
import { auth } from './core/auth.service.ts';
import { AI, ResilientAiAdapter } from './core/ai.adapter.ts';
import { billing } from './core/billing.service.ts';
import { telemetry } from './core/telemetry.ts';
import { loadSensoryPreferences, saveSensoryPreferences, selectSensoryPreset, updateSensoryPreference } from './core/sensory-preferences.ts';
import { afterSeen, readingTime } from './core/toast-time.ts';
import { ambience, bindAmbienceSignals } from './services/ambience-gate.ts';
import { navEntry, navOverlay, navSheet, planNavigation, readNavEntry, sameSheet } from './core/navigation-history.ts';
import { localizeParts, storedParts } from './pal/seed-copy.ts';

/* A stored report of the wrong shape (not an object with its parts) is treated as no report, not drawn. */
const usableProfile = (saved) => (saved && typeof saved === 'object' && !Array.isArray(saved) && Array.isArray(saved.parts) ? saved : null);

import { t as translate, STRINGS } from './i18n/strings.ts';
import { usableParts } from './core/usable-parts.ts';
import { Loading, Onboarding, Intro, downloadBackup } from './screens/landing.jsx';
const AdminDashboard = lazy(() => import('./screens/admin.jsx').then((module) => ({ default: module.AdminDashboard })));
const FullAssessment = lazy(() => import('./screens/full-assessment.jsx').then((module) => ({ default: module.FullAssessment })));
const Legacy64Assessment = lazy(() => import('./screens/legacy-assessment.jsx').then((module) => ({ default: module.Legacy64Assessment })));
const Practice = lazy(() => import('./screens/practice.jsx').then((module) => ({ default: module.Practice })));
const CheckIn = lazy(() => import('./screens/check-in.jsx').then((module) => ({ default: module.CheckIn })));
const PartsTwo = lazy(() => import('./screens/parts-two.jsx').then((module) => ({ default: module.PartsTwo })));
const BackupRestore = lazy(() => import('./screens/backup-restore.jsx').then((module) => ({ default: module.BackupRestore })));

/* Everything past the landing screens loads on demand, so the first visit
   downloads only what onboarding and the intro need (h0y0g). The same loaders
   are warmed once the browser is idle, so later navigation stays instant. */
const loadCabinet = () => import('./screens/cabinet.jsx');
const loadAssessment = () => import('./screens/assessment.jsx');
const loadInnerverse = () => import('./screens/innerverse.jsx');
const loadOverlays = () => import('./overlays.jsx');
const named = (load, name) => lazy(() => load().then((module) => ({ default: module[name] })));
const Cabinet = named(loadCabinet, 'Cabinet');
const PartSheet = named(loadCabinet, 'PartSheet');
const PartEditor = named(loadCabinet, 'PartEditor');
const Chemistry = named(loadCabinet, 'Chemistry');
const CharterSheet = named(loadCabinet, 'CharterSheet');
const Assessment = named(loadAssessment, 'Assessment');
const Gate = named(loadAssessment, 'Gate');
const Descent = named(loadAssessment, 'Descent');
const Results = named(loadAssessment, 'Results');
const Innerverse = named(loadInnerverse, 'Innerverse');
const SpecialistView = named(loadInnerverse, 'SpecialistView');
const Coach = named(loadOverlays, 'Coach');
const Help = named(loadOverlays, 'Help');
const InstallPrompt = named(loadOverlays, 'InstallPrompt');
const SynastryOv = named(loadOverlays, 'SynastryOv');
const Therapist = named(loadOverlays, 'Therapist');
const Login = named(loadOverlays, 'Login');
const MapGate = named(loadOverlays, 'MapGate');
const Paywall = named(loadOverlays, 'Paywall');
const UniverseFail = named(loadOverlays, 'UniverseFail');
const Journal = named(loadOverlays, 'Journal');
const Share = named(loadOverlays, 'Share');
const Booking = named(loadOverlays, 'Booking');
const Ritual = lazy(() => import('./screens/ritual.jsx').then((module) => ({ default: module.Ritual })));

/* Dialog names for screen readers: the overlay kind is a route id, not copy. */
const OVERLAY_LABEL_KEYS = {
  booking: 'bookSession', login: 'loginT', mapgate: 'mapGateT', paywall: 'pwT',
  'universe-fail': 'uniFailT', admin: 'adminTools', journal: 'journalT', ritual: 'ritualT', help: 'helpT', install: 'installT',
};
/* On a wide window the side menu stays beside these screens. The assessments and onboarding hide it: one thing at a time. */
const MENU_SCREENS = new Set(['intro', 'cabinet', 'universe', 'innerverse', 'assessment-results', 'specialist-client-view']);
/* Questions that need an answer first, so they cover the menu too. Every other overlay is a page beside it. */
const DIALOG_OVERLAYS = new Set(['install', 'mapgate', 'universe-fail']);
const overlayLabelKey = (kind) => OVERLAY_LABEL_KEYS[kind] ?? kind;

/**
 * Fetches the deferred screens as soon as the page has loaded: after the first
 * screen's own files (so they never compete with it), but without waiting for
 * an idle moment, so a tap on Cabinet does not wait behind the felt
 * thumbnails' rendering.
 */
function warmDeferredScreens() {
  if (typeof window === 'undefined') return;
  const warm = () => setTimeout(() => { for (const load of [loadCabinet, loadAssessment, loadOverlays, loadInnerverse]) load().catch(() => {}); }, 0);
  if (document.readyState === 'complete') warm();
  else window.addEventListener('load', warm, { once: true });
}
import { RouteBoundary, RouteFrame } from './ui/route-boundary.jsx';
import { homeScreen, resolveBootRoute, withoutDeepLink } from './core/boot.ts';

const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

/* Clears only the deep-link parameter; called once the requested screen has rendered. */
function settleDeepLink() {
  try {
    const current = `${location.pathname}${location.search}${location.hash}`;
    const next = withoutDeepLink(current);
    if (next !== current) history.replaceState(history.state, '', next);
  } catch { /* URL cleanup is best-effort */ }
}

async function restoreCanonicalProfile(lang) {
  if (store.load(KEYS.profile, null)) return null;
  const input = store.load('INNERVERSE_PROFILE_V1', null);
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  try {
    const [scoring, taxonomy, adapter] = await Promise.all([
      import('../shared/core/data/scoring-v2'),
      import('../shared/core/data/parts'),
      import('./core/clinical-profile-adapter.ts'),
    ]);
    const { RESOURCES, SHADOW_PARTS } = taxonomy;
    const validAnswers = (values, count) => Array.isArray(values) && values.length === count
      && values.every((value) => Number.isInteger(value) && value >= 1 && value <= 5);
    if (!input.shadow || !input.resources || !validAnswers(input.self, 8)
      || !validAnswers(input.shadow?.[SHADOW_PARTS[0]], 8)
      || !validAnswers(input.resources?.[RESOURCES[0]], 6)
      || !Number.isInteger(input.validity?.attention) || input.validity.attention < 1 || input.validity.attention > 5
      || !validAnswers(input.validity?.infrequency, 2)) return null;
    if (!SHADOW_PARTS.every((id) => validAnswers(input.shadow[id], 8))
      || !RESOURCES.every((id) => validAnswers(input.resources[id], 6))) return null;
    return adapter.adaptClinicalProfile(scoring.scoreProfile(input), lang);
  } catch {
    return null;
  }
}

/* For checks only: stop the clock and step it, or ask for one sign of life. */
if (typeof window !== 'undefined') window.__alive = { ...lab, once: liveOnce };

export default function App() {
  /* ── cross-cutting state ── */
  // Only en and ru exist; any other stored value would blank every label.
  const [lang, setLang] = useState(() => (store.load('ifs.lang', 'ru') === 'en' ? 'en' : 'ru'));
  const [theme, setTheme] = useState(() => store.load('ifs.theme', 'light'));
  const [sensory, setSensory] = useState(() => loadSensoryPreferences());
  const [sensoryStored, setSensoryStored] = useState(true); // false when the browser refused to save the last choice
  const [state, setState] = useState('loading'); // the @switch
  const [dockTab, setDockTab] = useState('base');
  const [user, setUser] = useState(() => auth.currentUser());
  const [premium, setPremium] = useState(() => billing.isPremium());
  const [parts, setPartsRaw] = useState(() => {
    return usableParts(store.load(KEYS.parts, null));
  });
  const [profile, setProfileRaw] = useState(() => usableProfile(store.load(KEYS.profile, null)));
  const [crossTabSync, setCrossTabSync] = useState(0);
  const persistTranslation = useRef(true);
  const translatedLang = useRef(null);
  const langSavePending = useRef(false);
  const [overlay, setOverlay] = useState(null); // string | {kind, ...payload}
  const [sheet, setSheet] = useState(null);      // {type, ...}
  const [toastMsg, setToastMsg] = useState(null);
  const toastEl = useRef(null);
  // Buttons sink under a finger, and in a pause one small thing on the page lives for a moment (alive/).
  useEffect(() => installPress(), []);
  useEffect(() => installUnfolding(), []);
  useEffect(() => startDirector(), []);
  useEffect(() => onFinds(() => { const find = finds().at(-1); if (find) foundSomething.current?.(find); }), []);
  const foundSomething = useRef(null);
  const [uniError, setUniError] = useState(false);
  const [deferredInstall, setDeferredInstall] = useState(null);
  const uniRef = useRef(null); // UniverseAPI once inited
  const [uniReady, setUniReady] = useState(false);
  const [uniHovered, setUniHovered] = useState(false);

  useEffect(() => () => {
    uniRef.current?.dispose();
    uniRef.current = null;
  }, []);
  useEffect(() => {
    const message = (event) => toast([event.detail?.title, event.detail?.body].filter(Boolean).join(' · '));
    window.addEventListener('ifs:push-message', message);
    return () => window.removeEventListener('ifs:push-message', message);
  }, []);
  /* keep <html lang> + theme in sync (RU font fallback, no theme flash) */
  useEffect(() => { warmDeferredScreens(); }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = lang === 'ru' ? 'Innerverse · карта ваших частей' : 'Innerverse · your inner system';
  }, [lang]);
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    // The browser's own bars take the page's colour.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#12132B' : '#FAF9F5');
  }, [theme]);
  // Restore is an explicit local action. Refresh mounted state immediately;
  // it must not require a reload or trigger a cloud upload.
  useEffect(() => {
    const refresh = () => {
      setPartsRaw(usableParts(store.load(KEYS.parts, null)));
      setProfileRaw(usableProfile(store.load(KEYS.profile, null)));
      setLang(store.load('ifs.lang', 'ru') === 'en' ? 'en' : 'ru');
      setTheme(store.load('ifs.theme', 'light'));
      setState('intro');
      setSheet(null);
      setOverlay(null);
    };
    window.addEventListener('ifs:local-restored', refresh);
    return () => window.removeEventListener('ifs:local-restored', refresh);
  }, []);
  useEffect(() => {
    // After adopting data from another tab, translate it for this tab in memory only:
    // writing it back would make two tabs in different languages overwrite each other.
    // A language change is this tab's own action (storage events never change `lang`), so it must reach storage
    // even when an adoption from another tab arrives in the same render, or cancels this run before it saves.
    // The switch stays pending until a run actually writes it (ArchetypeAI-0oajw).
    if (translatedLang.current !== null && translatedLang.current !== lang) langSavePending.current = true;
    translatedLang.current = lang;
    const persist = persistTranslation.current || langSavePending.current;
    persistTranslation.current = true;
    // With no translated report there is nothing to save, so the switch is not left pending for a later adoption.
    if (profile?.testModel !== 'angular-v2' || !profile.clinical) { langSavePending.current = false; return; }
    let active = true;
    import('./core/clinical-profile-adapter.ts').then(({ adaptClinicalProfile }) => {
      if (!active) return;
      // Another tab may have saved a newer result: adopt it instead of writing this tab's older copy over it.
      const stored = usableProfile(store.load(KEYS.profile, null));
      if (stored && stored.createdAt !== profile.createdAt) { setProfileRaw(stored); return; }
      const rebuilt = adaptClinicalProfile(profile.clinical, lang);
      const translated = { ...rebuilt.profile, createdAt: profile.createdAt };
      setProfileRaw(translated);
      if (persist) store.save(KEYS.profile, translated);
      setPartsRaw(() => {
        const byId = new Map(rebuilt.parts.map((part) => [part.id, part]));
        const next = usableParts(store.load(KEYS.parts, null)).map((part) => {
          const canonical = byId.get(part.id);
          if (!canonical) return part;
          const autoName = !part.name || [part.nameEn, part.nameRu, canonical.nameEn, canonical.nameRu].includes(part.name);
          return { ...part, name: autoName ? canonical.name : part.name, nameEn: canonical.nameEn, nameRu: canonical.nameRu,
            archetype: { ...canonical.archetype, ...part.archetype } };
        });
        if (persist) { store.save(KEYS.parts, next); langSavePending.current = false; }
        return next;
      });
    });
    return () => { active = false; };
  }, [lang, profile?.createdAt, profile?.testModel, crossTabSync]);
  useEffect(() => {
    if (profile) return undefined;
    let active = true;
    restoreCanonicalProfile(lang).then((restoredClinical) => {
      if (!active || !restoredClinical) return;
      setPartsRaw((current) => {
        const scoredIds = new Set(restoredClinical.parts.map((part) => part.id));
        const preserved = current.filter((part) => !scoredIds.has(part.id) && !String(part.id).startsWith('seed-'));
        const next = [...restoredClinical.parts, ...preserved];
        store.save(KEYS.parts, next);
        return next;
      });
      setProfileRaw(restoredClinical.profile);
      store.save(KEYS.profile, restoredClinical.profile);
    });
    return () => { active = false; };
  }, [lang, profile]);
  useEffect(() => {
    let active = true;
    setPremium(billing.isPremium());
    billing.restore().then((verified) => { if (active) setPremium(verified); });
    return () => { active = false; };
  }, [user?.uid]);
  /* debug/introspection hook for smoke probes */
  useEffect(() => { window.__APP_STATE = state; }, [state]);

  const t = useCallback((k) => (STRINGS[k] ? translate(k, lang) : k), [lang]);
  const toastEnd = useRef(null);
  const toast = useCallback((msg) => {
    setToastMsg(msg);
    toastEnd.current?.();
    toastEnd.current = afterSeen(readingTime(String(msg)), () => setToastMsg(null));
  }, []);
  useEffect(() => () => toastEnd.current?.(), []);
  foundSomething.current = (find) => toast('✦ ' + t('findNew') + ': ' + t(`find_${find.moment}`) + (find.who ? `: ${t(`kind_${find.who}`)}` : ''));

  // Sample-part text is shown in the reader's language but stored in English (pal/seed-copy.ts).
  const setParts = useCallback((next) => {
    const stored = storedParts(next);
    setPartsRaw(stored);
    store.save(KEYS.parts, stored);
  }, []);
  const shownParts = useMemo(() => localizeParts(parts, lang), [parts, lang]);

  // A save that did not fit in this browser's storage is said out loud, not lost silently.
  useEffect(() => {
    const onFull = () => toast('⚠ ' + t('storageFull'));
    window.addEventListener('ifs:storage-full', onFull);
    return () => window.removeEventListener('ifs:storage-full', onFull);
  }, [toast, t]);

  // Another tab saved the parts map or a report: adopt it, so an edit here never writes back stale state.
  useEffect(() => {
    const onStorage = (event) => {
      if (event.storageArea !== localStorage) return;
      if (event.key !== KEYS.profile && event.key !== KEYS.parts) return;
      if (event.key === KEYS.profile) setProfileRaw(usableProfile(store.load(KEYS.profile, null)));
      else {
        const saved = store.load(KEYS.parts, null);
        if (Array.isArray(saved)) setPartsRaw(usableParts(saved));
      }
      // The other tab may use the other language: re-translate here, without saving.
      persistTranslation.current = false;
      setCrossTabSync((value) => value + 1);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  // A restored report is not a new report: `archive: false` keeps the History archive as it is.
  const setProfile = useCallback((next, options) => {
    setProfileRaw(next);
    if (next) { store.save(KEYS.profile, next); if (options?.archive !== false) store.archive(KEYS.history, next); }
    else store.remove(KEYS.profile);
  }, []);
  // Presentation choices only: they never touch parts, profile, scores, or assessment drafts.
  // A refused save keeps the choice active for this session and is reported by the settings screen.
  const commitSensory = useCallback((next) => {
    setSensory(next);
    setSensoryStored(saveSensoryPreferences(next));
  }, []);
  const applySensoryPreset = useCallback((preset) => commitSensory(selectSensoryPreset(preset)), [commitSensory]);
  const updateSensory = useCallback((key, value) => commitSensory(updateSensoryPreference(sensory, key, value)), [commitSensory, sensory]);
  useEffect(() => { setSound(sensory.sound); }, [sensory.sound]);
  useEffect(() => { uniRef.current?.setMotionMode(sensory.motion); }, [sensory.motion]);

  /* ── ambience: rests while hidden, while text is typed, or while an error is shown ── */
  useEffect(() => bindAmbienceSignals(document), []);
  useEffect(() => {
    const root = document.documentElement;
    const sync = (active) => { root.dataset.ambience = active ? 'on' : 'paused'; };
    sync(ambience.active);
    return ambience.subscribe(sync);
  }, []);
  useEffect(() => { ambience.set('error', uniError || overlay === 'universe-fail'); }, [uniError, overlay]);

  // Going home or Back slides the other way, as in the supplied prototype.
  const [direction, setDirection] = useState('forward');
  const go = useCallback((next) => {
    setDirection(next === 'intro' ? 'back' : 'forward');
    clearMarks();
    setState(next);
    telemetry.record('state', next);
    // leaving universe only sleeps it (instant re-entry)
    if (next !== 'universe' && uniRef.current) uniRef.current.sleep();
  }, []);

  /* ── boot: local-first. The route comes from the URL and local onboarding state in the
     same tick the shell mounts; there is no timed wait. Cloud/auth connects in the background
     and never gates navigation, including offline. The deep link stays in the URL until its
     screen has rendered, so a failed route chunk can still be retried. ── */
  const [bootRoute] = useState(() => resolveBootRoute(location.search, Boolean(store.load(KEYS.onboarded, false))));
  const authStarted = useRef(false);
  useEffect(() => {
    setState(bootRoute.screen);
    if (bootRoute.overlay) setOverlay(bootRoute.overlay);
    if (authStarted.current) return;
    authStarted.current = true;
    auth.anonymousBootstrap().then((u) => setUser(u));
  }, [bootRoute]);
  /* ── browser history: Back/Forward restore the route and open layers; URLs never change ── */
  const overlayKind = navOverlay(overlay);
  const sheetPart = navSheet(sheet);
  const sheetId = sheetPart?.id ?? null;
  const routeRef = useRef(state);
  const mainRef = useRef(null);
  // A deep link to a screen opens above the home entry, so Back from it returns home instead of leaving the app.
  const homeSeeded = useRef(false);
  useEffect(() => {
    routeRef.current = state;
    let steps = planNavigation(readNavEntry(window.history.state), { route: state, overlay: overlayKind, sheet: sheetPart });
    const home = { route: homeScreen(Boolean(store.load(KEYS.onboarded, false))), overlay: null, sheet: null };
    if (!homeSeeded.current && state === bootRoute.screen && home.route !== bootRoute.screen && steps.length === 1 && steps[0].op === 'replace') {
      homeSeeded.current = true;
      steps = [{ op: 'replace', view: home, from: null }, { op: 'push', view: steps[0].view, from: home }];
    }
    for (const step of steps) {
      if (step.op === 'back') window.history.back();
      else window.history[step.op === 'push' ? 'pushState' : 'replaceState'](navEntry(step.view, step.from), '');
    }
  }, [state, overlayKind, sheetId]);
  useEffect(() => {
    const onPop = (event) => {
      const target = readNavEntry(event.state);
      if (!target) return;
      if (target.route !== routeRef.current) { go(target.route); setDirection('back'); }
      setOverlay((current) => (navOverlay(current) === target.overlay ? current : target.overlay));
      setSheet((current) => (sameSheet(navSheet(current), target.sheet) ? current : target.sheet));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [go]);
  // A route transition moves focus to the main landmark unless a layer owns focus.
  useEffect(() => {
    if (state === 'loading' || overlay || sheet) return;
    mainRef.current?.focus({ preventScroll: true });
  }, [state]);


  /* ── PWA install prompt (auto-opens once/week after 9s on intro) ── */
  useEffect(() => {
    const onBip = (e) => { e.preventDefault(); setDeferredInstall(e); };
    window.addEventListener('beforeinstallprompt', onBip);
    return () => window.removeEventListener('beforeinstallprompt', onBip);
  }, []);
  /* PWA install nudge: once, 30s after reaching the app; never for returning/installed users */
  useEffect(() => {
    if (state !== 'intro') return undefined;
    const iv = setTimeout(() => {
      try {
        const done = localStorage.getItem('ifs.install.nudge') === '1';
        const standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
        if (done || standalone) return;
        localStorage.setItem('ifs.install.nudge', '1');
        setOverlay((o) => o ?? 'install');
      } catch { /* */ }
    }, 30000);
    return () => clearTimeout(iv);
  }, [state]);

  const [universeMode, setUniverseMode] = useState('parts');

  /* ── map gate on first Sky entry without a test ── */
  const openSky = useCallback(() => {
    if (!profile && !store.load('ifs.mapgate.done', false)) { setOverlay('mapgate'); return; }
    go('universe');
  }, [profile, go]);

  /* ── context value ── */
  const ctx = useMemo(() => ({
    lang, setLang: (l) => { setLang(l); store.save('ifs.lang', l); },
    theme, setTheme: (v) => { store.save('ifs.theme', v); revealFromFocus(() => flushSync(() => setTheme(v))); },
    sensory, sensoryStored, applySensoryPreset, updateSensory,
    t, state, go, dockTab, setDockTab,
    user, setUser, premium, setPremiumOn: (v) => { setPremium(v); },
    parts: shownParts, setParts, profile, setProfile,
    overlay, setOverlay, sheet, setSheet, toast,
    downloadBackup,
    billing, AI, telemetry, auth,
    uniRef, uniReady, setUniReady, uniError, setUniError,
    deferredInstall,
    openPaywall: () => setOverlay('paywall'),
    openSheet: setSheet,
    openSky,
    universeMode, setUniverseMode,
    retryUniverse: () => { setUniError(false); enterUniverse(); },
  }), [lang, theme, t, state, go, dockTab, user, premium, shownParts, setParts, profile, setProfile, overlay, sheet, toast, uniReady, uniError, deferredInstall, universeMode, sensory, sensoryStored, applySensoryPreset, updateSensory]);

  /* ── universe host: outside the switch; renderer chunk on first entry ── */
  const enterUniverse = useCallback(async (isActive = () => true) => {
    try {
      const host = document.getElementById('universe-host');
      if (!host) throw new Error('no host');
      const mod = await import('./services/universe-scene.ts');
      if (!isActive() || !host.isConnected) return;
      if (!uniRef.current) uniRef.current = mod.initUniverse(host, theme === 'dark', sensory.motion);
      uniRef.current.setMotionMode(sensory.motion);
      uniRef.current.setParts(shownParts);
      uniRef.current.onPick((id, x, y) => { if (x !== undefined) twinkle(x, y - 26, { size: 13 }); setSheet({ type: 'part', id }); });
      uniRef.current.wake();
      uniRef.current.resize();
      setUniReady(true);
      setUniError(false);
      if (!store.load(KEYS.helpSeen, false)) { setOverlay('help'); store.save(KEYS.helpSeen, true); }
    } catch (e) {
      if (!isActive()) return;
      console.error(e);
      setUniError(true);
      setOverlay('universe-fail');
    }
  }, [shownParts, sensory.motion, theme]);

  useEffect(() => {
    let active = true;
    if (state === 'universe') enterUniverse(() => active);
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // prefetch renderer chunk on hover of Sky tab
  const prefetchUni = useCallback(() => {
    if (uniHovered) return;
    setUniHovered(true);
    import('./services/universe-scene.ts').catch(() => {});
  }, [uniHovered]);

  /* ── sealed verdict resurfacing (JITAI) ── */
  useEffect(() => {
    // Stored data may come from an older build or a restore: never trust its shape.
    const stored = store.load('ifs.sealed', []);
    const sealed = Array.isArray(stored) ? stored.filter((s) => s && typeof s.until === 'number' && typeof s.text === 'string') : [];
    const due = sealed.filter((s) => s.until <= Date.now());
    // Quiet hours and a skip for today hold the resurfacing. It is an in-app note shown on open, so it needs no opt-in.
    const held = reminderDecision(readReminderSettings(store.load(REMINDERS_KEY, null)), new Date());
    if (held.reason === 'quiet-hours' || held.reason === 'skipped-today') return;
    if (due.length) {
      const next = sealed.filter((s) => s.until > Date.now());
      // The due notes move into the journal, which keeps them on screen and in storage: a toast is too brief for a note.
      const journal = store.load('ifs.journal', []);
      const now = Date.now();
      const moved = due.map((note, index) => ({ id: now + index, at: now, kind: 'jThought', what: note.text.slice(0, 20_000), where: '', part: '', note: '' }));
      if (!store.save('ifs.journal', [...moved, ...(Array.isArray(journal) ? journal : [])])) return;
      store.save('ifs.sealed', next);
      setTimeout(() => toast(`⏳ ${t('sealedNoteJournal')}`), 1500);
    }
  }, [toast, t]);

  /* ── THE @switch ── */
  const screen = (() => {
    switch (state) {
      case 'loading': return <Loading />;
      case 'onboarding': return <Onboarding />;
      case 'intro': return <Intro />;
      case 'cabinet': return <Cabinet />;
      case 'assessment': return <Assessment />; // retained eight-part quick map
      case 'full-assessment': return <FullAssessment />; // lazy: suspended by RouteFrame
      case 'legacy-assessment': return <Legacy64Assessment />; // lazy: suspended by RouteFrame
      case 'parts-two': return <PartsTwo />; // Assessment 2.0, the default route; lazy: suspended by RouteFrame
      case 'assessment-gate': return <Gate />;
      case 'descent': return <Descent />;
      case 'assessment-results': return <Results />;
      case 'innerverse': return <Innerverse />; // alias of universe
      case 'universe': return <Innerverse />;
      case 'specialist-client-view': return <SpecialistView />;
      default: return <Loading />;
    }
  })();

  /* ── overlays (everything layered on top) ── */
  const ov = (() => {
    const kind = typeof overlay === 'string' ? overlay : overlay?.kind;
    const payload = typeof overlay === 'string' ? null : overlay;
    switch (kind) {
      case 'coach': return <Coach />;
      case 'help': return <Help />;
      case 'install': return <InstallPrompt deferred={deferredInstall} onClose={() => setOverlay(null)} />;
      case 'synastry': return <SynastryOv />;
      case 'practice': return <Suspense fallback={<Loading />}><Practice /></Suspense>;
      case 'checkin': return <Suspense fallback={<Loading />}><CheckIn /></Suspense>;
      case 'restore': return <Suspense fallback={<Loading />}><BackupRestore /></Suspense>;
      case 'therapist': return <Therapist />;
      case 'journal': return <Journal />;
      case 'ritual': return <Ritual />;
      case 'share': return <Share />;
      case 'booking': return <Booking />;
      case 'admin': return <Suspense fallback={<Loading />}><AdminDashboard /></Suspense>;
      case 'login': return <Login onClose={() => setOverlay(null)} />;
      case 'mapgate': return <MapGate />;
      case 'paywall': return <Paywall reason={payload?.reason} />;
      case 'universe-fail': return <UniverseFail />;
      default: return null;
    }
  })();

  const sheetEl = (() => {
    if (!sheet) return null;
    switch (sheet.type) {
      case 'part': return <PartSheet id={sheet.id} />;
      case 'editor': return <PartEditor part={sheet.part} />;
      case 'chemistry': return <Chemistry from={sheet.from} />;
      case 'charter': return <CharterSheet />;
      default: return null;
    }
  })();

  const desktop = useDesktop();
  const showMenu = desktop && MENU_SCREENS.has(state);
  const showDock = state === 'intro' && !desktop;
  const pageBesideMenu = showMenu && overlayKind !== null && !DIALOG_OVERLAYS.has(overlayKind);

  return (
    <AppCtx.Provider value={ctx}>
      <div className="stage">
        <div className={`phone grain ${showMenu ? 'with-rail' : ''}`} data-screen={state} data-theme={theme} data-motion={sensory.motion} data-nav={direction}
          data-texture={sensory.texture ? 'rich' : 'quiet'} data-density={sensory.density}>
          {showMenu && <SideNav inert={Boolean(sheet) || (overlayKind !== null && !pageBesideMenu)} onMapHover={prefetchUni} />}

          {/* three.js canvas — OUTSIDE the switch */}
          <div id="universe-host" className={`universe-host ${state === 'universe' ? 'on' : ''}`} />

          <div className="app-content" inert={overlay || sheet ? '' : undefined}>
            <main ref={mainRef} className="app-main" tabIndex={-1}>
              <RouteFrame resetKey={state} fallback={<Loading />} onCommit={state === 'loading' ? undefined : settleDeepLink}>
                {screen}
              </RouteFrame>
            </main>
            {showDock && <Dock onSkyHover={prefetchUni} />}
          </div>

          {toastMsg && <div className="toast" role="status" ref={toastEl}>{toastMsg}</div>}

          {sheetEl && <ModalLayer label={t('parts')} onClose={() => setSheet(null)}><RouteBoundary resetKey={sheet?.type}><Suspense fallback={<Loading />}>{sheetEl}</Suspense></RouteBoundary></ModalLayer>}
          {ov && <ModalLayer key={`${user?.linked ? user.uid : 'guest'}:${typeof overlay === 'string' ? overlay : overlay?.kind}`} label={t(overlayLabelKey(typeof overlay === 'string' ? overlay : overlay?.kind))} modal={!pageBesideMenu} onClose={() => setOverlay(null)}><RouteBoundary resetKey={typeof overlay === 'string' ? overlay : overlay?.kind}><Suspense fallback={<Loading />}>{ov}</Suspense></RouteBoundary></ModalLayer>}
        </div>
      </div>
    </AppCtx.Provider>
  );
}

/* ── dock: Base / Sky / Code× / You + center FAB (start test) ── */
function Dock({ onSkyHover }) {
  const { t, dockTab, setDockTab, go, setOverlay, profile, premium, openSheet } = useApp();
  const tabs = [
    { id: 'base', ico: 'base', label: t('base') },
    { id: 'sky', ico: 'sky', label: t('sky') },
    null, // FAB slot → Journal
    { id: 'coach', ico: 'coach', label: t('coach') },
    { id: 'you', ico: 'you', label: t('you') },
  ];
  const onTab = (id) => {
    if (id === 'sky') { onSkyHover(); }
    if (id === 'coach') { setOverlay(premium ? 'coach' : 'paywall'); return; } // paywalled tab
    setDockTab(id);
  };
  return (
    <nav className="dock">
      {tabs.map((tab, i) => {
        if (!tab) {
          return (
            <button key="fab" className="dock-fab"
              onClick={() => setOverlay('journal')}
              aria-label={t('journalT')}>
              <span className="fab-disc"><svg className="fab-bolt" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="currentColor" fillRule="evenodd" clipRule="evenodd"
                  d="M5.25 4.5A2.25 2.25 0 0 1 7.5 2.25H19a.9.9 0 0 1 .9.9v15.7a.9.9 0 0 1-.9.9H7.5a2.25 2.25 0 0 0-2.25 2.25V4.5Zm4 4.6h7.4v1.7H9.25V9.1Zm0 3.3h7.4v1.7H9.25v-1.7Zm0 3.3h4.9v1.7H9.25v-1.7Z" />
              </svg></span>
              <span className="fab-label">{t('journalT')}</span>
            </button>
          );
        }
        const Icon = ({ name, size }) => {
          const map = { base: 'M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1Z', sky: 'M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9Z', coach: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Zm7 10.5.95 2.55L22.5 17l-2.55.95L19 20.5l-.95-2.55L15.5 17l2.55-.95L19 13.5Z', you: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0' };
          return <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d={map[name]} /></svg>;
        };
        return (
          <button key={tab.id} className={`dock-tab ${dockTab === tab.id ? 'on' : ''}`} aria-current={dockTab === tab.id ? 'page' : undefined} onClick={() => onTab(tab.id)}>
            <span className="d-ico"><Icon name={tab.ico} /></span>
            <span>{tab.label}</span>
            {tab.id === 'coach' && !premium && <span className="d-lock">🔒</span>}
          </button>
        );
      })}
    </nav>
  );
}

/* ── universe chrome (close · navigate · help) ── */
function UniverseChrome() {
  const { t, lang, go, setOverlay, setSheet, parts } = useApp();
  const [hover, setHover] = useState(null);
  useEffect(() => {
    const api = window.__uni;
    return () => {};
  }, []);
  return (
    <div className="universe-chrome" style={{ paddingTop: 50 }}>
      <div className="row" style={{ padding: '6px 16px', gap: 10 }}>
        <button className="ibtn" aria-label={t('close')} onClick={() => go('intro')}>✕</button>
        <div className="grow">
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 17 }}>{t('universe')}</div>
          <div className="faint" style={{ fontSize: 11, fontWeight: 800 }}>{parts.length} {lang === 'ru' ? 'частей на карте · выберите одну' : 'parts on the map · select one'}</div>
        </div>
        <button className="ibtn" aria-label={lang === 'ru' ? 'Помощь' : 'Help'} onClick={() => setOverlay('help')}>?</button>
      </div>
      <div className="grow" />
      <div className="row" style={{ padding: '0 16px 26px', justifyContent: 'center' }}>
        <span className="degraded" style={{ opacity: .9 }}>
          {lang === 'ru' ? '◌ Ваша карта' : '◌ Your map'}
        </span>
      </div>
    </div>
  );
}

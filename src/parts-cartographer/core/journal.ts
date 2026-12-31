// The journal on this device: one reader and one writer shape for every screen, and the counts behind its chart.
import { store } from './local-store';

export const JOURNAL_KEY = 'ifs.journal';
export const JOURNAL_KINDS = ['jTrigger', 'jSensation', 'jThought', 'jPattern'] as const;
export type JournalKind = (typeof JOURNAL_KINDS)[number];
export interface JournalEntry { id: number; at: number; kind: string; what: string; where?: string; part?: string; note?: string }

/** Stored entries. Values of the wrong shape, from an older build or a restored file, are ignored. */
export function readJournal(): JournalEntry[] {
  const stored = store.load<unknown>(JOURNAL_KEY, []);
  if (!Array.isArray(stored)) return [];
  return stored.filter((entry) => entry && typeof entry === 'object' && typeof entry.what === 'string' && typeof entry.kind === 'string'
    && ['where', 'part', 'note'].every((field) => entry[field] === undefined || entry[field] === null || typeof entry[field] === 'string'));
}

/** Adds an entry on top of what is stored now. Returns false when the browser refused the write. */
export function addJournalEntry(entry: { kind: JournalKind; what: string; where?: string; part?: string; note?: string }, now = Date.now()): boolean {
  const clean = (value?: string) => (value ?? '').trim();
  return store.save(JOURNAL_KEY, [{ id: now, at: now, kind: entry.kind, what: clean(entry.what), where: clean(entry.where), part: clean(entry.part), note: clean(entry.note) }, ...readJournal()]);
}

export type Period = 'week' | 'month' | 'all';
const PERIOD_DAYS: Record<Period, number> = { week: 7, month: 30, all: Infinity };
export const BAR_LIMIT = 5;

export interface JournalInsights {
  total: number;
  /** What the bars count: the parts named in entries, or the kinds of entry when none is named. */
  by: 'part' | 'kind';
  bars: Array<{ key: string; label: string; count: number }>;
  /** Entries in the period that name no part. */
  unnamed: number;
}

/** Counts only what was written. It draws no conclusion about how the person is doing. */
export function journalInsights(entries: ReadonlyArray<JournalEntry>, period: Period, now = Date.now()): JournalInsights {
  const since = now - PERIOD_DAYS[period] * 86_400_000;
  const inPeriod = entries.filter((entry) => Number.isFinite(entry.at) && entry.at > since && entry.at <= now);
  const count = (pairs: Array<[string, string]>) => {
    const bars = new Map<string, { key: string; label: string; count: number }>();
    for (const [key, label] of pairs) {
      const bar = bars.get(key);
      if (bar) bar.count += 1; else bars.set(key, { key, label, count: 1 });
    }
    // Most named first; ties keep the most recently written name first.
    return [...bars.values()].sort((a, b) => b.count - a.count).slice(0, BAR_LIMIT);
  };
  const named = inPeriod.filter((entry) => entry.part?.trim());
  const by = named.length ? 'part' : 'kind';
  const bars = by === 'part'
    ? count(named.map((entry) => [entry.part!.trim().toLocaleLowerCase(), entry.part!.trim()]))
    : count(inPeriod.map((entry) => [entry.kind, entry.kind]));
  return { total: inPeriod.length, by, bars, unnamed: inPeriod.length - named.length };
}

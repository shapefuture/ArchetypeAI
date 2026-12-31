import { afterEach, describe, expect, it, vi } from 'vitest';
import { BAR_LIMIT, JOURNAL_KEY, addJournalEntry, journalInsights, readJournal, type JournalEntry } from './journal';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 31, 12);
const entry = (daysAgo: number, part = '', kind = 'jSensation'): JournalEntry => ({ id: daysAgo, at: NOW - daysAgo * DAY, kind, what: 'x', part });

afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

describe('journal storage', () => {
  it('reads only entries of the right shape', () => {
    const good = entry(0, 'Critic');
    localStorage.setItem(JOURNAL_KEY, JSON.stringify([good, null, 'text', { what: 1, kind: 'jThought' }, { what: 'x' }, { what: 'x', kind: 'jThought', part: 7 }]));
    expect(readJournal()).toEqual([good]);
    localStorage.setItem(JOURNAL_KEY, '{"not":"a list"}');
    expect(readJournal()).toEqual([]);
    localStorage.setItem(JOURNAL_KEY, 'broken');
    expect(readJournal()).toEqual([]);
  });

  it('adds a trimmed entry above the stored ones', () => {
    localStorage.setItem(JOURNAL_KEY, JSON.stringify([entry(1)]));
    expect(addJournalEntry({ kind: 'jSensation', what: '  a knot  ', part: ' Critic ' }, NOW)).toBe(true);
    const [first, second] = readJournal();
    expect(first).toEqual({ id: NOW, at: NOW, kind: 'jSensation', what: 'a knot', where: '', part: 'Critic', note: '' });
    expect(second.id).toBe(1);
  });

  it('says when the browser refused the write, and leaves the stored journal as it was', () => {
    localStorage.setItem(JOURNAL_KEY, JSON.stringify([entry(1)]));
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
    expect(addJournalEntry({ kind: 'jThought', what: 'x' })).toBe(false);
    expect(readJournal()).toHaveLength(1);
  });
});

describe('journal insights', () => {
  it('counts a part under one name whatever its case or spacing, most named first', () => {
    const data = journalInsights([entry(0, 'Critic'), entry(1, 'Little One'), entry(2, ' critic'), entry(3)], 'all', NOW);
    expect(data).toMatchObject({ total: 4, by: 'part', unnamed: 1 });
    expect(data.bars.map((bar) => [bar.label, bar.count])).toEqual([['Critic', 2], ['Little One', 1]]);
  });

  it('counts kinds of entry when no part is named', () => {
    const data = journalInsights([entry(0, '', 'jThought'), entry(0, '', 'jTrigger'), entry(1, '', 'jThought')], 'all', NOW);
    expect(data.by).toBe('kind');
    expect(data.bars.map((bar) => [bar.key, bar.count])).toEqual([['jThought', 2], ['jTrigger', 1]]);
  });

  it('limits a week to 7 days and a month to 30, and ignores dates that are broken or in the future', () => {
    const entries = [entry(6.9), entry(7), entry(29.9), entry(30), entry(400), entry(-1), { ...entry(0), at: NaN }];
    expect(journalInsights(entries, 'week', NOW).total).toBe(1);
    expect(journalInsights(entries, 'month', NOW).total).toBe(3);
    expect(journalInsights(entries, 'all', NOW).total).toBe(5);
  });

  it('shows at most the leading few bars', () => {
    expect(journalInsights(Array.from({ length: 9 }, (_, i) => entry(i, `Part ${i}`)), 'all', NOW).bars).toHaveLength(BAR_LIMIT);
    expect(journalInsights([], 'all', NOW)).toEqual({ total: 0, by: 'kind', bars: [], unnamed: 0 });
  });
});

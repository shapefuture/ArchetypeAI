import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PORTABLE_KEYS } from '../core/backup';
import { finds, found, FINDS_KEY, onFinds } from './finds';

beforeEach(() => localStorage.clear());

describe('finds', () => {
  it('keeps a find once and tells the page only the first time', () => {
    const heard = vi.fn();
    const stop = onFinds(heard);
    expect(found('hug:critic')).toBe(true);
    expect(found('hug:critic')).toBe(false);
    expect(found('hug:planner')).toBe(true);
    stop();
    found('sun');
    expect(heard).toHaveBeenCalledTimes(2);
    expect(finds().map((find) => [find.moment, find.who])).toEqual([['hug', 'critic'], ['hug', 'planner'], ['sun', null]]);
  });
  it('ignores stored data that is not a find, and stays empty once it is erased', () => {
    localStorage.setItem(FINDS_KEY, JSON.stringify(['hug:critic', 'hug:nobody', 'constructor', 7, null]));
    expect(finds().map((find) => find.id)).toEqual(['hug:critic']);
    localStorage.clear();
    expect(finds()).toEqual([]);
    localStorage.setItem(FINDS_KEY, '{"a":1}');
    expect(finds()).toEqual([]);
  });
  it('travels with a backup', () => { expect(PORTABLE_KEYS.has(FINDS_KEY)).toBe(true); });
});

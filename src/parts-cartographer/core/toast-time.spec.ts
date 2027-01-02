import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { afterSeen, readingTime } from './toast-time';

describe('how long a message stays', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('gives a longer message more time, within limits', () => {
    expect(readingTime('✓ Saved')).toBe(2600);
    expect(readingTime('x'.repeat(50))).toBe(4350);
    expect(readingTime('x'.repeat(500))).toBe(7000);
  });

  it('ends after its time on a page that runs normally', () => {
    const done = vi.fn();
    afterSeen(2600, done);
    vi.advanceTimersByTime(2500); expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200); expect(done).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(5000); expect(done).toHaveBeenCalledTimes(1);
  });

  it('is not used up while the page is held up', () => {
    const done = vi.fn();
    afterSeen(2600, done);
    vi.advanceTimersByTime(400);
    vi.setSystemTime(Date.now() + 10_000); // the page stood still for ten seconds
    vi.advanceTimersByTime(200);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1600); expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(600); expect(done).toHaveBeenCalledTimes(1);
  });

  it('can be cancelled by the next message', () => {
    const done = vi.fn();
    afterSeen(2600, done)();
    vi.advanceTimersByTime(9000);
    expect(done).not.toHaveBeenCalled();
  });
});

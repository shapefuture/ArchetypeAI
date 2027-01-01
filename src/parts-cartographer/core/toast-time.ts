/**
 * How long a short message stays. Only time in which the page was running counts: while a slow phone is held up, for
 * example by the 3D map opening, nobody can read, so a stall must not use the message up.
 */
const TICK = 200;

/** Long enough to read: at least 2.6 s, more for a longer message, never more than 7 s. */
export const readingTime = (message: string): number => Math.min(7000, Math.max(2600, 1600 + message.length * 55));

/** Calls `done` once `length` ms have passed in which the page was running. Returns a way to cancel it. */
export function afterSeen(length: number, done: () => void): () => void {
  let seen = 0;
  let last = Date.now();
  const timer = setInterval(() => {
    const now = Date.now();
    seen += Math.min(now - last, TICK * 1.5);
    last = now;
    if (seen >= length) { clearInterval(timer); done(); }
  }, TICK);
  return () => clearInterval(timer);
}

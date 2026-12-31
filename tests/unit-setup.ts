import { vi } from 'vitest';

/* Unit tests show characters as their loading silhouette. jsdom has no WebGL, so the real engine only fails there, and it
   logs that from a timer that can outlive the test: when the worker was closing at that moment, vitest failed the whole run
   ("Closing rpc while onUserConsoleLog was pending"). A picture that never arrives also causes no state change after a test.
   The browser tests draw the real characters. A spec that needs other behaviour can mock this module itself. */
vi.mock('../src/parts-cartographer/services/felt-engine', () => ({
  feltThumbnail: () => new Promise<string>(() => {}),
  feltGroup: () => new Promise(() => {}),
  sewFelt: () => new Promise(() => {}),
  disposeFeltEngine: () => {},
}));

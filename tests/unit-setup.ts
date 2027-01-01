import { vi } from 'vitest';

/* Unit tests show characters as their loading silhouette. jsdom has no WebGL, so the real studio only fails there, and it
   logs that from a timer that can outlive the test: when the worker was closing at that moment, vitest failed the whole run
   ("Closing rpc while onUserConsoleLog was pending"). A picture that never arrives also causes no state change after a test.
   The browser tests draw the real characters. A spec that needs other behaviour can mock this module itself. */
vi.mock('../src/parts-cartographer/cosmos/studio', async (original) => ({
  ...(await original<typeof import('../src/parts-cartographer/cosmos/studio')>()),
  pictureOf: () => new Promise<string>(() => {}),
  paint: () => {},
  isWeak: () => false,
}));

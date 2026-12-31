import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['tests/unit-setup.ts'],
    include: ['src/**/*.spec.ts', '*.spec.ts'],
    exclude: ['node_modules', 'tmp'],
  },
});

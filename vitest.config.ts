import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'shared', root: 'shared', include: ['src/**/*.test.ts'], restoreMocks: true } },
      { test: { name: 'server', root: 'server', include: ['src/**/*.test.ts'], restoreMocks: true } },
      'client/vitest.config.ts',
    ],
  },
});

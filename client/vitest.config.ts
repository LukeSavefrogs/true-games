import { fileURLToPath } from 'node:url';
import { lingui } from '@lingui/vite-plugin';
import Icons from 'unplugin-icons/vite';
import { defineProject } from 'vitest/config';

export default defineProject({
  plugins: [
    // Lingui macros and .po catalogs in the client tests.
    lingui({ macroTransform: true, configPath: fileURLToPath(new URL('./lingui.config.ts', import.meta.url)) }),
    // Noto Emoji imported by the games (e.g. Snake's fruits).
    Icons({ compiler: 'jsx', jsx: 'react' }),
  ],
  // Defined by vite.config.ts in the app.
  define: { __APP_VERSION__: JSON.stringify('test') },
  test: {
    name: 'client',
    include: ['src/**/*.test.ts', 'vite/**/*.test.ts'],
    restoreMocks: true,
  },
});

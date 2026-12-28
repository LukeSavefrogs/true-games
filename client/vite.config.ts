import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lingui } from '@lingui/vite-plugin';
import react from '@vitejs/plugin-react';
import Icons from 'unplugin-icons/vite';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { gameDates } from './vite/gameDates';

// App version shown in the avatar menu and on "What's new", bumped at each release.
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  version: string;
};

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    react(),
    // "Newest": when each game was added, from git.
    gameDates(fileURLToPath(new URL('./src/games', import.meta.url))),
    // Compiles the .po catalogs and the Lingui macros (see lingui.config.ts).
    lingui({ macroTransform: true }),
    // Avatar drawings (Noto Emoji): only the imported ones end up in the build.
    Icons({ compiler: 'jsx', jsx: 'react' }),
    VitePWA({
      // The new version waits until the app can reload safely (src/pwa.ts).
      registerType: 'prompt',
      injectRegister: false,
      pwaAssets: { image: 'public/logo.png', overrideManifestIcons: true },
      manifest: {
        name: 'TRUESAVE',
        short_name: 'TRUESAVE',
        description: 'Giochi da fare insieme, online o sullo stesso dispositivo.',
        lang: 'it',
        theme_color: '#1c1929',
        background_color: '#1c1929',
        display: 'standalone',
        start_url: '/',
      },
      workbox: {
        // Card pictures, fonts and sounds too, so the games work offline.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webp,woff2,mp3}'],
        // The background music is big and off by default: downloaded only when turned on.
        // The sounds of the Board Rent themes too: downloaded with the first game that uses them, then kept.
        globIgnores: ['**/music-*.mp3', '**/{sweets,arcade,forest,japan,italy}-*.mp3'],
        runtimeCaching: [
          {
            urlPattern: /\/assets\/(sweets|arcade|forest|japan|italy)-[^/]*\.mp3$/,
            handler: 'CacheFirst',
            options: { cacheName: 'theme-sounds', expiration: { maxEntries: 60 } },
          },
        ],
        // Server routes and licenses: a link or a typed address must reach the server, not the app.
        navigateFallbackDenylist: [/^\/socket\.io/, /^\/health/, /^\/api(\/|$)/, /^\/licenses/],
        // Push notifications: shown and opened by public/push-sw.js.
        importScripts: ['push-sw.js'],
      },
    }),
  ],
  build: {
    // The licenses of the packages in the build, as most of them ask to keep their text.
    license: { fileName: 'licenses.txt' },
    rollupOptions: {
      output: {
        // Stockfish looks for its .wasm next to its .js, with the same name: no hash (the version is in the name).
        assetFileNames: (asset) =>
          asset.names.some((n) => n.startsWith('stockfish-'))
            ? 'assets/[name][extname]'
            : 'assets/[name]-[hash][extname]',
      },
    },
  },
  server: {
    host: true,
    port: 5173,
    // On Windows, Docker bind mounts don't report file changes.
    watch: { usePolling: process.env.VITE_POLLING === 'true' },
    proxy: {
      '/socket.io': { target: process.env.SERVER_URL ?? 'http://localhost:3001', ws: true },
      '/api': { target: process.env.SERVER_URL ?? 'http://localhost:3001' },
    },
  },
});

// Vite of hub-next. A contract with Django (`packages/live/live/spa.py`, `LIVE["spa"]` in
// `config/settings/modules.py`): with DEBUG the shell loads `http://localhost:5173/static/spa/@vite/client`
// (`VITE_DEV_PORT` moves it)
// and `…/static/spa/frontend/main.ts` (Vite applies `base` in dev too); in production Django reads
// `frontend/dist/.vite/manifest.json` and links `/static/spa/assets/…` (WhiteNoise). A second entry,
// `frontend/website.ts`, is the public website of a hub (`base/templatetags/hub_assets.py`).
// `manage.py runserver` starts this dev server (`LIVE["vite"]`); `--novite` skips it.
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { erploraVite } from '@erplora/ui/vite';
import { defaultAllowedOrigins } from 'vite';
import { defineConfig } from 'vitest/config';

import { loadScale } from './vitest.load';

const DEV_HOST = 'localhost';
// 5173 unless a second checkout runs beside another one (the e2e of a branch): Django reads the same
// VITE_DEV_PORT (`config/settings/core.py`).
const DEV_PORT = Number(process.env.VITE_DEV_PORT ?? 5173);
if (!Number.isInteger(DEV_PORT) || DEV_PORT <= 0 || DEV_PORT >= 65536) {
  throw new Error(`VITE_DEV_PORT must be a TCP port, not ${process.env.VITE_DEV_PORT}.`);
}

// How many times slower than idle the machine runs when the run starts: Vitest's budgets stretch by it (hub#765).
const LOAD_SCALE = loadScale();

export default defineConfig({
  // From the string: under happy-dom (tests) the global `URL` is not Node's.
  root: dirname(fileURLToPath(import.meta.url)),
  base: '/static/spa/',
  plugins: erploraVite(),
  build: {
    outDir: 'frontend/dist',
    emptyOutDir: true,
    manifest: '.vite/manifest.json',
    target: 'es2022',
    // `main` = the SPA (`LIVE["spa"]["entry"]`); `website` = a hub's public website (`{% hub_assets %}`, apps/website);
    // `chat` = the chat page's light bundle (`public_entries` of apps/chat, base/public_page.py).
    rollupOptions: { input: { main: 'frontend/main.ts', website: 'frontend/website.ts', chat: 'frontend/chat-page.ts' } },
  },
  server: {
    host: DEV_HOST,
    port: DEV_PORT,
    // Django hard-codes the port: another free one would serve a page that never loads.
    strictPort: true,
    // The page comes from `<hub>.localhost:8000`: asset URLs must point back at this server.
    origin: `http://${DEV_HOST}:${DEV_PORT}`,
    // What Vite allows, and a business's own domain in the e2e (`.test`, reserved: base.middleware, HUBS-F17). A module
    // script is fetched with CORS, and in production this bundle is the page's own origin's.
    cors: { origin: [defaultAllowedOrigins, /^http:\/\/[^/:]+\.test(?::\d+)?$/] },
    hmr: { host: DEV_HOST, port: DEV_PORT },
  },
  test: {
    environment: 'happy-dom',
    include: ['frontend/**/*.test.ts', 'base/frontend/**/*.test.ts', 'apps/*/frontend/**/*.test.ts', 'vite.config.test.ts', 'vitest.setup.test.ts', 'vitest.load.test.ts', 'vitest.offload.test.ts', 'eslint.config.test.ts', 'tsconfig.test.ts', 'tests/e2e/*.test.ts'],
    // Vitest's default `exclude` drops every `vite.config.*` and `eslint.config.*`.
    exclude: ['**/node_modules/**', '**/dist/**'],
    // No real timer outlives a test (hub#197, hub#199).
    setupFiles: ['./vitest.setup.ts'],
    // Vitest's own budgets (5 s a test, 10 s a hook, 1 s an `expect.poll`) on an idle machine, stretched on a loaded
    // one, where a test that touches the disk runs many times slower with nothing broken (hub#765); the setup
    // stretches `vi.waitFor`'s by the same scale. A budget a test names itself is its own.
    testTimeout: Math.round(5_000 * LOAD_SCALE),
    hookTimeout: Math.round(10_000 * LOAD_SCALE),
    expect: { poll: { timeout: Math.round(1_000 * LOAD_SCALE) } },
    provide: { loadScale: LOAD_SCALE },
  },
});

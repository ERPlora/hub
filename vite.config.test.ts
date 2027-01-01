// @vitest-environment node
// The Vite config is a contract with Django (`packages/live/live/spa.py` and `LIVE["spa"]` in
// `config/settings/modules.py`): the dev server URLs and the manifest Django reads come from here. In Node, where the config
// runs: under happy-dom a stand-in for `node:os` never reaches the config's own import of it.
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type Plugin, type PluginOption, type Rollup } from 'vite';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { business } from './base/frontend/__tests__/business';
import { todayIn } from './base/frontend/lib/zone';
import config from './vite.config';

const HUB_DIR = dirname(fileURLToPath(import.meta.url));

function pluginNames(options: PluginOption[] | undefined): string[] {
  return (options ?? []).flat(Infinity as 1).flatMap((p) => (p && 'name' in p ? [p.name] : []));
}

/** The plugin of the config named `name`. */
function plugin(name: string): Plugin {
  const found = (config.plugins ?? []).flat(Infinity as 1).find((p) => p && 'name' in p && p.name === name);
  if (!found) throw new Error(`no plugin ${name}`);
  return found as Plugin;
}

describe('vite.config', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('serves from the hub-next directory under /static/spa/ (dev and build alike)', () => {
    expect(config.root).toBe(HUB_DIR);
    expect(config.base).toBe('/static/spa/');
  });

  it('lets a page on a business\'s own domain of the e2e (*.test) load the dev bundle, and no other site', () => {
    const origins = (config.server?.cors as { origin: RegExp[] }).origin;
    const allowed = (origin: string): boolean => origins.some((rule) => rule.test(origin));
    expect(allowed('http://www.minegocio.test:21950')).toBe(true);
    expect(allowed('http://a.localhost:8000')).toBe(true);
    expect(allowed('http://127.0.0.1:8000')).toBe(true);
    expect(allowed('https://www.minegocio.es')).toBe(false);
    expect(allowed('http://www.minegocio.test.example.com')).toBe(false);
  });

  it('uses the shared ERPlora plugins (Vue, baked icons, Tailwind, defines)', () => {
    expect(pluginNames(config.plugins)).toEqual(expect.arrayContaining(['vite:vue', 'unplugin-icons', 'erplora:defines']));
  });

  it('builds frontend/main.ts, frontend/website.ts and frontend/chat-page.ts into frontend/dist with the manifest Django reads', () => {
    const build = config.build ?? {};
    expect(build.outDir).toBe('frontend/dist');
    expect(build.emptyOutDir).toBe(true);
    // settings.LIVE["spa"]["manifest"] = SPA_DIST / ".vite" / "manifest.json"
    expect(build.manifest).toBe('.vite/manifest.json');
    expect(build.target).toBe('es2022');
    // The manifest keys are these paths: settings.LIVE["spa"]["entry"] = "frontend/main.ts" (the SPA), and
    // {% hub_assets "frontend/website.ts" %} (base/templatetags/hub_assets.py) for a hub's public website, and the chat
    // page's light bundle (`public_entries` of apps/chat, base/public_page.py).
    expect(build.rollupOptions?.input).toEqual({
      main: 'frontend/main.ts',
      website: 'frontend/website.ts',
      chat: 'frontend/chat-page.ts',
    });
  });

  it('keeps vue-router in a chunk of its own, after the shared plugins group it: the chat page shares vendor-vue without it', () => {
    const apart = plugin('hub:router-apart');
    const shared = (id: string) => (/node_modules\/(vue|vue-router)\//.test(id) ? 'vendor-vue' : undefined);
    const grouped = (apart.config as (c: object) => { build: { rollupOptions: { output: { manualChunks: typeof shared } } } })({
      build: { rollupOptions: { output: { manualChunks: shared } } },
    }).build.rollupOptions.output.manualChunks;
    expect(grouped('/hub/node_modules/.pnpm/vue-router@4.6.0/node_modules/vue-router/dist/vue-router.mjs')).toBe('vendor-router');
    expect(grouped('/hub/node_modules/vue/dist/vue.runtime.esm-bundler.js')).toBe('vendor-vue');
    expect(grouped('/hub/apps/chat/frontend/public/mount.ts')).toBeUndefined();
    const names = pluginNames(config.plugins);
    expect(names.indexOf('hub:router-apart')).toBeGreaterThan(names.indexOf('erplora:defines'));
  });

  it('fails the build when the chat page’s bundle brings Ionic, the shell or components entries, vue-router or the SPA', () => {
    const light = plugin('hub:chat-page-light');
    const chunk = (fileName: string, modules: string[], extra: object = {}) =>
      ({ type: 'chunk', fileName, imports: [], modules: Object.fromEntries(modules.map((id) => [id, {}])), ...extra }) as unknown as Rollup.OutputChunk;
    const bundle = (shared: string[]) => ({
      'chat.js': chunk('chat.js', ['/hub/frontend/chat-page.ts'], { isEntry: true, facadeModuleId: '/hub/frontend/chat-page.ts', imports: ['vendor.js'] }),
      'vendor.js': chunk('vendor.js', shared),
      'main.js': chunk('main.js', ['/hub/frontend/main.ts', '/hub/node_modules/@ionic/vue/dist/index.js'], { isEntry: true }),
    });
    const built = (shared: string[]) => {
      const error = vi.fn();
      (light.generateBundle as (this: object, o: object, b: object) => void).call({ error }, {}, bundle(shared));
      return error;
    };
    expect(built(['/hub/node_modules/vue/dist/vue.runtime.esm-bundler.js'])).not.toHaveBeenCalled();
    for (const brought of [
      '/hub/node_modules/.pnpm/@ionic+vue@8/node_modules/@ionic/vue/dist/index.js',
      '/hub/node_modules/.pnpm/vue-router@4/node_modules/vue-router/dist/vue-router.mjs',
      '/hub/packages/ui/src/shell/index.ts',
      '/hub/packages/ui/src/components/index.ts',
      '/hub/frontend/main.ts',
    ]) {
      expect(built([brought]), brought).toHaveBeenCalledWith(expect.stringContaining(brought));
    }
  });

  it('runs the dev server on localhost:5173 only, with absolute asset URLs and HMR there', async () => {
    // live/spa.py points DEBUG pages at http://localhost:5173/static/spa/{@vite/client,frontend/main.ts}.
    // Without VITE_DEV_PORT, whatever the shell exports (the e2e recipe of parallel stacks exports it).
    vi.stubEnv('VITE_DEV_PORT', undefined);
    vi.resetModules();
    const { default: unmoved } = await import('./vite.config');
    expect(unmoved.server).toMatchObject({
      host: 'localhost',
      port: 5173,
      strictPort: true,
      origin: 'http://localhost:5173',
      hmr: { host: 'localhost', port: 5173 },
    });
  });

  describe('VITE_DEV_PORT (a second checkout beside another runserver, as the e2e of a branch)', () => {
    it('moves the dev server, its asset URLs and HMR to that port, the one Django reads too', async () => {
      vi.stubEnv('VITE_DEV_PORT', '5183');
      vi.resetModules();
      const { default: moved } = await import('./vite.config');
      expect(moved.server).toMatchObject({
        host: 'localhost',
        port: 5183,
        strictPort: true,
        origin: 'http://localhost:5183',
        hmr: { host: 'localhost', port: 5183 },
      });
    });

    it('refuses a value that is no TCP port', async () => {
      vi.stubEnv('VITE_DEV_PORT', '70000');
      vi.resetModules();
      await expect(import('./vite.config')).rejects.toThrow(/VITE_DEV_PORT/);
    });
  });

  it('keeps every Python environment (.venv) out of the dev server watcher, a nested one too, and still watches the frontends', async () => {
    // The Python packages are some 24 000 files: with a dozen test stacks on one machine, their Vites used up the
    // system's file watchers (ENOSPC) and the next one died at start.
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'hub-vite-watch-')));
    for (const file of ['frontend/main.ts', '.venv/lib/site.py', 'packages/live/.venv/lib/site.py', 'packages/live/src/index.ts']) {
      mkdirSync(join(root, dirname(file)), { recursive: true });
      writeFileSync(join(root, file), '');
    }
    const server = await createServer({
      configFile: false,
      root,
      logLevel: 'silent',
      server: { watch: config.server?.watch, hmr: false, ws: false },
      optimizeDeps: { noDiscovery: true },
    });
    try {
      await vi.waitFor(() => expect(server.watcher.getWatched()[join(root, 'packages/live/src')]).toContain('index.ts'));
      const watched = server.watcher.getWatched();
      expect(watched[root]).toContain('frontend');
      expect(watched[root]).not.toContain('.venv');
      expect(watched[join(root, 'packages/live')]).not.toContain('.venv');
      expect(Object.keys(watched).filter((dir) => dir.split(sep).includes('.venv'))).toEqual([]);
    } finally {
      await server.close();
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('tests the shell entry and every app frontend in happy-dom', () => {
    expect(config.test?.environment).toBe('happy-dom');
    expect(config.test?.include).toEqual(
      expect.arrayContaining(['frontend/**/*.test.ts', 'base/frontend/**/*.test.ts', 'apps/*/frontend/**/*.test.ts', 'vite.config.test.ts']),
    );
    // Vitest's default `exclude` drops every `vite.config.*`, this test included.
    expect(config.test?.exclude).toEqual(['**/node_modules/**', '**/dist/**']);
  });

  it('runs every test on the clock of the test businesses, wherever the run is', () => {
    // 23:30 UTC is already the next day in Madrid: a machine in UTC would count «today» from the day before.
    const lateEveningUtc = new Date('2026-12-25T23:30:00Z');
    expect(todayIn(undefined, lateEveningUtc)).toBe(todayIn(business().timezone, lateEveningUtc));
    expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(business().timezone);
  });

  it('runs the hub setup before every test file: no real timer outlives a test', () => {
    // As packages/ui's; proven by its own test (vitest.setup.test.ts), which the suite collects.
    expect(config.test?.setupFiles).toEqual(['./vitest.setup.ts']);
    expect(config.test?.include).toEqual(expect.arrayContaining(['vitest.setup.test.ts']));
  });

  it('collects the test of the clock a run can be moved to (TEST_CLOCK)', () => {
    expect(config.test?.include).toEqual(expect.arrayContaining(['vitest.clock.test.ts']));
  });

  // hub#765: on a loaded machine a test that reads files or imports a module cold runs many times slower, and fell
  // red at the fixed 5 s with nothing broken. A test that really hangs still fails: vitest.setup.test.ts proves it.
  describe('the time budgets, read from the machine when the run starts (hub#765)', () => {
    async function configOn(load: number[], cores: number) {
      vi.doMock('node:os', async (importOriginal) => ({
        ...(await importOriginal<typeof import('node:os')>()),
        loadavg: () => load,
        availableParallelism: () => cores,
      }));
      vi.resetModules();
      try {
        return (await import('./vite.config')).default;
      } finally {
        vi.doUnmock('node:os');
      }
    }

    it('are Vitest\'s own (5 s a test, 10 s a hook, 1 s an expect.poll) stretched by the run\'s own workers on an idle machine', async () => {
      // 2 cores, 1 worker and no other load: 2 × 1 / 2.
      const idle = await configOn([0, 0, 0], 2);
      expect(idle.test).toMatchObject({ testTimeout: 5_000, hookTimeout: 10_000, expect: { poll: { timeout: 1_000 } } });
      expect(idle.test?.provide).toEqual({ loadScale: 1 });
    });

    it('stretch with the load: at 31 over 10 cores, with its 9 workers, eight times as long, and the setup is told the same', async () => {
      const loaded = await configOn([31, 20, 5], 10);
      expect(loaded.test).toMatchObject({ testTimeout: 40_000, hookTimeout: 80_000, expect: { poll: { timeout: 8_000 } } });
      expect(loaded.test?.provide).toEqual({ loadScale: 8 });
    });

    it('collects the test of its own scale', () => {
      expect(config.test?.include).toEqual(expect.arrayContaining(['vitest.load.test.ts']));
    });
  });
});

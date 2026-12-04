// The email inbox's `routes.ts`: its two sections → their pages, behind a session, and nothing else (main.ts reads the
// default export; menu, permissions and active apps come from the server).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RouteComponent, RouteRecordRaw } from 'vue-router';
import { describe, expect, it, vi } from 'vitest';

import routes from './routes';

// The pages, stubbed: a real page brings its whole graph (Ionic, @erplora/ui), seconds of loading this file does not
// need; it checks which page each route loads and that it loads it on demand.
vi.mock('./pages/InboxPage.vue', () => ({ default: { name: 'InboxPage' } }));
vi.mock('./pages/SettingsPage.vue', () => ({ default: { name: 'SettingsPage' } }));

const HERE = dirname(fileURLToPath(import.meta.url));

async function load(r: RouteRecordRaw): Promise<RouteComponent> {
  const loader = r.component as () => Promise<{ default: RouteComponent }>;
  return (await loader()).default;
}

describe('email_inbox routes.ts', () => {
  it('maps Inbox and Settings, both behind a session', () => {
    expect(routes.map((r) => [r.path, r.meta?.auth])).toEqual([
      ['/email_inbox/inbox', true],
      ['/email_inbox/settings', true],
    ]);
  });

  it('loads each page on demand (one chunk per page), not at boot', async () => {
    for (const r of routes) expect(typeof r.component).toBe('function');
    expect(await load(routes[0])).toEqual({ name: 'InboxPage' });
    expect(await load(routes[1])).toEqual({ name: 'SettingsPage' });
  });

  it('imports types only: Vite hoists the eager glob of main.ts above the shell boot hooks', () => {
    const source = readFileSync(join(HERE, 'routes.ts'), 'utf8');
    expect([...source.matchAll(/^import\s+(?!type\b).*$/gm)]).toEqual([]);
  });

  it('matches the navigation of apps.py, entry for entry', () => {
    const appsPy = readFileSync(join(HERE, '..', 'apps.py'), 'utf8');
    const navigation = appsPy.match(/^ {4}navigation = \[[\s\S]*?^ {4}\]$/m)?.[0] ?? '';
    expect(navigation).not.toBe('');
    const paths = [...navigation.matchAll(/"(\/email_inbox\/[a-z]+)"/g)].map((m) => m[1]);
    expect(paths).toEqual(routes.map((r) => r.path));
  });
});

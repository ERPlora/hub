// The chat app's `routes.ts`: routes → pages and nothing else (main.ts reads the default export). The team's conversations
// and the settings, behind a session; the chat page base's public door serves without one (`/p/<slug>/chat`); the
// chat's piece that runs on every screen and its piece of the topbar, which are no screens.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RouteComponent, RouteRecordRaw } from 'vue-router';
import { describe, expect, it, vi } from 'vitest';

import routes from './routes';

// Stubbed: this file checks which page each route loads and that it loads it on demand; each page has its own tests.
vi.mock('./pages/ConversationsPage.vue', () => ({ default: { name: 'ConversationsPage' } }));
vi.mock('./pages/SettingsPage.vue', () => ({ default: { name: 'SettingsPage' } }));
vi.mock('./components/ChatEntry.vue', () => ({ default: { name: 'ChatEntry' } }));
vi.mock('./components/ChatBarButton.vue', () => ({ default: { name: 'ChatBarButton' } }));
vi.mock('./pages/PublicChatPage.vue', () => ({ default: { name: 'PublicChatPage' } }));

const HERE = dirname(fileURLToPath(import.meta.url));
const SOURCE = readFileSync(join(HERE, 'routes.ts'), 'utf8');
const APPS_PY = readFileSync(join(HERE, '..', 'apps.py'), 'utf8');

function route(path: string): RouteRecordRaw {
  const found = routes.find((r) => r.path === path);
  if (!found) throw new Error(`no route ${path}`);
  return found;
}

async function load(r: RouteRecordRaw): Promise<RouteComponent> {
  const loader = r.component as () => Promise<{ default: RouteComponent }>;
  return (await loader()).default;
}

describe('chat routes.ts', () => {
  it('maps the conversations and the settings behind a session and the public page without one', () => {
    expect(routes.map((r) => [r.path, r.meta?.auth])).toEqual([
      ['/chat/conversations', true],
      ['/chat/settings', true],
      ['/p/:slug/chat', false],
      ['/chat/entry', true],
      ['/chat/bar', true],
    ]);
  });

  it('runs its entry on every screen of a signed-in person, as no screen of its own', () => {
    expect(routes.filter((r) => r.meta?.background).map((r) => r.path)).toEqual(['/chat/entry']);
  });

  it('puts its button in the topbar of a signed-in person, as no screen of its own', () => {
    expect(routes.filter((r) => r.meta?.topbar).map((r) => r.path)).toEqual(['/chat/bar']);
    expect(route('/chat/bar').meta?.background).toBeUndefined();
  });

  it('the bell and the device’s notices lead to the conversations (apps.py `bell` and `notices`)', () => {
    const leads = [...APPS_PY.matchAll(/route="([^"?]+)[^"]*"/g)].map((m) => m[1]);
    expect(leads).toEqual(['/chat/conversations', '/chat/conversations']);
    expect(route('/chat/conversations').meta?.background).toBeUndefined();
  });

  it('paints the public page without the shell’s menus: a customer is no member of the team', () => {
    expect(route('/p/:slug/chat').meta?.chrome).toBe(false);
  });

  it('serves the public page on the path base names for it (apps.py `public_pages`)', () => {
    const [, page] = /public_pages = \{"([^"]+)"/.exec(APPS_PY) ?? [];
    expect(route('/p/:slug/chat').path).toBe(`/p/:slug/${page}`);
  });

  it('every menu entry of apps.py has its page', () => {
    const [, entries] = /navigation = \[([\s\S]*?)\n {4}\]/.exec(APPS_PY) ?? [];
    const menu = [...(entries ?? '').matchAll(/"(\/chat\/[^"]+)"/g)].map((m) => m[1]);
    expect([...new Set(menu)]).toEqual(['/chat/conversations', '/chat/settings']);
    for (const path of menu) expect(routes.some((r) => r.path === path), path).toBe(true);
  });

  it('loads each page on demand (one chunk per page), not at boot', async () => {
    for (const r of routes) expect(typeof r.component).toBe('function');
    expect(await load(route('/chat/conversations'))).toEqual({ name: 'ConversationsPage' });
    expect(await load(route('/chat/settings'))).toEqual({ name: 'SettingsPage' });
    expect(await load(route('/p/:slug/chat'))).toEqual({ name: 'PublicChatPage' });
    expect(await load(route('/chat/entry'))).toEqual({ name: 'ChatEntry' });
    expect(await load(route('/chat/bar'))).toEqual({ name: 'ChatBarButton' });
  });

  it('imports types only at the top, so main.ts can glob it before the shell boots', () => {
    const imports = [...SOURCE.matchAll(/^import .*$/gm)].map((m) => m[0]);
    expect(imports.every((line) => line.startsWith('import type'))).toBe(true);
  });
});

// Every screen a route opens in the shell's frame paints the shell's bar (`AppPage`), which carries Back on every screen
// but Home: a new screen cannot be born without its way back. A screen with its own frame (`meta.chrome: false`) and a
// piece that is no screen (`meta.background`, `meta.topbar`) are left out.
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';

import { describe, expect, it } from 'vitest';

import { framedPages, hubScreenRoutes } from './__tests__/framed-screens';
import { HUB } from './__tests__/frontend-sources';

describe('framedPages', () => {
  it("lists the pages a route opens in the shell's frame, not those with their own nor a background or topbar piece", () => {
    const routes = `export default [
      { path: '/demo/items', component: () => import('./pages/ItemListPage.vue'), meta: { auth: true } },
      { path: '/login', component: () => import('./pages/LoginPage.vue'), meta: { auth: false, chrome: false } },
      { path: '/x/host', component: () => import('./components/Host.vue'), meta: { auth: true, background: true } },
      { path: '/x/bar', component: () => import('./components/BarButton.vue'), meta: { auth: true, topbar: true } },
      { path: '/demo', redirect: '/demo/items' },
    ];`;
    expect(framedPages(routes)).toEqual(['./pages/ItemListPage.vue']);
  });
});

describe("every screen paints the shell's bar, and with it Back", () => {
  const pages = hubScreenRoutes()
    .filter((route) => route.framed)
    .map((route) => route.page);

  it('reads the routes of base and of every app', () => {
    expect(pages.length).toBeGreaterThan(80);
  });

  it('each one is an AppPage', () => {
    const missing = pages.filter((page) => !/<AppPage\b/.test(readFileSync(page, 'utf8')));
    expect(missing.map((page) => relative(HUB, page))).toEqual([]);
  });
});

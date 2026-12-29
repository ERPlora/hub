import type { Page } from '@playwright/test';

/** Waits until the Hub's Vue app is mounted on `#app`: `page.goto` resolves on `load`, and the shell mounts later, once
 *  its router is ready. */
export async function hubMounted(page: Page): Promise<void> {
  await page.waitForFunction(() => !!(document.querySelector('#app') as { __vue_app__?: unknown } | null)?.__vue_app__);
}

/** Opens `path` from inside the Hub, as one of its links does: the SPA's router, no page load (Ionic keeps the screen
 *  it leaves mounted under the one it opens, and brings that same screen back). */
export async function openInside(page: Page, path: string): Promise<void> {
  type Mounted = { __vue_app__: { config: { globalProperties: { $router: { push: (to: string) => Promise<unknown> } } } } };
  await hubMounted(page);
  await page.evaluate(
    (to) => (document.querySelector('#app') as unknown as Mounted).__vue_app__.config.globalProperties.$router.push(to),
    path,
  );
}

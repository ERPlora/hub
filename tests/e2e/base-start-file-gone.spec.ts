// flow: BASE-F05 (base/WORKBOOK.md, «Abrir una app desde «Mis apps»», «Si falla»)
// While a new version rolls out, the old and the new server answer side by side: a screen the tab never opened is gone,
// so the shell opens it in a fresh document (base-stale-chunk.spec.ts), and that document's own files may then be asked
// of the server that does not have them. The page stayed blank, with no word, until the app was closed. Here the
// server stops serving the page's entry to the fresh document: once, and the page loads again by itself and paints;
// for good, and after its one try the page says so with «Retry», which paints it once the file is back. Before each
// reload the page asks again, past the browser's cache, for the files of its own that did not arrive.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { ENTRY, fileOf, gone, markedHome, sameDocument } from './gone-files';
import { signedInSpanish } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { A } from './stack';

const STOPPED_LOADING = 'ERPlora could not load. It may be updating, or the connection may have dropped: try again in a moment.';

/** «Add apps» on Home with Apps' file gone, as after a deploy: the shell opens Apps in a fresh document. */
async function addAppsAfterADeploy(page: Page): Promise<void> {
  await gone(page, fileOf('AppsPage'));
  await shown(page).getByTestId('home-my-apps-add').click();
  await expect(page).toHaveURL(`${A}/apps#all`);
}

/** Opens Apps by its address and waits for it to paint; the count of documents the browser asked for on the way. */
async function appsPainted(page: Page): Promise<() => number> {
  let documents = 0;
  page.on('request', (request) => {
    if (request.isNavigationRequest() && new URL(request.url()).pathname === '/apps') documents += 1;
  });
  await page.goto(`${A}/apps`, { waitUntil: 'commit' });
  await expect(shown(page).getByTestId('apps-counter')).toBeVisible();
  return () => documents;
}

const notice = (page: Page) => page.getByRole('alert').filter({ hasText: STOPPED_LOADING });

for (const size of FLEET_SIZES) {
  test(`BASE-F05: during a deploy, a fresh page whose entry is gone loads again by itself and paints, at ${size.width}x${size.height}`, async ({
    browser,
  }) => {
    const { context, page } = await markedHome(browser, size);
    try {
      const entry = await gone(page, ENTRY);
      await addAppsAfterADeploy(page);
      await expect(shown(page).getByTestId('apps-counter')).toBeVisible();
      expect(entry.refused()).toBe(1);
      expect(await sameDocument(page)).toBe(false);
      await capture(page, `start-file-gone-1-apps-reloaded-${size.width}x${size.height}`);
    } finally {
      await context.close();
    }
  });
}

for (const size of FLEET_SIZES) {
  test(`BASE-F05: a page whose entry stays gone says so instead of staying blank, and «Retry» paints it once the file is back, at ${size.width}x${size.height}`, async ({
    browser,
  }) => {
    const { context, page } = await markedHome(browser, size);
    try {
      const entry = await gone(page, ENTRY, Number.POSITIVE_INFINITY);
      await addAppsAfterADeploy(page);
      await expect(notice(page)).toBeVisible();
      await expect(notice(page).getByRole('button', { name: 'Retry' })).toBeVisible();
      expect(entry.refused(), 'the fresh document, the file asked for again before its one reload, and that reload').toBe(3);
      await capture(page, `start-file-gone-2-notice-${size.width}x${size.height}`);

      entry.back();
      await notice(page).getByRole('button', { name: 'Retry' }).click();
      await expect(shown(page).getByTestId('apps-counter')).toBeVisible();
      await expect(notice(page)).toHaveCount(0);
      expect(entry.refused()).toBe(3);
    } finally {
      await context.close();
    }
  });
}

/** The cache each fetch of the page's entry asked for, across the documents to come (a fetch with no `cache`, `default`). */
async function entryFetches(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript((entrySource) => {
    const entry = new RegExp(entrySource);
    const own = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (entry.test(url)) {
        const asked = JSON.parse(sessionStorage.getItem('e2e.entryFetches') ?? '[]') as string[];
        sessionStorage.setItem('e2e.entryFetches', JSON.stringify([...asked, init?.cache ?? 'default']));
      }
      return own(input, init);
    };
  }, ENTRY.source);
  return () => page.evaluate(() => JSON.parse(sessionStorage.getItem('e2e.entryFetches') ?? '[]') as string[]);
}

// Safari (WebKit) keeps the failure of a file the page asked for ahead, as Vite's modulepreload does, and repeats it on
// the next loads without asking the server, so «Retry» kept saying the same after the deploy was over. Asked for with
// `cache: 'reload'`, past the browser's cache, the server's answer takes its place; `no-store` does not do it.
test('BASE-F05: before each of its reloads, the page asks the server again, past the browser’s cache, for its files that did not arrive', async ({
  browser,
}) => {
  const { context, page } = await markedHome(browser, FLEET_SIZES[0]);
  try {
    const fetches = await entryFetches(page);
    const entry = await gone(page, ENTRY, Number.POSITIVE_INFINITY);
    await addAppsAfterADeploy(page);
    await expect(notice(page)).toBeVisible();
    expect(await fetches(), 'before its one reload by itself').toEqual(['reload']);

    entry.back();
    await notice(page).getByRole('button', { name: 'Retry' }).click();
    await expect(shown(page).getByTestId('apps-counter')).toBeVisible();
    expect(await fetches(), 'and before the reload of «Retry»').toEqual(['reload', 'reload']);
  } finally {
    await context.close();
  }
});

test('BASE-F05: in Spanish, the page whose entry stays gone says so in Spanish, with «Reintentar»', async ({ browser }) => {
  const size = FLEET_SIZES[1];
  const { context, page } = await signedInSpanish(browser, size, '/');
  try {
    await expect(shown(page).getByTestId('home-my-apps-add')).toBeVisible();
    await gone(page, ENTRY, Number.POSITIVE_INFINITY);
    await gone(page, fileOf('AppsPage'));
    await shown(page).getByTestId('home-my-apps-add').click();
    const aviso = page
      .getByRole('alert')
      .filter({ hasText: 'ERPlora no ha podido cargar. Puede que se esté actualizando o que se haya cortado la conexión: vuelve a intentarlo en un momento.' });
    await expect(aviso).toBeVisible();
    await expect(aviso.getByRole('button', { name: 'Reintentar' })).toBeVisible();
    await capture(page, `start-file-gone-3-notice-es-${size.width}x${size.height}`);
  } finally {
    await context.close();
  }
});

test('BASE-F05: a file that is not of the build failing while the page starts leaves the page to start, without a reload', async ({
  browser,
}) => {
  const { context, page } = await markedHome(browser, FLEET_SIZES[0]);
  try {
    // One more stylesheet, not of the build, that does not load: added once the page is read, so after the guard runs
    // and before the app mounts (which the page notes, to tell the test).
    await page.addInitScript(() => {
      document.addEventListener('readystatechange', () => {
        if (document.readyState !== 'interactive') return;
        const sheet = document.createElement('link');
        sheet.rel = 'stylesheet';
        sheet.href = '/static/elsewhere/missing.css';
        sheet.addEventListener('error', () => {
          (window as unknown as { failedBeforeMount?: boolean }).failedBeforeMount = !document.querySelector('[data-v-app]');
        });
        document.head.append(sheet);
      });
    });
    const documents = await appsPainted(page);
    expect(await page.evaluate(() => (window as unknown as { failedBeforeMount?: boolean }).failedBeforeMount)).toBe(true);
    expect(documents()).toBe(1);
  } finally {
    await context.close();
  }
});

// The build's dynamic imports go through Vite's preload helper, which raises `vite:preloadError` on the window when a
// file of a screen (or its stylesheet) does not load; the dev server these specs run on has no such helper, so these
// two raise the event themselves, where the build would.
test('BASE-F05: a file of the first screen that Vite says did not load (its vite:preloadError) loads the page again by itself', async ({
  browser,
}) => {
  const { context, page } = await markedHome(browser, FLEET_SIZES[0]);
  try {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('e2e.preloadErrorRaised')) return;
      sessionStorage.setItem('e2e.preloadErrorRaised', '1');
      document.addEventListener('DOMContentLoaded', () => window.dispatchEvent(new Event('vite:preloadError', { cancelable: true })));
    });
    const documents = await appsPainted(page);
    expect(documents(), 'the page and its one reload').toBe(2);
  } finally {
    await context.close();
  }
});

test('BASE-F05: a vite:preloadError once the screen is up leaves the page as it is, to the screen’s own recovery', async ({
  browser,
}) => {
  const { context, page } = await markedHome(browser, FLEET_SIZES[0]);
  try {
    await page.evaluate(() => window.dispatchEvent(new Event('vite:preloadError', { cancelable: true })));
    await shown(page).getByTestId('home-my-apps-add').click();
    await expect(page).toHaveURL(`${A}/apps#all`);
    await expect(shown(page).getByTestId('apps-counter')).toBeVisible();
    expect(await sameDocument(page)).toBe(true);
  } finally {
    await context.close();
  }
});

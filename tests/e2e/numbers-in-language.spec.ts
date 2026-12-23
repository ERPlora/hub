// flow: INVENTORY-F09, BASE-F95 — with the Hub in Spanish every number is written as Spanish writes it, «6,5» and never
// «6.5»: every screen of every app, each of its tabs, each screen of one record and the window each «+» of the lists opens, with figures
// that have decimals in each app (decimal-figures-seed.ts), read whole by `pointedDecimals` in search of a decimal
// point. A screen that shows one fails with its text. On a computer's window, where a table shows all its columns. On a
// branch, CI reads the apps whose interface the branch changes (TEXT_FITS_APPS); every night, all of them.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { openWhenFree } from './busy-page';
import { pointedDecimals } from './decimal-points';
import { type FigureScreen, removeDecimalFigures, seedDecimalFigures } from './decimal-figures-seed';
import { appOf, hubApps, measuredApps, registeredRoutes, screensAmong } from './journey-screens';
import { signedInSpanish } from './login';
import { LOADING, shown } from './page-on-view';
import { A } from './stack';
import { settled } from './still';
import { recordScreens, removeLongTexts, seedLongTexts } from './text-fits-seed';
import { addButtons, WINDOW, windowOfAdd } from './text-fits-windows';
import { withinTime } from './within-time';

const DESK = { width: 1440, height: 900 };
const STEP_MS = 30_000;
const MEASURED = measuredApps();

let context: BrowserContext;
let page: Page;
let figures: FigureScreen[] = [];
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  test.setTimeout(420_000);
  ({ context, page } = await signedInSpanish(browser, DESK, '/'));
  await turnOnMissing(context, A, hubApps().filter((app) => app !== 'base'), turnedOn);
  removeDecimalFigures();
  await seedLongTexts(context);
  figures = await seedDecimalFigures(context);
});

test.afterAll(async () => {
  try {
    await removeLongTexts(context);
  } finally {
    removeDecimalFigures();
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  }
});

/** `address` open on a page of its own, with nothing left to load. */
async function opened({ screen, address, open, says }: FigureScreen): Promise<void> {
  await withinTime(`closing the page before ${screen}`, page.close(), STEP_MS);
  page = await withinTime(`a new page for ${screen}`, context.newPage(), STEP_MS);
  await withinTime(`opening ${screen}`, openWhenFree(page, address), STEP_MS + 5_000);
  await stillOn(screen);
  if (open) {
    await withinTime(`opening the ${screen}`, open(page), STEP_MS);
    await stillOn(screen);
  }
  if (says) await expect.poll(() => readsOnView(page), { message: `the figure of ${screen}` }).toMatch(says);
}

/** The words of the page and its frames, and of the values its fields hold. */
const readsOnView = async (on: Page): Promise<string> => {
  const read = () => [document.body.innerText, ...[...document.querySelectorAll('input')].map((field) => field.value)].join('\n');
  return (await Promise.all(on.frames().map((frame) => frame.evaluate(read)))).join('\n');
};

async function stillOn(screen: string): Promise<void> {
  await expect(shown(page), `${screen} on view`).not.toHaveClass(/ion-page-invisible/, { timeout: 20_000 });
  await withinTime(`settling ${screen}`, settled(page), STEP_MS);
  await expect(page.locator(LOADING), `${screen} still loading`).toHaveCount(0, { timeout: 20_000 });
}

/** What of `within` is written with a decimal point, each text with its screen. */
const pointedOn = async (screen: string, within?: string): Promise<string[]> =>
  (await withinTime(`reading ${screen}`, pointedDecimals(page, within), STEP_MS)).map((text) => `${screen} «${text}»`);

/** The same behind each tab inside the screen on view (the bar below opens other screens), with the page's writes
 *  refused: a choice that saves saves nothing. */
async function pointedInTabs(screen: string): Promise<string[]> {
  const tabs = shown(page).locator('ion-content ion-segment-button:not(.segment-button-checked, .segment-button-disabled):visible');
  const names = await tabs.evaluateAll((all) => all.map((tab) => tab.getAttribute('data-testid')).filter((name) => name !== null));
  if (!names.length) return [];
  await page.route('**/api/**', (route) =>
    route.request().method() === 'GET' || route.request().url().includes('/api/live') ? route.fallback() : route.abort('blockedbyclient'),
  );
  const found: string[] = [];
  for (const name of names) {
    test.info().setTimeout(test.info().timeout + STEP_MS);
    const tab = shown(page).locator(`[data-testid="${name}"]:visible`);
    if (!(await tab.count())) continue;
    await tab.click({ timeout: STEP_MS });
    await stillOn(`${screen} · ${name}`);
    found.push(...(await pointedOn(`${screen} · ${name}`)));
  }
  await opened({ screen, address: screen });
  return found;
}

/** The same in the window of each «+» of the screen on view at `address`. */
async function pointedInWindows(address: string): Promise<string[]> {
  const found: string[] = [];
  const presses = await addButtons(page).count();
  for (let index = 0; index < presses; index++) {
    test.info().setTimeout(test.info().timeout + STEP_MS);
    if (index) await opened({ screen: address, address });
    const window = `${address} · window of its «+» ${index + 1}`;
    if (!(await withinTime(`opening the ${window}`, windowOfAdd(page, index), STEP_MS))) continue;
    await stillOn(window);
    found.push(...(await pointedOn(window, WINDOW)));
  }
  return found;
}

test('in Spanish no screen of any app, nor the window of its «+», writes a number with a decimal point @screens', async () => {
  test.setTimeout(300_000);
  const screens = screensAmong(await withinTime('reading the routes', registeredRoutes(page), STEP_MS), MEASURED);
  test.setTimeout(60_000 + 25_000 * screens.length);
  const found: string[] = [];
  for (const screen of screens) {
    await opened({ screen, address: screen });
    found.push(...(await pointedOn(screen)), ...(await pointedInTabs(screen)), ...(await pointedInWindows(screen)));
  }
  expect(found, 'numbers with a decimal point').toEqual([]);
});

test('in Spanish no screen of one record writes a number with a decimal point @screens', async () => {
  const records = [...figures, ...recordScreens.map(({ screen, address, open }) => ({ screen, address, open }))].filter(({ address }) => MEASURED.includes(appOf(address)));
  test.skip(!records.length, 'none of the apps measured has a screen of one record');
  test.setTimeout(60_000 + 25_000 * records.length);
  const found: string[] = [];
  for (const record of records) {
    await opened(record);
    found.push(...(await pointedOn(record.screen)));
  }
  expect(found, 'numbers with a decimal point').toEqual([]);
});

// Tips › Settings with an amount among a payment method's suggestions: its «Type» says «Importe» or «Amount» in one line,
// also on the narrowest phone. The walk of the screens (screens-text-fits.spec.ts) sees them as a business starts, all
// percentages.
// flow: TIP-F01
import { type BrowserContext, expect, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { login, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { untilStill } from './still';
import { inRoboto } from './one-font';
import { cutTexts } from './text-cut';

interface Method {
  method_id: string;
  suggestions: { percent?: number | null; amount?: number | null }[];
}

const turnedOn: string[] = [];
let before: Method[] = [];

const methodsOf = async (context: BrowserContext): Promise<Method[]> => (await api<{ methods: Method[] }>(context, A, 'GET', '/tip/settings')).data.methods;

async function keep(context: BrowserContext, methods: Method[]): Promise<void> {
  const sent = methods.map(({ method_id, suggestions }) => ({
    method_id,
    suggestions: suggestions.map((one) => (one.percent ? { percent: one.percent } : { amount: one.amount })),
  }));
  const saved = await api(context, A, 'POST', '/tip/settings', { methods: sent });
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
}

test.beforeEach(async ({ page, context }) => {
  await login(page, A, '/');
  await turnOnMissing(context, A, ['tip'], turnedOn);
  before = await methodsOf(context);
  await keep(context, before.map((method) => ({ ...method, suggestions: [{ amount: 100 }, { amount: 123450 }, { percent: 10 }] })));
});
test.afterEach(async ({ context }) => {
  await keep(context, before);
  await turnOffTurnedOn(context, A, turnedOn);
  turnedOn.length = 0;
});

for (const language of ['es', 'en'] as const) {
  test(`TIP-F01: a suggestion that is an amount reads whole at every width, in ${language}`, async ({ browser, page: english }) => {
    const spanish = language === 'es' ? await signedInSpanish(browser, { width: 1440, height: 900 }, '/tip/settings') : null;
    const page = spanish?.page ?? english;
    if (!spanish) await page.goto(`${A}/tip/settings`);
    const kind = shown(page).locator(`[data-testid=tip-settings-${before[0].method_id}-0-kind]`);
    await expect(kind).toBeVisible();
    expect(await inRoboto(page)).toBe(true);
    for (const width of [1440, 820, 800, 390, 375, 320]) {
      await page.setViewportSize({ width, height: width < 800 ? 667 : 1000 });
      await untilStill(page);
      expect(await cutTexts(page, '', '.ion-page:not(.ion-page-hidden) [data-testid=tip-settings]'), `texts cut at ${width}`).toEqual([]);
      const past = await kind.evaluate((select) => select.closest('ion-row')!.scrollWidth - select.closest('ion-row')!.clientWidth);
      expect(past, `room the row lacks at ${width}`).toBeLessThanOrEqual(0);
      await kind.scrollIntoViewIfNeeded();
      await capture(page, `tip-settings-fit-${language}-${width}`);
    }
    await spanish?.context.close();
  });
}

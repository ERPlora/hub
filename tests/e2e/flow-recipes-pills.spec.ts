// flow: FLOW-F34 FLOW-F35
// The labels of a ready-made automation's card, «En pausa» and «Versión nueva» ("Paused", "New version"), each read on
// one line at every size and in both languages: the card's text gives way, never a label. The owner of hub `a` has
// the automation Appointments brings built, paused and from an older version; the list of Automatizaciones is read in
// Spanish and in English at the three sizes and at 1280×720, where it was seen split. Each size and language leaves its
// capture. The automation is removed before and after.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { signedIn } from './flow-helpers';
import { A, api, capture, psql, saveSessionForTheSweep, shown } from './helpers';
import { noHorizontalScroll } from './schedule-helpers';
import { THREE_SIZES } from './screen';

const REF = 'appointment/customer_cancelled';
const OLDER = '0'.repeat(64);
const SIZES = [...THREE_SIZES, { width: 1280, height: 720 }];
const LABELS = { es: ['En pausa', 'Versión nueva'], en: ['Paused', 'New version'] };

function cleanUp(): void {
  const flows = `select id from flow_flow where recipe = '${REF}'`;
  psql([`delete from flow_flowrun where flow_id in (${flows})`, `delete from flow_flow where id in (${flows})`].join('; '));
}

test.beforeEach(cleanUp);
test.afterAll(cleanUp);

/** The automation of `REF` built, paused and from an older version than the one its app brings today. */
async function pausedAndOutdated(context: BrowserContext): Promise<void> {
  expect((await api(context, A, 'POST', '/flow/recipes/enable', { recipe: REF })).status).toBe(200);
  expect((await api(context, A, 'POST', '/flow/recipes/disable', { recipe: REF })).status).toBe(200);
  psql(`update flow_flow set recipe_digest = '${OLDER}' where recipe = '${REF}'`);
}

/** Each label of `card` with how many lines its text takes: its text boxes grouped by their top, half a line apart. */
async function labelLines(card: Locator): Promise<[string, number][]> {
  return card.locator('.status-pill__label').evaluateAll((labels) =>
    labels.map((label): [string, number] => {
      const lineHeight = parseFloat(getComputedStyle(label).lineHeight);
      const range = document.createRange();
      range.selectNodeContents(label);
      const tops = [...range.getClientRects()].filter((box) => box.width > 0).map((box) => box.top).sort((a, b) => a - b);
      return [label.textContent?.trim() ?? '', tops.filter((top, index) => index === 0 || top - tops[index - 1] > lineHeight / 2).length];
    }),
  );
}

async function readIn(page: Page, language: 'es' | 'en'): Promise<void> {
  await page.context().addCookies([{ name: 'django_language', value: language, domain: new URL(A).hostname, path: '/' }]);
  await page.goto(`${A}/flow/automations`);
  await expect(page.locator('html')).toHaveAttribute('lang', new RegExp(`^${language}`));
}

test('the labels of a ready-made automation each read on one line, in Spanish and in English, at every size', async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await signedIn(browser, '/flow/automations', SIZES[0]);
  try {
    await pausedAndOutdated(context);
    await saveSessionForTheSweep(context);
    for (const language of ['es', 'en'] as const) {
      await readIn(page, language);
      for (const size of SIZES) {
        await page.setViewportSize(size);
        const card = shown(page).locator(`[data-testid="flow-recipe-open-${REF}"]`);
        await card.scrollIntoViewIfNeeded();
        await expect(card).toContainText(LABELS[language][1]);
        expect(await labelLines(card), `${language} ${size.width}x${size.height}`).toEqual(LABELS[language].map((label) => [label, 1]));
        await noHorizontalScroll(page, `${size.width}`);
        await capture(page, `FIX-FLOW-RECIPE-LABELS-ONE-LINE-${language}-${size.width}x${size.height}`);
      }
    }
  } finally {
    await context.close();
  }
});

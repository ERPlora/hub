// flow: APPOINTMENT-F27
// Going forward in the agenda by tapping «Next day» without moving the finger: the arrow and «Today» stay where they
// are whatever the length of the day in words, from one month to the next, by days and by weeks, in both languages.
import { expect, type Page, test } from '@playwright/test';

import { REVIEW_SIZES } from './appointment-helpers';
import { capture } from './captures';
import { signedIn } from './flow-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';

// Its week goes from September to October through «miércoles, 30 de septiembre de 2026», the longest day in words.
const FROM = '2026-09-25';
const PARTS = ['prev', 'next', 'today'] as const;

const part = (page: Page, name: string) => shown(page).locator(`[data-testid=appointment-toolbar-${name}]`);

async function places(page: Page): Promise<unknown[]> {
  return Promise.all(PARTS.map(async (name) => [name, await part(page, name).boundingBox()]));
}

async function goForward(page: Page, taps: number): Promise<void> {
  const before = await places(page);
  const arrow = (await part(page, 'next').boundingBox())!;
  const seen = new Set([await part(page, 'date').textContent()]);
  for (let tap = 1; tap <= taps; tap += 1) {
    await page.mouse.click(arrow.x + arrow.width / 2, arrow.y + arrow.height / 2);
    await expect.poll(async () => seen.has(await part(page, 'date').textContent()), `tap ${tap} goes on`).toBe(false);
    seen.add(await part(page, 'date').textContent());
    expect(await places(page), `after tap ${tap}`).toEqual(before);
    const cut = await part(page, 'date').evaluate((date) => date.scrollWidth > date.clientWidth || date.getBoundingClientRect().right > innerWidth);
    expect(cut, 'the day in words is whole').toBe(false);
  }
}

for (const size of REVIEW_SIZES) {
  for (const language of ['es', 'en'] as const) {
    test(`the arrow and «Today» stay in their place going forward, in ${language} at ${size.label}`, async ({ browser }) => {
      const at = `/appointment/agenda?date=${FROM}`;
      const { context, page } = language === 'es' ? await signedInSpanish(browser, size, at) : await signedIn(browser, at, size);
      try {
        await saveSessionForTheSweep(context);
        await expect(part(page, 'date')).toHaveText(language === 'es' ? 'viernes, 25 de septiembre de 2026' : 'Friday, September 25, 2026');
        await goForward(page, 5);
        await capture(page, `APPOINTMENT-F27-arrows-${language}-${size.label}`);
        await goForward(page, 3);
        await shown(page).locator('[data-testid=appointment-toolbar-span-week]').click();
        await expect(part(page, 'date')).toContainText(language === 'es' ? 'Semana del' : 'Week of');
        await goForward(page, 6);
      } finally {
        await context.close();
      }
    });
  }
}

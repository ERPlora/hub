// flow: BASE-F64 — on a phone, a finger's tap on «Interface size» of My profile changes the size and nothing else. The
// size is applied as the finger lifts and moves the whole page; the click the browser makes for that tap used to land on
// the palette the new size put under the finger («Ocean»), which was saved for the person. Chrome of an Android phone
// 384 px wide with touch, against hub `a`; the owner's palette is put back after.
import { type BrowserContext, expect, test } from '@playwright/test';

import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { ANDROID_CHROME, rememberInterfaceSize } from './screen';
import { A } from './stack';
import { clicksOfATap, watchClicks } from './touch-clicks';

const PHONE = { width: 384, height: 780 };

async function savedPalette(context: BrowserContext): Promise<string> {
  const answer = await api<{ palette: string }>(context, A, 'GET', '/me/profile');
  expect(answer.status, JSON.stringify(answer.data)).toBe(200);
  return answer.data.palette;
}

test('BASE-F64 at 384x780: a finger’s tap on «Interface size» from 70 % to 100 % changes the size, never the palette', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A, viewport: PHONE, hasTouch: true, isMobile: true, userAgent: ANDROID_CHROME });
  const page = await context.newPage();
  const before = await (async () => {
    await login(page, A, '/profile');
    await saveSessionForTheSweep(context);
    return savedPalette(context);
  })();
  try {
    await rememberInterfaceSize(page, 70);
    await page.reload();
    const range = shown(page).getByTestId('profile-scale');
    await expect(shown(page).getByTestId('profile-scale-value')).toHaveText('70%');
    await range.evaluate((element) => element.scrollIntoView({ block: 'center' }));
    const palettes = shown(page).locator('[data-testid^=profile-palette-]');
    const marked = () => palettes.evaluateAll((all) => all.map((one) => one.getAttribute('aria-checked')));
    const chosenBefore = await marked();
    const saved: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().endsWith('/api/me/preferences')) saved.push(request.postData() ?? '');
    });

    // The mark of 100 % on a range from 60 % to 120 % in steps of 10: the fifth.
    const box = (await range.boundingBox())!;
    const mark = (await range.locator('.range-tick').nth(4).boundingBox())!;
    await watchClicks(page);
    const clicks = await clicksOfATap(page, range, { position: { x: mark.x + mark.width / 2 - box.x, y: box.height / 2 } });

    await expect(shown(page).getByTestId('profile-scale-value')).toHaveText('100%');
    // Watched before anything else, so the click is seen even when it is stopped after: off the size, the page moved.
    expect(clicks, 'the new size moved the page under the finger').not.toEqual(['profile-scale']);
    expect(saved).toEqual([]);
    expect(await marked()).toEqual(chosenBefore);
    expect(await savedPalette(context)).toBe(before);
  } finally {
    expect((await api(context, A, 'POST', '/me/preferences', { palette: before })).status).toBe(200);
    await context.close();
  }
});

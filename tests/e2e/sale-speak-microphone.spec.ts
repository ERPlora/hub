// A refused microphone on the till's «Speak» key says where to allow it again (apps/sale/WORKBOOK.md «Estados»,
// «Hablando (Vender)»): in the browser. Inside the installed app (Android, Windows) the key does not show, as the
// assistant's composer does (base-assistant-microphone.spec.ts, BASE-F94). The Hub and its SaaS are the real ones.
// The browser's speech recognition is the e2e's (speech.ts), one that refuses the microphone; nothing reaches the Hub.
// flow: SALE-F01
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { login } from './login';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';
import { toastSaying } from './toast-helpers';
import { installSpeech, speechLog } from '@erplora/ui/testing/speech';
import { inSpanish, insideTheInstalledApp } from './speech';

const VIEWPORTS = [
  { label: '390', width: 390, height: 844 },
  { label: '834', width: 834, height: 1112 },
  { label: '1440', width: 1440, height: 900 },
];

const KEY = 'FIX-HUB-SALE-SPEAK-KEY-MIC-DENIED-SAYS-BROWSER-INSIDE-THE-APP';

const key = (page: Page): Locator => page.locator('[data-testid="pos-speak"]');
// The native button inside `ion-button`, the one a screen reader announces (Ionic moves the key's `aria-*` onto it).
const announced = (page: Page): Locator => key(page).locator('button');

/** The till, and a tap on «Speak»: a toast says how to allow the microphone, and nothing listens. */
async function refuse(page: Page, label: string, notice: string): Promise<void> {
  await page.goto(`${A}/sale/pos`);
  await expect(announced(page)).toHaveAccessibleName(label);
  const before = (await page.evaluate(speechLog)).starts;
  await key(page).click();
  await expect(toastSaying(page, notice)).toBeVisible();
  await expect(announced(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(announced(page)).toHaveAccessibleName(label);
  await expect(page.locator('[data-testid="pos-speak-status"]')).toHaveCount(0);
  // One dictation was asked for, and the browser refused it.
  expect(await page.evaluate(speechLog)).toEqual({ starts: before + 1, stops: 0, aborts: 0, current: null });
}

test('SALE-F01 — a refused microphone on «Speak» points to the browser; inside the installed app the key does not show', async ({ page, context }) => {
  await installSpeech(page, { error: 'not-allowed' });
  await login(page, A, '/sale/pos', EMPLOYEE);
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await refuse(page, 'Speak', 'Microphone access is blocked. Allow it in your browser to speak.');
    await capture(page, `${KEY}-${vp.label}`);
  }

  // In Spanish (the Hub's language cookie, as the sign-in sets it).
  await inSpanish(context);
  await refuse(page, 'Hablar', 'El acceso al micrófono está denegado. Permítelo en tu navegador para hablar.');

  // The till loads with its catalogue, and offers no «Speak» key there.
  await insideTheInstalledApp(page);
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto(`${A}/sale/pos`);
    await expect(page.locator('[data-testid="pos-open-price-tile"]')).toBeVisible();
    await expect(page.locator('[data-testid="pos-grid-loading"]')).toBeHidden();
    await expect(key(page)).toHaveCount(0);
    await capture(page, `${KEY}-NOT-OFFERED-${vp.label}`);
  }
});

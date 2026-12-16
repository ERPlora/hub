// The notebook's «What do you want to see?» takes a request by voice with the assistant's own microphone. Headless
// Chromium has no speech recognition, so the spec puts the e2e's in its place (speech.ts). The words land in the box
// after what was written and nothing is asked until the person taps «Ask»; a refused microphone and a tap without a
// connection say why above the box; inside the installed app there is no microphone.
// flow: REPORTS-F02
import { expect, type Locator, type Page, test } from '@playwright/test';

import { endDictation, installSpeech, say, speechLog } from '@erplora/ui/testing/speech';
import { afterADoubleTap } from './click-landing';
import { testid } from './page-on-view';
import { newNotebook } from './reports-blocks';
import { localOwner } from './reports-local-auth';
import { captureReports, prepareReportShots, REPORT_SIZES } from './reports-shots';
import { inSpanish, insideTheInstalledApp } from './speech';

const mic = (page: Page): Locator => page.locator('[data-testid="notebook-mic"]:visible');
// The native button inside `ion-button`, the one a screen reader announces (Ionic moves the `aria-*` onto it).
const announced = (page: Page): Locator => mic(page).locator('button');
const box = (page: Page): Locator => testid(page, 'notebook-question').locator('input');
const problem = (page: Page): Locator => page.locator('[data-testid="notebook-voice-problem"]:visible');

test.beforeAll(prepareReportShots);

for (const size of REPORT_SIZES) {
  test(`REPORTS-F02 — a request dictated into the notebook's box at ${size.width}`, async ({ browser }) => {
    const { context, page } = await localOwner(browser, size);
    try {
      let turns = 0;
      page.on('request', (request) => {
        if (new URL(request.url()).pathname === '/api/assistant/turn') turns += 1;
      });
      await installSpeech(page);
      await page.reload();
      await newNotebook(page);
      await expect(announced(page)).toHaveAccessibleName('Dictate by voice');

      await box(page).fill('Sales');
      await mic(page).click();
      await expect(announced(page)).toHaveAccessibleName('Stop recording');
      await say(page, 'by hour');
      await expect(box(page)).toHaveValue('Sales by hour');
      await mic(page).click();
      await endDictation(page);
      await expect(announced(page)).toHaveAccessibleName('Dictate by voice');
      // The words wait in the box for «Ask»: nothing was asked.
      expect(turns).toBe(0);
      await captureReports(page, `reports-notebook-dictated-${size.width}`, 'light');

      // Without a connection the browser hears nobody: a tap says so and listens to nothing.
      const started = (await page.evaluate(speechLog)).starts;
      await context.setOffline(true);
      await afterADoubleTap(page);
      await mic(page).click();
      await expect(problem(page)).toHaveText('No connection: dictating needs the internet.');
      expect((await page.evaluate(speechLog)).starts).toBe(started);
      await captureReports(page, `reports-notebook-dictation-offline-${size.width}`, 'light');
      await context.setOffline(false);
    } finally {
      await context.close();
    }
  });
}

test('REPORTS-F02 — a refused microphone says where to allow it; inside the installed app there is no microphone', async ({ browser }) => {
  const { context, page } = await localOwner(browser, REPORT_SIZES[0]);
  try {
    await installSpeech(page, { error: 'not-allowed' });
    await page.reload();
    await newNotebook(page);
    await inSpanish(context);
    await page.reload();
    await mic(page).click();
    await expect(problem(page)).toHaveText('El acceso al micrófono está denegado. Permítelo en tu navegador para dictar.');
    await captureReports(page, 'reports-notebook-dictation-denied-390', 'light');

    await insideTheInstalledApp(page);
    await page.reload();
    await expect(testid(page, 'notebook-question')).toBeVisible();
    await expect(page.locator('[data-testid="notebook-mic"]')).toHaveCount(0);
  } finally {
    await context.close();
  }
});

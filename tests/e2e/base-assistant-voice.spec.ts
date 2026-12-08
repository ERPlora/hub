// «Read aloud» of the assistant's answers (BASE-F93 step 8), end to end with the stack's Hub and SaaS and the e2e's
// provider (assistant-provider.ts, started here; README «El asistente»). The device's own voice reads them: the panel
// offers no choice of voice and never asks the Hub for one. Headless Chrome has no voice of its own to read with, so
// the device's `speechSynthesis.speak` is recorded at the edge.
// flow: BASE-F93
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { login } from './login';
import { THREE_SIZES as VIEWPORTS } from './page-on-view';
import { A } from './stack';
import { GREETING, type Provider } from './assistant-provider';
import { box, openPanelAtTheDesk, panel } from './assistant-panel';
import { emptyMonth } from './assistant-real';
import { seededProvider } from './provider-helpers';

const KEY = 'APP-BASE-9-READ-ALOUD';

let provider: Provider;

test.beforeAll(async () => {
  provider = await seededProvider();
});

test.afterAll(async () => {
  await provider?.close();
});

test.beforeEach(() => {
  emptyMonth();
});

const lastAnswer = (page: Page): Locator => panel(page).locator('[data-testid="assistant-answer"]').last();
const voice = (page: Page): Locator => panel(page).locator('[data-testid="assistant-voice"]');
const listen = (page: Page): Locator => lastAnswer(page).locator('[data-testid="assistant-listen"]');

/** What the device's voice was asked to read: its `speak` recorded, each utterance ending a moment later. */
async function recordDevice(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const said: { text: string; lang: string }[] = [];
    (window as unknown as { __deviceSaid: typeof said }).__deviceSaid = said;
    const synth = window.speechSynthesis;
    synth.speak = (utterance: SpeechSynthesisUtterance) => {
      said.push({ text: utterance.text, lang: utterance.lang });
      setTimeout(() => utterance.onend?.(new SpeechSynthesisEvent('end', { utterance })), 300);
    };
    synth.cancel = () => undefined;
  });
}

const deviceSaid = (page: Page): Promise<{ text: string; lang: string }[]> =>
  page.evaluate(() => (window as unknown as { __deviceSaid: { text: string; lang: string }[] }).__deviceSaid);

/** What went wrong in the page and nobody handled: thrown errors and rejected promises, and any CSP refusal. */
function watchProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error' && /Content Security Policy|Uncaught|Unhandled/i.test(message.text())) {
      problems.push(`console: ${message.text()}`);
    }
  });
  return problems;
}

/** The Home in Spanish (the Hub's language cookie, as the sign-in sets it: the e2e's account is in English) with the
 *  panel open and one answer of the e2e's provider. */
async function answered(page: Page): Promise<void> {
  await login(page, A, '/');
  await page.context().addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  await openPanelAtTheDesk(page);
  await box(page).fill('Hola');
  await box(page).press('Enter');
  await expect(lastAnswer(page).locator('[data-testid="assistant-bubble-assistant"]')).toHaveText(GREETING.es);
  await expect(listen(page)).toBeVisible();
}

/** The device read the answer in Spanish, «Leer en voz alta» is back and nothing failed; the answer captured at each size as
 *  `<KEY>-<shot>-<size>`. */
async function deviceReadIt(page: Page, shot: string): Promise<void> {
  await expect.poll(() => deviceSaid(page)).toEqual([{ text: GREETING.es, lang: 'es-ES' }]);
  await expect(listen(page)).toHaveAccessibleName('Leer en voz alta');
  await expect(panel(page).locator('[data-testid="assistant-listen-failed"]')).toHaveCount(0);
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await expect(listen(page)).toBeVisible();
    await capture(page, `${KEY}-${shot}-${vp.label}`);
  }
}

test('BASE-F93 — there is no choice of voice: the device reads the answer and the Hub is never asked for a voice', async ({ page }) => {
  const problems = watchProblems(page);
  const asked: string[] = [];
  page.on('request', (request) => {
    if (/\/api\/assistant\/(transcribe|speak)/.test(request.url())) asked.push(request.url());
  });
  await recordDevice(page);
  await answered(page);

  await expect(voice(page)).toHaveCount(0);
  await listen(page).click();
  await deviceReadIt(page, 'device');
  expect([asked, problems]).toEqual([[], []]);
});

// The assistant's dictation with the browser's own speech recognition (BASE-F94). Headless Chromium has none, so the
// specs put the e2e's in its place (speech.ts): one that refuses the microphone, and one that listens.
// - A refused microphone says where to allow it again: in the browser. Inside the installed app (Android, Windows) no
//   dictation is offered: its view may have the speech recognition and still hear nothing.
// - One dictation per tap: a second tap while the browser still asks for the microphone opens no second one. Each
//   sentence lands in the box while it listens and nothing reaches the Hub until the person sends.
// flow: BASE-F94
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture, shot } from './captures';
import { login } from './login';
import { THREE_SIZES as VIEWPORTS } from './page-on-view';
import { untilStill } from './still';
import { A, STACK } from './stack';
import { DICTATION, startProvider } from './assistant-provider';
import { box, openPanelAtHome, openPanelAtTheDesk, panel } from './assistant-panel';
import { endDictation, installSpeech, say, speechLog } from '@erplora/ui/testing/speech';
import { inSpanish, insideTheInstalledApp } from './speech';

const KEY = 'FIX-HUB-BASE-MIC-DENIED-SAYS-BROWSER-INSIDE-THE-APP';
const DOUBLE_TAP_KEY = 'FIX-HUB-BASE-ASSISTANT-DICTATION-NOT-EXPORTED';

const PROVIDER_PORT = Number(process.env.E2E_AI_PROVIDER_PORT ?? STACK.hubPort + 2);
/** How long the browser takes to ask for the microphone: time enough for a second tap. */
const ASKING_MS = 1500;

const mic = (page: Page): Locator => panel(page).locator('[data-testid="assistant-mic"]');
const problem = (page: Page): Locator => panel(page).locator('[data-testid="assistant-composer-problem"]');
/** The Home with the assistant's panel open, and a tap on «Dictate by voice». */
async function refuse(page: Page): Promise<void> {
  await openPanelAtHome(page);
  await mic(page).click();
}

test('BASE-F94 — a refused microphone points to the browser; inside the installed app no dictation is offered', async ({ page, context }) => {
  await installSpeech(page, { error: 'not-allowed' });
  await login(page, A, '/');
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await refuse(page);
    await expect(problem(page)).toHaveText('Microphone access is blocked. Allow it in your browser to dictate.');
    await capture(page, `${KEY}-${vp.label}`);
  }

  // In Spanish (the Hub's language cookie, as the sign-in sets it).
  await inSpanish(context);
  await refuse(page);
  await expect(problem(page)).toHaveText('El acceso al micrófono está denegado. Permítelo en tu navegador para dictar.');

  // The panel opens and offers no microphone there.
  await insideTheInstalledApp(page);
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await openPanelAtHome(page);
    await expect(box(page)).toBeVisible();
    await expect(mic(page)).toHaveCount(0);
    await capture(page, `${KEY}-NOT-OFFERED-${vp.label}`);
  }
});

test('BASE-F94 — two taps while the browser asks for the microphone open one dictation, and its words land in the box', async ({ page }) => {
  const provider = await startProvider(PROVIDER_PORT);
  try {
    const speech: string[] = [];
    page.on('request', (request) => {
      if (/\/api\/assistant\/(transcribe|speak)/.test(request.url())) speech.push(request.url());
    });
    await installSpeech(page, { askMs: ASKING_MS });
    await login(page, A, '/');
    await openPanelAtTheDesk(page);

    await mic(page).click();
    await mic(page).click();
    // One dictation was asked for, and it listens once the browser has asked for the microphone.
    expect((await page.evaluate(speechLog)).starts).toBe(1);
    await expect(mic(page)).toHaveAttribute('aria-pressed', 'true');
    await say(page, DICTATION);
    // The sentence is in the box while the browser still listens.
    await expect(box(page)).toHaveValue(DICTATION);
    await expect(mic(page)).toHaveAttribute('aria-pressed', 'true');
    await mic(page).click();
    await endDictation(page);
    await expect(mic(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(problem(page)).toHaveCount(0);
    // Nothing was asked, and nothing about speech reached the Hub: the words wait in the box for «Send».
    expect([provider.seen.map((seen) => seen.path), speech]).toEqual([[], []]);

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await expect(box(page)).toHaveValue(DICTATION);
      await untilStill(page);
      await page.screenshot({ path: shot(`${DOUBLE_TAP_KEY}-${vp.label}`) });
    }
  } finally {
    await provider.close();
  }
});

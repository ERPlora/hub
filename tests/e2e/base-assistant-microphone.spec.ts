// The assistant's dictation with the browser's own speech recognition (BASE-F94). Headless Chromium has none, so the
// specs put the e2e's in its place (speech.ts): one that refuses the microphone, and one that listens.
// - A refused microphone says where to allow it again: in a browser, the browser; inside the installed app (Android,
//   Windows), which has no browser bar, the device's settings. Tauri does not run in Playwright: the app's bridge is
//   simulated at the edge (`window.__TAURI__`), as `fix-ui-shell-appointment-notices.spec.ts` does.
// - One dictation per tap: a second tap while the browser still asks for the microphone opens no second one. Each
//   sentence lands in the box while it listens and nothing reaches the Hub until the person sends.
// flow: BASE-F94
import { expect, type Locator, type Page, test } from '@playwright/test';

import { shot } from './captures';
import { login } from './login';
import { THREE_SIZES as VIEWPORTS } from './page-on-view';
import { untilStill } from './still';
import { A, STACK } from './stack';
import { DICTATION, startProvider } from './assistant-provider';
import { box, openPanelAtHome, openPanelAtTheDesk, panel } from './assistant-panel';
import { endDictation, installSpeech, say, speechLog } from './speech';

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

test('BASE-F94 — a refused microphone points to the browser, and inside the installed app to the device settings', async ({ page, context }) => {
  await installSpeech(page, { error: 'not-allowed' });
  await login(page, A, '/');
  await page.setViewportSize({ width: 1440, height: 900 });
  await refuse(page);
  await expect(problem(page)).toHaveText('Microphone access is blocked. Allow it in your browser to dictate.');

  await page.addInitScript(() => {
    (window as unknown as { __TAURI__: unknown }).__TAURI__ = { core: { invoke: async () => null } };
  });
  await refuse(page);
  await expect(problem(page)).toHaveText('Microphone access is blocked. Allow it in your device settings to dictate.');

  // In Spanish (the Hub's language cookie, as the sign-in sets it).
  await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  await refuse(page);
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await expect(problem(page)).toHaveText(
      'El acceso al micrófono está denegado. Permítelo en los ajustes del dispositivo para dictar.',
    );
    await untilStill(page);
    await page.screenshot({ path: shot(`${KEY}-${vp.label}`) });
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

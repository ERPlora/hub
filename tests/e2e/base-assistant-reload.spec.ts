// flow: BASE-F102, BASE-F106
// Reloading the page while an answer arrives cuts it: the question did reach erplora.com, so the panel keeps what had
// arrived and says the answer was cut off, with «Try again», never that the assistant could not be reached. «Try again»
// asks the question again without the tools the cut turn asked for and never got back, which the provider refuses.
import { expect, test } from '@playwright/test';

import { ask, askForACard, card, decide, lastAnswer, panel, panelAtTheDesk, shots } from './assistant-panel';
import { SLOW_ANSWER } from './assistant-provider';
import { panelSpec } from './provider-helpers';

panelSpec();

test('reloading while an answer arrives keeps what had arrived and says it was cut off, with «Try again»', async ({ page }) => {
  await panelAtTheDesk(page);
  await ask(page, 'E2E-SLOW', { settle: false });
  await expect(lastAnswer(page)).toContainText('This answer is long');
  await page.reload();

  const failure = panel(page).locator('[data-testid="assistant-failure"]').last();
  await expect(failure).toContainText('The answer was cut off.');
  await expect(failure).not.toContainText('The assistant could not be reached.');
  await expect(lastAnswer(page)).toContainText('This answer is long');
  await shots(page, 'BASE-G120-cut-by-reload');

  await page.setViewportSize({ width: 1440, height: 900 });
  await failure.locator('[data-testid="assistant-retry"]').click();
  await expect(lastAnswer(page)).toHaveText(SLOW_ANSWER.en.trim(), { timeout: 30_000 });
  await expect(panel(page).locator('[data-testid="assistant-failure"]')).toHaveCount(0);
});

test('«Try again» after a reload cut the turn on its card asks the question again, and the card comes back', async ({ page }) => {
  await panelAtTheDesk(page);
  const name = `Mesa recargada ${Date.now().toString(36)}`;
  await askForACard(page, `E2E-CREATE ${name}`);
  await page.reload();

  const failure = panel(page).locator('[data-testid="assistant-failure"]').last();
  await expect(failure).toContainText('The answer was cut off.');
  await failure.locator('[data-testid="assistant-retry"]').click();

  await expect(card(page)).toContainText(`Create in Demo: ${name}`, { timeout: 30_000 });
  await expect(panel(page).locator('[data-testid="assistant-failure"]')).toHaveCount(0);
  await shots(page, 'BASE-G120-try-again-after-reload', () => expect(card(page)).toBeVisible());
  await page.setViewportSize({ width: 1440, height: 900 });
  await decide(page, 'cancel');
});

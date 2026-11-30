// flow: BASE-F05 — the helper every spec answers «Discard changes?» through (hub#2712).
// On a busy machine the question's card can stop halfway up for a while: Playwright finds «Discard changes» still,
// presses it, and the card jumps to its place before the press is released, so the click lands beside the button and
// the question stays. Here the stall is made on purpose: the helper has to press only once the question is presented.
import { expect, type Page, test } from '@playwright/test';

import { A, login } from './helpers';
import { presentedDialog } from './inventory-helpers';
import { discardChanges } from './unsaved-back-helpers';

const FORM = 'inventory-category-form';

/** Holds the next question's card where it is once its buttons are on screen, as a busy machine does between two
 *  frames; it goes on to its place when a pointer goes down on the page, or after 1.5 s. */
async function stallTheQuestionsOpening(page: Page): Promise<void> {
  await page.evaluate(() => {
    const stall = (event: Event) => {
      const asked = event.target as HTMLElement;
      if (!asked.classList.contains('ep-confirm-dialog')) return;
      document.removeEventListener('ionModalWillPresent', stall);
      const button = asked.querySelector('.ep-form-modal__submit') as HTMLElement;
      const hold = () => {
        if (button.getBoundingClientRect().bottom > window.innerHeight - 10) {
          requestAnimationFrame(hold);
          return;
        }
        const moving = asked.shadowRoot?.getAnimations() ?? [];
        for (const animation of moving) animation.pause();
        const goOn = () => {
          document.removeEventListener('mousedown', goOn, true);
          for (const animation of moving) animation.finish();
        };
        document.addEventListener('mousedown', goOn, true);
        setTimeout(goOn, 1500);
      };
      requestAnimationFrame(hold);
    };
    document.addEventListener('ionModalWillPresent', stall);
  });
}

test('«Discard changes» closes the question even when its opening stalls halfway', async ({ page }) => {
  await login(page, A);
  await page.goto('/inventory/categories');
  const form = await presentedDialog(page, FORM, () => page.locator('[data-testid=inventory-categories-add]').click());
  await form.locator('[data-testid=inventory-category-name] input').fill('E2E stalled question');

  await stallTheQuestionsOpening(page);
  await discardChanges(page, () => form.locator(`[data-testid=${FORM}-cancel]`).click());
  await expect(form).toBeHidden();
});

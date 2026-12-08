// flow: ninguno — FIX tests/e2e (the `pressAssistant` and `openAssistant` helpers of topbar.ts; hub#3257)
// The assistant's way in on the hub's bar is its sparkles, or a row of «⋮» on a narrow page. The bar folds by measuring
// its page, a frame or more after a resize and right after a screen mounts, so what the bar showed a moment ago is not
// what the click finds. The helpers looked at the bar, kept the door they saw and waited for it: when the bar folded or
// unfolded in between, they waited for a door that was gone until the expectation ran out (`base-assistant.spec.ts`,
// on a busy run). These pages stand in for that bar, without a stack: one keeps the sparkles, one has them folded, one
// folds them the moment the pointer comes to click and one unfolds them then (the worst order, made certain: the helper
// has already looked), and one loses its sparkles under the press. Each says through which door the assistant opened.
import { expect, type Page, test } from '@playwright/test';

import { openAssistant, pressAssistant } from './topbar';

type Bar = 'sparkles' | 'folded' | 'folds' | 'unfolds' | 'drops';

/** A screen whose bar ends in the assistant's sparkles (`sparkles`), in «⋮» with the assistant as one of its rows
 *  (`folded`), in the sparkles until the pointer first moves and then in «⋮» (`folds`), the other way round
 *  (`unfolds`), or in sparkles that go when they are pressed, with no click coming of the press (`drops`). «⋮» opens an
 *  `ion-popover` outside the page, as Ionic presents it, and its row opens the panel once the menu has gone. Pressing
 *  the assistant opens its panel, or closes it when open; `window.opened` lists the doors it opened or closed through. */
const barEndingIn = (bar: Bar) => `
  <style>[data-testid=assistant-panel][data-open=false] { display: none; }</style>
  <div class="ion-page">
    <ion-header class="app-topbar"><ion-buttons slot="end" data-role="end"></ion-buttons></ion-header>
  </div>
  <aside data-testid="assistant-panel" data-open="false"><div data-testid="assistant-input"><textarea></textarea></div></aside>
  <script>
    window.opened = [];
    const end = document.querySelector('[data-role=end]');
    const panel = document.querySelector('[data-testid=assistant-panel]');
    const toggle = (door) => {
      window.opened.push(door);
      panel.dataset.open = String(panel.dataset.open !== 'true');
    };
    const button = (testid, label, run) => {
      const control = document.createElement('button');
      control.dataset.testid = testid;
      control.textContent = label;
      control.addEventListener('click', run);
      return control;
    };
    const sparkles = () => button('assistant-button', '✦', () => toggle('sparkles'));
    const more = () =>
      button('topbar-more', '⋮', () => {
        const popover = document.createElement('ion-popover');
        const menu = document.createElement('div');
        menu.dataset.testid = 'topbar-more-menu';
        menu.append(button('assistant-button', 'Assistant', () => {
          popover.remove();
          toggle('«⋮»');
        }));
        popover.append(menu);
        document.body.append(popover);
      });
    const fold = () => end.replaceChildren(more());
    const unfold = () => end.replaceChildren(sparkles());
    if (['folded', 'unfolds'].includes('${bar}')) fold();
    else unfold();
    if ('${bar}' === 'folds') document.addEventListener('mousemove', fold, { once: true });
    if ('${bar}' === 'unfolds') document.addEventListener('mousemove', unfold, { once: true });
    if ('${bar}' === 'drops') document.addEventListener('pointerdown', () => end.replaceChildren(), { once: true });
  </script>`;

const opened = (page: Page) => page.evaluate(() => (window as Window & { opened?: string[] }).opened);

test('pressAssistant presses the sparkles while the bar shows them, and never opens «⋮»', async ({ page }) => {
  await page.setContent(barEndingIn('sparkles'));
  await pressAssistant(page);
  expect(await opened(page)).toEqual(['sparkles']);
  await expect(page.locator('ion-popover')).toHaveCount(0);
});

test('pressAssistant goes through «⋮» when the bar has the assistant folded', async ({ page }) => {
  await page.setContent(barEndingIn('folded'));
  await pressAssistant(page);
  expect(await opened(page)).toEqual(['«⋮»']);
});

test('pressAssistant opens the assistant once when the bar folds it into «⋮» after the helper looked and before the click lands', async ({ page }) => {
  await page.setContent(barEndingIn('folds'));
  await pressAssistant(page);
  expect(await opened(page)).toEqual(['«⋮»']);
});

test('pressAssistant presses the sparkles once when the bar unfolds them out of «⋮» after the helper looked and before the click lands', async ({ page }) => {
  await page.setContent(barEndingIn('unfolds'));
  await pressAssistant(page);
  expect(await opened(page)).toEqual(['sparkles']);
  await expect(page.locator('ion-popover')).toHaveCount(0);
});

test('pressAssistant says so when its click landed on neither the sparkles nor «⋮», instead of waiting for either', async ({ page }) => {
  await page.setContent(barEndingIn('drops'));
  await expect(pressAssistant(page)).rejects.toThrow('pressAssistant: the click landed on nothing, neither the sparkles nor «⋮»');
  expect(await opened(page)).toEqual([]);
});

test('openAssistant opens the panel on a bar that folds while it opens it, and returns it open', async ({ page }) => {
  await page.setContent(barEndingIn('folds'));
  const panel = await openAssistant(page);
  await expect(panel).toHaveAttribute('data-open', 'true');
  expect(await opened(page)).toEqual(['«⋮»']);
});

test('openAssistant leaves an open panel as it is, whatever the bar does', async ({ page }) => {
  await page.setContent(barEndingIn('unfolds'));
  await page.locator('[data-testid=assistant-panel]').evaluate((panel) => panel.setAttribute('data-open', 'true'));
  await expect(await openAssistant(page)).toHaveAttribute('data-open', 'true');
  expect(await opened(page)).toEqual([]);
});

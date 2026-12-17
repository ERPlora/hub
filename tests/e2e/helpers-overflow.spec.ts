// flow: e2e-overflow — the e2e harness's horizontal scroll check (seen in hub#386)
// Reading the document alone (how wide it is, against the window) misses horizontal scroll: Ionic pins the `body` to
// the window and every screen scrolls inside its `ion-content`, so a screen that runs past the right edge is cut there
// and the document never grows. `horizontalOverflow(page)` (page-on-view.ts) measures the document and every `ion-content`
// on screen. The checks here put a block wider than any window in each box the helper has to read and expect to see it.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { login } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { capturedAtEachSize, capturedFitting, settledCapture } from './screen';
import { A } from './stack';
import { settled } from './still';
import { listReady } from './demo-items';

const TASK = 'FIX-HUB-E2E-HORIZONTAL-SCROLL-CHECK-BLIND-TO-ION-CONTENT';

const SIZES = [
  { label: '390', width: 390, height: 844 },
  { label: '834', width: 834, height: 1112 },
  { label: '1440', width: 1440, height: 900 },
] as const;

/** Wider than any window the e2e opens. */
const WIDE = 1600;

/** Puts a block `WIDE` px wide at the top of `content` (an `ion-content`), as a screen that does not fit its width. */
const widen = (content: ReturnType<Page['locator']>) =>
  content.evaluate((element, wide) => {
    const block = document.createElement('div');
    block.className = 'overflow-probe';
    block.textContent = `${wide} px wide`;
    block.style.cssText = `width: ${wide}px; height: 32px; background: #dc2626; color: #fff; font: 600 16px/32px sans-serif`;
    element.prepend(block);
  }, WIDE);

/** Takes the blocks of `widen` away. */
const narrow = (page: Page) => page.evaluate(() => document.querySelectorAll('.overflow-probe').forEach((block) => block.remove()));

/** The width of the scroll box of `content` (an `ion-content`): what the block has to fit in. */
const boxWidth = (content: ReturnType<Page['locator']>) =>
  content.evaluate((element) => element.shadowRoot?.querySelector('[part~="scroll"]')?.clientWidth ?? element.clientWidth);

test.describe('horizontalOverflow: the pixels of the page past the right edge', () => {
  test('e2e-overflow: it sees a block that runs past the right edge of the shown page’s ion-content, at 390, 834 and 1440', async ({
    page,
  }) => {
    await login(page, A, '/demo/items');
    for (const size of SIZES) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await listReady(page);
      await settled(page);
      expect(await horizontalOverflow(page), `the demo list fits at ${size.label}`).toBe(0);
      const content = shown(page).locator('ion-content').first();
      await widen(content);
      await settled(page);
      const box = await boxWidth(content);
      expect(await horizontalOverflow(page), `the block past the page’s content at ${size.label}`).toBeGreaterThanOrEqual(WIDE - box);
      await capture(page, `${TASK}-${size.label}`);
      await narrow(page);
      await settled(page);
      expect(await horizontalOverflow(page), `the demo list fits again at ${size.label}`).toBe(0);
    }
  });

  test('e2e-overflow: it sees a block past the right edge of the pinned side menu’s ion-content at 1440', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page, A, '/demo/items');
    await listReady(page);
    const menu = page.locator('ion-menu.dash-menu ion-content').first();
    await expect(menu).toBeVisible();
    await widen(menu);
    await settled(page);
    const box = await boxWidth(menu);
    expect(box, 'the pinned menu is narrower than the window').toBeLessThan(1440);
    expect(await horizontalOverflow(page), 'the block past the menu’s content').toBeGreaterThanOrEqual(WIDE - box);
    await narrow(page);
    await settled(page);
    expect(await horizontalOverflow(page), 'the demo list fits again').toBe(0);
  });

  test('e2e-overflow: it sees a block past the right edge of an open sheet’s ion-content, at 390', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await login(page, A, '/demo/items');
    await listReady(page);
    // An inline sheet of Ionic over the page, its content holding the block: presented as the app's sheets are.
    await page.evaluate(async (wide) => {
      const modal = document.createElement('ion-modal') as HTMLElement & { present(): Promise<void> };
      modal.dataset.testid = 'overflow-sheet';
      const content = document.createElement('ion-content');
      const block = document.createElement('div');
      block.className = 'overflow-probe';
      block.style.cssText = `width: ${wide}px; height: 32px; background: #dc2626`;
      content.append(block);
      modal.append(content);
      document.querySelector('ion-app')?.append(modal);
      await modal.present();
    }, WIDE);
    const sheet = page.locator('ion-modal[data-testid=overflow-sheet] ion-content');
    await expect(sheet).toBeVisible();
    await settled(page);
    const box = await boxWidth(sheet);
    expect(await horizontalOverflow(page), 'the block past the sheet’s content').toBeGreaterThanOrEqual(WIDE - box);
    await page.evaluate(async () => {
      const modal = document.querySelector('ion-modal[data-testid=overflow-sheet]') as (HTMLElement & { dismiss(): Promise<boolean> }) | null;
      await modal?.dismiss();
      modal?.remove();
    });
    await settled(page);
    expect(await horizontalOverflow(page), 'the demo list fits once the sheet is gone').toBe(0);
  });

  test('e2e-overflow: it still sees a page without Ionic that scrolls sideways, as the public website', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.setContent('<!doctype html><body style="margin: 0"><main style="width: 100%">A page that fits</main></body>');
    expect(await horizontalOverflow(page), 'a page that fits').toBe(0);
    await page.setContent(`<!doctype html><body style="margin: 0"><main style="width: ${WIDE}px">A page too wide</main></body>`);
    expect(await horizontalOverflow(page), 'a page too wide for the window').toBe(WIDE - 390);
  });
});

/** How late the shell of `shellPage` lets its side menu go: Ionic's split pane does it a frame or two after the window
 *  narrows, so a measure taken at once sees the desk's layout only now and then (hub#3774); this late, always. */
const RELAYOUT_MS = 300;

/** A shell with a 240 px side menu pinned on a wide window, let go `RELAYOUT_MS` after the window narrows, and a page
 *  holding a block `block` px wide: 152 fits a phone, but with the menu still pinned at 375 it runs 17 px past the edge. */
const shellPage = (block: number) => `<!doctype html>
<style>
  body { margin: 0; }
  .shell { display: flex; }
  .shell.pinned nav { flex: 0 0 240px; }
  .ion-page { flex: 1 0 auto; }
</style>
<div class="shell"><nav></nav><div class="ion-page"><div data-testid="block" style="width: ${block}px">A page</div></div></div>
<script>
  const wide = matchMedia('(min-width: 992px)');
  const shell = document.querySelector('.shell');
  shell.classList.toggle('pinned', wide.matches);
  wide.addEventListener('change', () => setTimeout(() => shell.classList.toggle('pinned', wide.matches), ${RELAYOUT_MS}));
</script>`;

const DESK = { width: 1280, height: 860 };
const PHONE = { width: 375, height: 667 };

test.describe('the checks of screen.ts measure once the shell relaid out for the new size', () => {
  test('e2e-overflow: capturedAtEachSize waits for the side menu to let go at 375', async ({ page }) => {
    await page.setViewportSize(DESK);
    await page.setContent(shellPage(152));
    await capturedAtEachSize(page, 'e2e-overflow-late-shell', 'block');
  });

  test('e2e-overflow: capturedFitting and settledCapture wait for it too', async ({ page }) => {
    await page.setContent(shellPage(152));
    await page.setViewportSize(DESK);
    await page.setViewportSize(PHONE);
    await capturedFitting(page, 'e2e-overflow-late-shell-fitting', '375x667');
    await page.setViewportSize(DESK);
    await expect(page.locator('.shell.pinned')).toHaveCount(1);
    await page.setViewportSize(PHONE);
    await settledCapture(page, 'e2e-overflow-late-shell-settled');
  });

  test('e2e-overflow: a page that stays wider than the phone still fails each of them', async ({ page }) => {
    await page.setViewportSize(DESK);
    await page.setContent(shellPage(WIDE));
    await expect(capturedAtEachSize(page, 'e2e-overflow-too-wide', 'block')).rejects.toThrow(/375x667/);
    await page.setViewportSize(PHONE);
    await expect(capturedFitting(page, 'e2e-overflow-too-wide-fitting', '375x667')).rejects.toThrow(/no sideways scroll at 375x667/);
    await expect(settledCapture(page, 'e2e-overflow-too-wide-settled')).rejects.toThrow(/no sideways scroll/);
  });
});

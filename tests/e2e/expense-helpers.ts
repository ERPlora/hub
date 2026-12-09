// What the Expenses specs share: the documents they upload, waiting for the server to keep them, the review that a
// document uploaded alone opens by itself, and a screen captured whole at each size.
import { type BrowserContext, expect, type Page, type ViewportSize } from '@playwright/test';

import { capture } from './captures';
import { relayPassAndWait } from './outbox-relay';
import { horizontalOverflow, shown } from './page-on-view';
import { settled } from './still';

const READING = 'Este gasto aún se está leyendo';

/** A one-page PDF of an invoice named `name`, printed by the browser: what the fake provider reads as Iberdrola's. */
export async function documentPdf(context: BrowserContext, name: string): Promise<Buffer> {
  const document = await context.newPage();
  await document.setContent(`<h1>Iberdrola Clientes</h1><p>${name} · E2E-2026-01 · 121,00 €</p>`);
  const pdf = await document.pdf();
  await document.close();
  return pdf;
}

/** The page as tall as its content, so a capture shows the whole screen and no blank under it: the scroller with the
 *  most left to scroll is the page's, never the side menu's. */
export async function fitToContent(page: Page, width: number): Promise<void> {
  const hidden = await page.evaluate(async () => {
    type Scrolling = HTMLElement & { getScrollElement(): Promise<HTMLElement> };
    const scrollers = await Promise.all([...document.querySelectorAll<Scrolling>('ion-content')].map((content) => content.getScrollElement()));
    return Math.max(0, ...scrollers.map((scroller) => scroller.scrollHeight - scroller.clientHeight));
  });
  const height = page.viewportSize()?.height ?? 1000;
  await page.setViewportSize({ width, height: height + Math.ceil(hidden) });
}

export async function snapAtSizes(page: Page, name: string, scheme: 'light' | 'dark', sizes: readonly ViewportSize[]): Promise<void> {
  for (const size of sizes) {
    await page.setViewportSize(size);
    await settled(page);
    await expect(shown(page).locator('ion-skeleton-text:visible')).toHaveCount(0);
    expect(await horizontalOverflow(page), `${name} ${size.width}`).toBe(0);
    await fitToContent(page, size.width);
    await settled(page);
    await capture(page, `${name}-${size.width}-${scheme}`);
  }
}

/** The PDFs of `names`, to drop on the list or to pick with its upload button. */
export async function documentPdfs(context: BrowserContext, names: string[]): Promise<{ name: string; mimeType: string; buffer: Buffer }[]> {
  return Promise.all(names.map(async (name) => ({ name, mimeType: 'application/pdf', buffer: await documentPdf(context, name) })));
}

/** Resolves once `count` uploads have been answered with a 200. */
export function uploaded(page: Page, count: number): Promise<void> {
  let answered = 0;
  return new Promise((resolve) => {
    page.on('response', (response) => {
      if (!response.url().includes('/api/expense/expenses/upload') || response.status() !== 200) return;
      answered += 1;
      if (answered === count) resolve();
    });
  });
}

/** The review of `name`, opened by itself after its upload: the document in sight and the data loading while it is read. */
export async function expectReviewWhileReading(page: Page, name: string): Promise<void> {
  await expect(page).toHaveURL(/\/expense\/expenses\/[0-9a-f-]{36}$/);
  await expect(shown(page)).toContainText(name);
  await expect(shown(page).getByText(READING, { exact: true })).toBeVisible();
  await expect(shown(page).getByTestId('expense-readonly')).toHaveAttribute('aria-busy', 'true');
  await expect(shown(page).getByTestId('expense-document-pdf').locator('canvas').first()).toBeVisible();
}

/** Ends the reading and waits for the open review to fill its form by itself, without reloading the page. */
export async function expectReviewFilledByReading(page: Page): Promise<void> {
  await page.evaluate(() => Object.assign(window, { expenseReviewNotReloaded: true }));
  await relayPassAndWait('a');
  await expect(shown(page).getByTestId('expense-form-number').locator('input')).toHaveValue('E2E-2026-01');
  await expect(shown(page).getByTestId('expense-form-supplier').locator('input')).toHaveValue('Iberdrola Clientes');
  await expect(shown(page).getByText(READING, { exact: true })).toHaveCount(0);
  await expect(shown(page).getByTestId('expense-readonly')).toHaveCount(0);
  expect(await page.evaluate(() => 'expenseReviewNotReloaded' in window)).toBe(true);
}

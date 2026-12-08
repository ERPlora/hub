// What the Expenses specs share: the documents they upload, and a screen captured whole at each size.
import { type BrowserContext, expect, type Page, type ViewportSize } from '@playwright/test';

import { capture } from './captures';
import { horizontalOverflow, shown } from './page-on-view';
import { settled } from './still';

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

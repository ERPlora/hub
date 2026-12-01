// The till as an Android tablet in landscape opens it in Chrome, for the specs that measure a window against the page:
// the page still as tall as without the address bar, which `underAddressBar` (screen.ts) then brings.
import type { Browser, BrowserContext, Page } from '@playwright/test';

import { A } from './helpers';
import { tillIn, type TILL_LANGUAGES } from './sale-helpers';
import { CHROME_LANDSCAPE } from './screen';

/** The till open in `till`'s language on the tablet in landscape, in its own context. */
export async function tillOnChromeTablet(
  browser: Browser,
  till: (typeof TILL_LANGUAGES)[number],
): Promise<{ context: BrowserContext; page: Page }> {
  const viewport = { width: CHROME_LANDSCAPE.width, height: CHROME_LANDSCAPE.withoutBar };
  const context = await browser.newContext({ baseURL: A, locale: till.locale, viewport });
  const page = await context.newPage();
  await tillIn(page, context, till.lang);
  return { context, page };
}

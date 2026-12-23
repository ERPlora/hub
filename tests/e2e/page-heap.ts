// The JavaScript a page holds, as Chrome's DevTools count it.
import type { Page } from '@playwright/test';

/** What `page` holds now, in MB. */
export async function heldMegabytes(page: Page): Promise<number> {
  const devtools = await page.context().newCDPSession(page);
  try {
    const { usedSize } = await devtools.send('Runtime.getHeapUsage');
    return Math.round(usedSize / 1e6);
  } finally {
    await devtools.detach();
  }
}

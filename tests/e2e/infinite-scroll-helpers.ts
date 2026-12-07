// A DataTable on a phone loads the next rows at the end of the page's scroll (Ionic's `ion-infinite-scroll`): there is
// no «Load more» button to press.
import type { Page } from '@playwright/test';

import { shown } from './page-on-view';

const infinite = (page: Page) => shown(page).locator('ion-infinite-scroll');

/** The table still asks for more at the end of its scroll: Ionic's infinite scroll is there and on. */
export async function loadsMore(page: Page): Promise<boolean> {
  if ((await infinite(page).count()) === 0) return false;
  return infinite(page)
    .first()
    .evaluate((el) => (el as HTMLElement & { disabled?: boolean }).disabled !== true);
}

/** Scrolls the page around the table to its bottom, as a person would: Ionic asks for the next rows. */
export async function scrollToEnd(page: Page): Promise<void> {
  await infinite(page)
    .first()
    .evaluate(async (el) => {
      // `ion-content` scrolls an element of its own. Ionic's `scrollToBottom` is not awaited: it can wait on an
      // animation that never ends while the rows grow.
      const content = el.closest<HTMLElement & { getScrollElement: () => Promise<HTMLElement> }>('ion-content');
      const scroller = await content?.getScrollElement();
      if (scroller) scroller.scrollTop = scroller.scrollHeight;
    });
}

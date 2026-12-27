// flow: FLOW-F10
// The card «When this happens…» of a new automation only opened on its words: a tap in its middle or near its right
// edge did nothing, while the card of a step opens wherever it is tapped. Now it opens wherever it is tapped, at
// every size.
import { expect, test } from '@playwright/test';

import { signedIn } from './flow-helpers';
import { shown, THREE_SIZES } from './page-on-view';

for (const size of THREE_SIZES) {
  test(`FLOW-F10 «When this happens…» opens wherever it is tapped (${size.label})`, async ({ browser }) => {
    const { context, page } = await signedIn(browser, '/flow/automations/new', size);
    try {
      const card = shown(page).locator('[data-node=trigger] .flow-card');
      const panel = shown(page).locator('[data-testid=flow-trigger-panel]');
      await expect(card).toBeVisible();
      const { width } = (await card.boundingBox())!;
      for (const x of [width / 2, width - 12]) {
        await card.click({ position: { x, y: 16 } });
        await expect(panel, `tapped at ${Math.round(x)} of ${Math.round(width)}`).toBeVisible();
        await card.click({ position: { x, y: 16 } });
        await expect(panel).toHaveCount(0);
      }
    } finally {
      await context.close();
    }
  });
}

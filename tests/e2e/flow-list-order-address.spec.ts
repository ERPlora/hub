// flow: FLOW-F02
// The order of «Tus automatizaciones», chosen in «Orden» or on the «Nombre» header, goes in the address and comes back
// on a reload. Seen in Spanish in a phone, a tablet and a desk. Its automations are named «E2E FlowOrder …».
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { choose, deleteFlowsNamed, manualFlow } from './flow-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { noHorizontalScroll } from './schedule-helpers';

const TAG = 'E2E FlowOrder';

test.beforeAll(() => deleteFlowsNamed(TAG));
test.afterAll(() => deleteFlowsNamed(TAG));

async function rowsAre(page: Page, names: string[]): Promise<void> {
  await expect(shown(page).locator('[data-testid=flow-list-row] strong')).toHaveText(names);
}

for (const viewport of THREE_SIZES) {
  test(`FLOW-F02 the order chosen comes back on a reload, at ${viewport.label}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const name = `${TAG} ${viewport.label} ${Date.now().toString(36)}`;
    const step = { id: 's1', kind: 'ask', title: `${name}?` };
    const { context, page } = await signedInSpanish(browser, viewport, '/flow/automations');
    const nameHeader = shown(page).locator('[data-testid=flow-list] th[data-column=name]');
    try {
      await manualFlow(context, `${name} A`, [step], []);
      await manualFlow(context, `${name} B`, [step], []);
      await shown(page).locator('[data-testid=flow-list-search] input').fill(name);
      await rowsAre(page, [`${name} B`, `${name} A`]);

      await choose(page, 'flow-list-sort', 'Nombre');
      await rowsAre(page, [`${name} A`, `${name} B`]);
      await expect(page).toHaveURL(/[?&]sort=name&dir=asc(&|$)/);
      await page.reload();
      await expect(shown(page).locator('[data-testid=flow-list-sort]')).toContainText('Nombre');
      await rowsAre(page, [`${name} A`, `${name} B`]);

      await nameHeader.locator('button').click();
      await rowsAre(page, [`${name} B`, `${name} A`]);
      await page.reload();
      await expect(nameHeader).toHaveAttribute('aria-sort', 'descending');
      await expect(shown(page).locator('[data-testid=flow-list-sort]')).toContainText('Nombre');
      await rowsAre(page, [`${name} B`, `${name} A`]);
      await noHorizontalScroll(page, viewport.label);
      await capture(page, `ui-363-flow-order-${viewport.label}`);
      await saveSessionForTheSweep(context);
    } finally {
      await context.close();
    }
  });
}

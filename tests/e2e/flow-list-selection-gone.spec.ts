// flow: FLOW-F03 FLOW-F07
// A ticked automation that is then deleted leaves the selection with it: before, the bar went on saying
// «1 seleccionado», and «Ponerla en pausa» answered that the automation does not exist. What is still in the list stays
// ticked and is paused. The selection is the shared table's (`@erplora/ui` DataTable).
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { confirmDialog, deleteFlowsNamed } from './flow-helpers';
import { automationsListed } from './flow-list-helpers';
import { saveSessionForTheSweep } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { noHorizontalScroll } from './schedule-helpers';
import { rowAction } from './service-helpers';

const TAG = 'E2E FlowGone';
const VIEWPORTS = FLEET_SIZES.map((size) => ({ ...size, label: `${size.width}x${size.height}` }));

test.beforeAll(() => deleteFlowsNamed(TAG));
test.afterAll(() => deleteFlowsNamed(TAG));

const rowOf = (page: Page, name: string) => shown(page).locator('[data-testid=flow-list-row]').filter({ hasText: name });

async function deleteFromItsRow(page: Page, name: string): Promise<void> {
  const id = await rowOf(page, name).getAttribute('data-id');
  await rowAction(page, 'flow-list', id!, 'delete');
  await confirmDialog(page, `¿Borrar «${name}»?`);
  await expect(rowOf(page, name)).toHaveCount(0);
}

for (const viewport of VIEWPORTS) {
  test(`FLOW-F07 a deleted automation is no longer selected, and the bar acts on the rest, at ${viewport.label}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { context, page, name } = await automationsListed(browser, viewport, { tag: TAG, suffixes: ['kept', 'gone'] });
    try {
      const count = shown(page).locator('.data-table__selection-bar strong');
      await rowOf(page, `${name} kept`).locator('ion-checkbox').click();
      await rowOf(page, `${name} gone`).locator('ion-checkbox').click();
      await expect(count).toHaveText('2 seleccionados');

      await deleteFromItsRow(page, `${name} gone`);
      await expect(count).toHaveText('1 seleccionado');
      await noHorizontalScroll(page, viewport.label);
      await capture(page, `flow-list-selection-gone-${viewport.label}`);

      psql(`update flow_flow set enabled = true where name = '${name} kept'`);
      await shown(page).locator('[data-testid=flow-list-bulk-pause]').click();
      await expect(count).toHaveCount(0);
      await expect.poll(() => psql(`select enabled from flow_flow where name = '${name} kept'`).trim()).toBe('f');

      await rowOf(page, `${name} kept`).locator('ion-checkbox').click();
      await expect(count).toHaveText('1 seleccionado');
      await saveSessionForTheSweep(context);
      await deleteFromItsRow(page, `${name} kept`);
      await expect(count).toHaveCount(0);
      await expect(shown(page).locator('[data-testid=flow-list-bulk-pause]')).toHaveCount(0);
      await capture(page, `flow-list-selection-none-${viewport.label}`);
    } finally {
      await context.close();
    }
  });
}

// flow: REPORTS-F14
// «Report period» with dates of its own («Custom»): «From» keeps from «Period» above it the gap the forms leave between
// two fields, as «To» keeps from «From», instead of sitting against it with its edge across the label (hub#4875). At the
// three sizes.
import { expect, type Locator, test } from '@playwright/test';

import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { testid } from './page-on-view';
import { localOwner } from './reports-local-auth';
import { capturedFitting, THREE_SIZES } from './screen';
import { A } from './stack';
import { untilStill } from './still';

const KEY = 'FIX-REPORTS-PERIOD-FROM-GAP';
/** The gap the forms leave between two fields: `ep-form-fields` of @erplora/ui. */
const FIELD_GAP = 14;

async function boxOf(field: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await field.boundingBox();
  expect(box).not.toBeNull();
  return box!;
}

for (const size of THREE_SIZES) {
  const at = `${size.width}x${size.height}`;
  test(`«From» keeps a field's gap from «Period» above it, at ${at}`, async ({ browser }) => {
    const { context, page } = await localOwner(browser, size);
    try {
      await saveSessionForTheSweep(context);
      const created = await api<{ id: string }>(context, A, 'POST', '/reports/reports', { sources: [{ key: 'sales', params: {} }] });
      expect(created.status).toBe(201);
      const dates = { id: created.data.id, period: 'custom', period_from: '2026-12-01', period_to: '2026-12-15' };
      expect((await api(context, A, 'POST', '/reports/reports/period', dates)).status).toBe(200);
      await page.goto(`${A}/reports/reports/${created.data.id}`);
      await testid(page, 'notebook-period').click();
      const picker = page.locator('ion-modal[data-testid="period-picker"]');
      await expect(picker.locator('[data-testid="period-to"]')).toBeVisible();
      await untilStill(page);

      const period = await boxOf(picker.locator('[data-testid="period-select"]'));
      const from = await boxOf(picker.locator('[data-testid="period-from"]'));
      const to = await boxOf(picker.locator('[data-testid="period-to"]'));
      expect(Math.round(from.y - (period.y + period.height)), '«Period» to «From»').toBe(FIELD_GAP);
      const fromTo = to.y > from.y ? to.y - (from.y + from.height) : to.x - (from.x + from.width);
      expect(Math.round(fromTo), '«From» to «To»').toBe(FIELD_GAP);
      await capturedFitting(page, `${KEY}-${at}`, at);
    } finally {
      await context.close();
    }
  });
}

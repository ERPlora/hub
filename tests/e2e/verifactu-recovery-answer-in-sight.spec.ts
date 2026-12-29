// What answers «Continue from this fingerprint» in VeriFactu › Recovery is in sight wherever the button is. The block is
// at the foot of the page, under the table of the AEAT's records, and a reason said at the top of the page looked like a
// button that did nothing. With a record of the chain still to go out the chain cannot be continued, and it says so
// right above the button. Nothing is sent anywhere: the record only waits.
// flow: VERIFACTU-F29
import { type BrowserContext, expect, test } from '@playwright/test';

import { capture } from './captures';
import { pickDay } from './date-time-fields';
import { api } from './hub-api';
import { cleanInvoices, ensureIssuer, issuedIds, snapshotSeries } from './invoice-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { ownerPage, REVIEW_SIZES } from './service-helpers';
import { A } from './stack';
import { settled } from './still';

const RUN = stamp();
const STARTED = new Date().toISOString();
const SIZES = REVIEW_SIZES.filter(({ label }) => ['1440x900', '820x1180', '375x667'].includes(label));

/** A ticket whose record waits in the chain, so the chain cannot be continued from another fingerprint. */
async function waitingRecord(context: BrowserContext): Promise<void> {
  const res = await api<{ id: string; verifactu_status: string | null }>(context, A, 'POST', '/invoice/invoices', {
    series_code: 'TICKET',
    lines: [{ description: `e2e VeriFactu recovery in sight ${RUN}`, quantity: '1', unit_price: 1000, tax_rate: '21' }],
  });
  expect(res.status, 'Invoicing issues the ticket').toBe(201);
  expect(res.data.verifactu_status, 'its record waits to go out').toBe('sealed');
  issuedIds.add(res.data.id);
}

test.beforeAll(async ({ browser }) => {
  const { context } = await ownerPage(browser, '/verifactu/records');
  snapshotSeries();
  await ensureIssuer(context);
  await waitingRecord(context);
  await saveSessionForTheSweep(context);
  await context.close();
});

test.afterAll(() => {
  try {
    psql(`delete from verifactu_event where created_at >= '${STARTED}'`);
  } finally {
    cleanInvoices();
  }
});

for (const size of SIZES) {
  test(`«Continue from this fingerprint» refused says why above it, in sight, at ${size.label}`, async ({ browser }) => {
    const { context, page } = await ownerPage(browser, '/verifactu/recovery', size);
    const view = shown(page);
    await expect(view.locator('[data-testid=verifactu-recovery-nif] input')).toHaveValue('B12345674');
    await view.locator('[data-testid=verifactu-recovery-hash] input').fill('A'.repeat(64));
    await view.locator('[data-testid=verifactu-recovery-invoice] input').fill(`OLD-${RUN}`);
    await pickDay(page, view.locator('[data-testid=verifactu-recovery-date]'), '2026-10-01');
    const press = view.locator('[data-testid=verifactu-recovery-manual]');
    await press.scrollIntoViewIfNeeded();
    await press.click();
    const ask = page.locator('ion-modal:not(.overlay-hidden)', { hasText: 'Continue the chain from an external fingerprint' });
    await ask.locator('ion-button', { hasText: 'Confirm recovery' }).click();
    await expect(ask).toBeHidden();

    const said = view.locator('[data-testid=verifactu-recovery-manual-result]');
    await expect(said).toHaveText('The pending records of this chain have to go out first.');
    await expect(said, 'the reason, in sight').toBeInViewport({ ratio: 0.95 });
    await settled(page);
    await expect(said, 'the reason, in sight once still').toBeInViewport({ ratio: 0.95 });
    await expect(press, 'the button pressed, whole right under it').toBeInViewport({ ratio: 0.95 });
    await capture(page, `verifactu-recovery-in-sight-${size.label}`);
    await context.close();
  });

  test(`«Continuar desde esta huella» pressed blank says under each field what is missing, at ${size.label}`, async ({ browser }) => {
    const { context, page } = await signedInSpanish(browser, size, '/verifactu/recovery');
    const view = shown(page);
    await expect(view.locator('[data-testid=verifactu-recovery-nif] input')).toHaveValue('B12345674');
    await view.locator('[data-testid=verifactu-recovery-manual]').click();
    const hash = view.locator('[data-testid=verifactu-recovery-hash]');
    await expect(hash).toContainText('La huella debe tener 64 caracteres hexadecimales');
    for (const field of ['invoice', 'date']) {
      await expect(view.locator(`[data-testid=verifactu-recovery-${field}]`)).toContainText('Rellena este campo.');
    }
    await settled(page);
    await expect(hash, 'the first one, in sight').toBeInViewport({ ratio: 0.95 });
    await capture(page, `verifactu-recovery-missing-es-${size.label}`);
    await context.close();
  });
}

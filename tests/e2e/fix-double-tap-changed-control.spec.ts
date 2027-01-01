// flow: SALE-F18 CASH_REGISTER-F08 CASH_REGISTER-F09
// A button that asks to be pressed again turns, on the first tap, into its own confirmation in the same place: the bin
// of a check in «Open checks» says «Tap again to delete — this voids the check», and «Close session» with something
// pending in the shift review says «Close anyway». A tablet repeats a tap about 0.15 s after the first, on the same
// spot, and many people double-click a button out of habit: the second press confirmed what nobody had read yet. By
// touch and by mouse, at each size, a double tap or a double click only arms the confirmation, and a press of its own
// after it still confirms.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap, doubleClick, touchTwice } from './click-landing';
import { cashRegisterAroundTheFile, closeLeftOpen, detailOf, LABEL, openByApi, sessionsReady } from './cash-register-flows-helpers';
import { api } from './hub-api';
import { dialog, fill } from './inventory-helpers';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { openTillCart, tillReady } from './sale-helpers';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { settled } from './still';

const KEY = 'FIX-HUB-3733-CHANGED-CONTROL';
const ARMED = /Tap again to delete — this voids the check|Toca otra vez para eliminar — anula la cuenta/;

cashRegisterAroundTheFile();

/** An open check of the run, empty, with `title`: its id. */
async function openCheck(context: BrowserContext, title: string): Promise<string> {
  const check = await api<{ id: string }>(context, A, 'POST', '/sale/orders', { label: `${LABEL} ${title}` });
  expect(check.status, JSON.stringify(check.data)).toBe(201);
  return check.data.id;
}

async function statusOf(context: BrowserContext, id: string): Promise<string | undefined> {
  const open = await api<{ rows: { id: string; status: string }[] }>(context, A, 'GET', '/sale/orders?status=open&limit=100');
  return open.data.rows.find((row) => row.id === id)?.status;
}

/** Two presses in a row that mean one, and then the press of its own of whoever read the confirmation. A mouse's own
 *  click right after a double click is not its repeat: the browser counts it apart. */
const GESTURES = [
  {
    name: 'double tap',
    key: '',
    twice: (page: Page, target: Locator) => touchTwice(page, target),
    again: async (page: Page, target: Locator) => {
      await afterADoubleTap(page);
      await target.tap();
    },
  },
  {
    name: 'mouse double click',
    key: '-mouse',
    twice: (page: Page, target: Locator) => doubleClick(page, target),
    again: (_page: Page, target: Locator) => target.click(),
  },
];

/** «Open checks» of the till, open. */
async function openChecks(page: Page): Promise<void> {
  await page.reload();
  await tillReady(page);
  await openTillCart(page);
  await shown(page).locator('[data-testid=pos-open-checks]').click();
  await shown(page).locator('[data-testid=pos-checks]').waitFor({ state: 'visible' });
}

for (const size of FLEET_SIZES) {
  const at = `${size.width}x${size.height}`;

  test.describe(at, () => {
    test.use({ hasTouch: true, viewport: size });

    for (const gesture of GESTURES) {
      test(`SALE-F18: a ${gesture.name} on the bin of an open check arms it and voids nothing (${at})`, async ({ page, context }) => {
        await login(page, A, '/sale/pos');
        const id = await openCheck(context, `bin${gesture.key} ${at}`);
        await openChecks(page);
        const bin = shown(page).locator(`[data-testid=pos-parked-${id}-delete]`);

        await gesture.twice(page, bin);
        await settled(page);
        await capture(page, `${KEY}${gesture.key}-armed-${at}`);

        await expect(shown(page).locator(`[data-testid=pos-parked-${id}-confirm]`)).toHaveText(ARMED);
        expect(await statusOf(context, id), `the ${gesture.name} voided the check`).toBe('open');

        await gesture.again(page, bin);
        await expect(shown(page).locator(`[data-testid=pos-parked-${id}]`)).toHaveCount(0);
        expect(await statusOf(context, id)).toBeUndefined();
      });

      test(`CASH_REGISTER-F08, F09: a ${gesture.name} on «Close session» with something pending warns and closes nothing (${at})`, async ({ page, context }) => {
        await login(page, A, '/cash_register/sessions');
        await closeLeftOpen(context);
        const id = await openByApi(context, 10000);
        await openCheck(context, `left open${gesture.key} ${at}`);
        await page.reload();
        await sessionsReady(page);
        await rowAction(page, 'cash-register-sessions', id, 'close');
        const close = dialog(page, 'cash-register-close');
        await expect(close.locator('[data-testid=cash-register-review]')).toBeVisible();
        await fill(close, 'cash-register-close-counted', '100');
        const submit = close.locator('[data-testid=cash-register-close-submit]');

        await gesture.twice(page, submit);
        await settled(page);
        await capture(page, `${KEY}${gesture.key}-close-anyway-${at}`);

        await expect(close.locator('[data-testid=cash-register-review-confirm]')).toBeVisible();
        await expect(submit).toHaveText(/Close anyway|Cerrar de todos modos/);
        expect((await detailOf(context, id)).status, `the ${gesture.name} closed the drawer`).toBe('open');

        await gesture.again(page, submit);
        await expect(close).toBeHidden();
        expect((await detailOf(context, id)).status).toBe('closed');
      });
    }
  });
}

// A line sold by weight whose boxes change after it was weighed, in the three viewports (390, 834 and 1440 wide), as
// the owner of `a`, in Spanish: two boxes of pork loin weighed at 9,12 kg in «Entregar y facturar», the window left with
// «Descartar cambios», and two more boxes put on the line. The line is an estimate again («≈»), «Pesar» comes with its
// «Kilos reales» empty and asks for them, and the invoice goes by the kilos of the four boxes, never by those of two.
// Every row carries the run's tag; the orders and the invoices go away after the file.
// flow: SALES_ORDER-F07 SALES_ORDER-F04
import { expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { THREE_SIZES } from './page-on-view';
import { hook, invoicingOrders, orderPanel, pickBar, savedOrderOf, searchTheRun, shopFor, snapOrder, typeBoxesOf } from './sales-order-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';
import { askedQuestion } from './unsaved-back-helpers';

invoicingOrders();

const deliverWindow = (page: Page) => page.locator('ion-modal[data-testid=sales-order-deliver-modal]:not(.overlay-hidden)');

for (const { label: width, ...viewport } of THREE_SIZES) {
  test(`a weighed line whose boxes change is weighed again before it is invoiced, at ${width}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await signedInSpanish(browser, { ...viewport }, '/sales_order/new');
    await saveSessionForTheSweep(context);
    const shop = await shopFor(context, `rw-${width}-${Date.now().toString(36)}`);
    await page.goto(`${A}/sales_order/new`);
    await pickBar(page, shop);
    await searchTheRun(page, shop);
    await typeBoxesOf(page, shop.loin.id, 2);

    const panel = await orderPanel(page);
    await hook(panel, 'sales-order-deliver').click();
    const weighing = deliverWindow(page);
    const kilos = hook(weighing, `sales-order-weigh-${shop.loin.id}-kilos`).locator('input');
    await kilos.fill('9,12');
    await hook(weighing, 'sales-order-deliver-modal-submit').click();
    await expect(weighing.getByRole('button', { name: 'Efectivo' })).toBeVisible();
    const asked = await askedQuestion(page, () => page.keyboard.press('Escape'));
    await asked.locator('.ep-form-modal__submit').click();
    await expect(deliverWindow(page)).toHaveCount(0);

    const line = hook(panel, `sales-order-line-${shop.loin.id}`);
    await expect(line.locator('.order-lines__amount')).not.toContainText('≈');
    for (let box = 0; box < 2; box++) await hook(panel, `sales-order-line-${shop.loin.id}-quantity-plus`).click();
    await expect(line.locator('.order-lines__amount')).toContainText('≈');

    await hook(panel, 'sales-order-deliver').click();
    const again = deliverWindow(page);
    await expect(hook(again, `sales-order-weigh-${shop.loin.id}-kilos`).locator('input')).toHaveValue('');
    await hook(again, 'sales-order-deliver-modal-submit').click();
    await expect(hook(again, 'sales-order-weigh-missing')).toBeVisible();
    await snapOrder(page, `F07-reweigh-${width}`);
    await hook(again, `sales-order-weigh-${shop.loin.id}-kilos`).locator('input').fill('18,40');
    await hook(again, 'sales-order-deliver-modal-submit').click();
    await again.getByRole('button', { name: 'Efectivo' }).click();
    await hook(again, 'sales-order-deliver-modal-submit').click();
    await expect(toastSaying(page, /Factura .+ emitida/)).toBeVisible();

    const order = await savedOrderOf<{ invoice_id: string; lines: { boxes: number; kilos: string }[] }>(context, shop.bar.name);
    const invoice = await api<{ lines: { quantity: string }[] }>(context, A, 'GET', `/invoice/invoices/detail?invoice_id=${order.invoice_id}`);
    expect([order.lines.map((each) => [each.boxes, each.kilos]), invoice.data.lines.map((each) => each.quantity)]).toEqual([[[4, '18.400']], ['18.400']]);
    await context.close();
  });
}

// The «Charge» sheet of the till, for the specs that split a payment on it.
import { type Browser, type Locator, type Page } from '@playwright/test';

import { api } from './hub-api';
import { createProduct, presentedDialog, type Product } from './inventory-helpers';
import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';

/** A drink of the run to charge (`price` in cents), and the id of the business's card method. */
export async function drinkAndCard(browser: Browser, fields: { name: string; sku: string; price: number }): Promise<{ product: Product; card: string }> {
  const context = await browser.newContext({ baseURL: A });
  try {
    const page = await context.newPage();
    await login(page, A, '/sale/pos');
    const product = await createProduct(context, { ...fields, tax_category_key: 'restaurant.drink' });
    const methods = await api<{ rows: { id: string; type: string }[] }>(context, A, 'GET', '/sale/payment_methods');
    return { product, card: methods.data.rows.find((row) => row.type === 'card')!.id };
  } finally {
    await context.close();
  }
}

/** «Charge» pressed: its sheet, once Ionic has presented it (a tap outside before that does nothing). */
export const chargeSheet = (page: Page): Promise<Locator> =>
  presentedDialog(page, 'sale-checkout-modal', () => shown(page).locator('[data-testid=pos-charge]').click());

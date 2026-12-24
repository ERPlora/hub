// flow: CUSTOMER-F04 · hub#4129 — a customer's card with the name emptied: «Save», at the bottom of a long form, stayed
// grey without a word. It marks the name, brings it into view and saves nothing.
import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { capture } from './captures';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { WINDOW_SIZES } from './screen';
import { A } from './stack';

const NAME = 'E2E Blank name';

test.afterAll(() => {
  psql(`delete from customer_customer where name like '${NAME}%'`);
});

for (const size of WINDOW_SIZES) {
  test(`CUSTOMER-F04 ${size.label}: «Save» with the name emptied marks it, in view, and saves nothing`, async ({ page, context }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/customer/customers');
    const made = await api<{ id: string }>(context, A, 'POST', '/customer/customers', { name: `${NAME} ${size.label}` });
    await page.goto(`${A}/customer/customers/${made.data.id}`);
    await shown(page).locator('[data-testid=customer-detail-edit]').click();
    const form = shown(page).locator('[data-testid=customer-edit-form]');
    const name = form.locator('[data-testid=customer-form-name]');
    await name.locator('input').fill('');
    const save = form.locator('[data-testid=customer-edit-save]');
    await save.scrollIntoViewIfNeeded();
    // Upright, a tablet shows the whole form at once.
    if (size.height < 1000) await expect(name.locator('input')).not.toBeInViewport();

    await save.click();

    await expect(name.getByText('Fill in this field.')).toBeInViewport({ ratio: 1 });
    await capture(page, `customer-card-missing-name-${size.label}`);
    await expect(form).toBeVisible();
    expect(psql(`select name from customer_customer where id = '${made.data.id}'`).trim()).toBe(`${NAME} ${size.label}`);

    await name.locator('input').fill(`${NAME} ${size.label} again`);
    await expect(name.getByText('Fill in this field.')).toHaveCount(0);
    await save.click();
    await expect(form).toBeHidden();
  });
}

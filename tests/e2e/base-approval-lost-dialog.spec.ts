// flow: BASE-F84 — after a deploy the page still asks for the old file of «An approval is needed», which the server no
// longer has: the screen said its own action had failed, on every try, until the page was reloaded by hand. Here the
// server stops serving that file once, as after a deploy, while the employee merges a duplicate customer card (an action
// a manager approves, CUSTOMER-F13): the page must load again by itself, and the next try opens the dialog.
import { expect, type Page, test } from '@playwright/test';

import { approvalDialog, type Side } from './approval-helpers';
import { capture } from './captures';
import { cleanUp, createCard, e2eName, pickToMerge, spanishMobile } from './customer-helpers';
import { fileOf, gone, markDocument, sameDocument } from './gone-files';
import { login } from './login';
import { FLEET_SIZES } from './page-on-view';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';

test.describe.configure({ mode: 'serial' });

let owner: Side;
let employee: Side;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  owner = { context, page: await context.newPage() };
  await login(owner.page, A, '/customer/customers');
  const shop = await browser.newContext({ baseURL: A });
  employee = { context: shop, page: await shop.newPage() };
  await login(employee.page, A, '/customer/customers', EMPLOYEE);
});

test.afterAll(async () => {
  cleanUp();
  await employee?.context.close();
  await owner?.context.close();
});

/** On a card's page, asks to merge `duplicate` into it: the action that needs a manager's approval. */
async function askToMerge(page: Page, duplicate: { id: string; name: string }): Promise<void> {
  const panel = await pickToMerge(page, duplicate);
  await panel.locator('[data-testid=customer-merge-submit]').click();
}

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;

  test(`BASE-F84: after a deploy, «An approval is needed» whose file is gone loads the page again, and the next try opens it, at ${label}`, async () => {
    const { page } = employee;
    await page.setViewportSize(size);
    const stays = await createCard(owner.context, { name: e2eName('lost dialog stays'), phone: spanishMobile() });
    const duplicate = await createCard(owner.context, { name: e2eName('lost dialog twin'), phone: spanishMobile() });
    await page.goto(`${A}/customer/customers/${stays.id}`);
    await markDocument(page);
    const { refused } = await gone(page, fileOf('ApprovalDialog'));

    const reloaded = page.waitForEvent('load');
    await askToMerge(page, duplicate);
    await reloaded;
    expect(await sameDocument(page), 'the page loads again by itself').toBe(false);
    expect(refused()).toBe(1);
    await expect(page).toHaveURL(`${A}/customer/customers/${stays.id}`);

    await askToMerge(page, duplicate);
    const dialog = approvalDialog(page);
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId('approval-action')).toHaveText(/^(Approving: Merge two customer cards|Se aprueba: Fusionar dos fichas de cliente)$/);
    await capture(page, `base-approval-lost-dialog-opens-after-reload-${label}`);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
}

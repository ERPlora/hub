// flow: EMAIL_INBOX-F28
// Scheduling a new email with «Pick date and time», in a hidden Chrome against the run's fake mail servers
// (email-inbox-helpers.ts): its page closes, the notice says when it leaves and nothing asks to discard changes, since
// there is nothing left unsaved, in the three sizes; nor when a conversation whose reply was scheduled the same way
// closes because its account is no longer the employee's. In Spanish.
import { expect, type Page, test } from '@playwright/test';

import { pickTime } from './date-time-fields';
import { employeeSees, INBOX_SIZES as SIZES, inboxWithCustomerEmail, openContact, ownerAt, writeReply } from './email-inbox-helpers';
import { signedInSpanish } from './login';
import { testid } from './page-on-view';
import { EMPLOYEE } from './saas-sign-in';
import { capturedAtSizes } from './service-helpers';

const RUN = Date.now();
const DIALOG = 'email-inbox-composer-later-dialog';

inboxWithCustomerEmail('citas@salon.example', {
  from: `Lucía Ferrer <lucia.${RUN}@cliente.example>`,
  subject: `Cena ${RUN}`,
  messageId: `cena-${RUN}@cliente.example`,
  text: '¿Tenéis sitio el viernes?',
});

/** Schedules what the composer holds for tomorrow at 10:30, picked in «Send later». */
async function scheduleAtHalfPastTen(page: Page): Promise<void> {
  await testid(page, 'email-inbox-composer-later').click();
  await page.getByTestId('email-inbox-composer-later-pick').click();
  await pickTime(page, page.getByTestId(`${DIALOG}-at-time`), '10:30');
  await page.getByTestId(`${DIALOG}-submit`).click();
  await expect(page.getByTestId('toast').filter({ hasText: 'Programado para el' }).first()).toContainText('10:30');
}

/** The question came once what held the window had gone, within its closing. */
async function nothingAsked(page: Page): Promise<void> {
  await page.waitForTimeout(1_000);
  await expect(page.locator('.ep-confirm-dialog:visible')).toHaveCount(0);
}

for (const size of SIZES) {
  test(`a new email scheduled for another day closes without a question, at ${size.label}`, async ({ browser }) => {
    const { page } = await ownerAt(browser);
    await page.setViewportSize(size);
    await testid(page, 'email-inbox-primary-action').click();
    const to = testid(page, 'email-inbox-composer-to-input');
    await to.fill('comercial@distribuciones.example');
    await to.press('Enter');
    await testid(page, 'email-inbox-composer-subject').locator('input').fill(`Pedido ${size.label}`);
    await testid(page, 'email-inbox-composer-text').locator('textarea').fill('Os paso el pedido de la semana.');
    await scheduleAtHalfPastTen(page);
    await expect(testid(page, 'email-inbox-compose')).toHaveCount(0);
    await nothingAsked(page);
    await capturedAtSizes(page, 'email-inbox-scheduled-new-closed', [size], () => expect(testid(page, 'email-inbox-order')).toBeVisible());
  });
}

test('a conversation whose reply was scheduled closes without a question when the employee loses the account', async ({ browser }) => {
  const owner = await ownerAt(browser);
  const employee = await signedInSpanish(browser, { width: 1440, height: 900 }, '/email_inbox/inbox', EMPLOYEE);
  try {
    await employeeSees(owner.context);
    await openContact(employee.page, 'Lucía');
    await writeReply(employee.page, 'Sí, el viernes tenemos sitio.');
    await scheduleAtHalfPastTen(employee.page);
    await nothingAsked(employee.page);
    await employeeSees(owner.context, false);
    await expect(testid(employee.page, 'email-inbox-composer')).toHaveCount(0);
    await nothingAsked(employee.page);
  } finally {
    await employee.context.close();
  }
});

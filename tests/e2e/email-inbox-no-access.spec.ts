// flow: EMAIL_INBOX-F09
// An employee left without access to every email account of the business, in a hidden Chrome against the run's fake
// mail servers (email-inbox-helpers.ts): their inbox reads «No tienes acceso a ninguna cuenta de correo.», with no way to
// Settings, and a link to a conversation of that account says «No tienes acceso a esta cuenta de correo.» on the whole
// page, closing to the inbox again. Each screen captured in the three sizes, in Spanish.
import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { EMPLOYEE } from './saas-sign-in';
import { capturedAtSizes } from './service-helpers';
import { A } from './stack';
import { employeeSees, inboxWithCustomerEmail, ownerAt } from './email-inbox-helpers';

const ACCOUNT = 'citas@salon.example';
const RUN = Date.now();

inboxWithCustomerEmail(ACCOUNT, {
  from: 'Carmen Ruiz <carmen@correo.example>',
  subject: `Cambiar mi cita ${RUN}`,
  messageId: `cita-${RUN}@correo.example`,
  text: '¿Podría pasar la cita del viernes al sábado?',
});

test('an employee with no access to any account reads that, and a link to one of its conversations says so', async ({ browser }) => {
  const owner = await ownerAt(browser);
  await employeeSees(owner.context, false);
  const listed = await api<{ rows: { id: string }[] }>(owner.context, A, 'GET', `/email_inbox/conversations?search=${RUN}`);
  expect(listed.data.rows, 'the customer’s email was read').toHaveLength(1);
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/email_inbox/inbox', EMPLOYEE);
  await saveSessionForTheSweep(context);
  try {
    const none = shown(page).locator('[data-testid=email-inbox-no-access]');
    await capturedAtSizes(page, 'email-inbox-employee-no-access', THREE_SIZES, async () => {
      await expect(none).toContainText('No tienes acceso a ninguna cuenta de correo.');
      await expect(none.locator('[data-testid=email-inbox-no-access-settings]')).toHaveCount(0);
    });

    await page.goto(`/email_inbox/inbox?conversation=${listed.data.rows[0].id}`);
    const pane = shown(page).locator('[data-testid=email-inbox-conversation]');
    const refused = pane.locator('[data-testid=email-inbox-conversation-no-access]');
    await capturedAtSizes(page, 'email-inbox-employee-link-no-access', THREE_SIZES, async () => {
      await expect(refused).toContainText('No tienes acceso a esta cuenta de correo.');
      await expect(shown(page).locator('[data-testid=email-inbox-no-access]')).toHaveCount(0);
    });
    await pane.locator('[data-testid=email-inbox-conversation-close]').click();
    await expect(none).toContainText('No tienes acceso a ninguna cuenta de correo.');
  } finally {
    await context.close();
  }
});

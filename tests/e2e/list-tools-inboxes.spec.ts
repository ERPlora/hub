// flow: BASE-F138 WHATSAPP_INBOX-F03 EMAIL_INBOX-F09 EMAIL_INBOX-F11
// «Download» of the two inboxes' lists against the stack, in Spanish: the WhatsApp conversation and the email of this
// run, searched down to them, come down in Excel, PDF and CSV, the Excel read back with the table's headers and the
// status in words. Filtered by «Asignada a», the PDF of the email inbox says the option by its name in its heading,
// never its code. The files stay in DT_TOOLBAR_SHOTS (`list-files.ts`).
import { expect, type Page, test } from '@playwright/test';

import { allDelivered, deliver, eachSpecOwnsTheInbox, ownerAt, rawEmail, readMailboxes } from './email-inbox-helpers';
import { readPdf } from './invoice-helpers';
import { listInEveryFormat } from './list-files';
import { downloadFrom } from './list-tools-helpers';
import { shown, testid } from './page-on-view';
import { stamp } from './sale-helpers';
import { cleanUp, e2ePhone, keepPhoto, pushChannel, receive, restorePhoto } from './whatsapp-helpers';

const ACCOUNT = 'citas@salon.example';
const RUN = stamp();

eachSpecOwnsTheInbox({ connect: ACCOUNT, read: true });

test.beforeAll(() => {
  keepPhoto();
  // `a` with its number connected, as erplora.com tells it: without one the WhatsApp inbox shows no list.
  pushChannel({ status: 'connected' });
});

test.afterAll(() => {
  cleanUp();
  restorePhoto();
});

/** The table `table` searched for `words`, until it shows `rows` rows. */
async function searched(page: Page, table: string, words: string, rows: number): Promise<void> {
  await testid(page, `${table}-search`).locator('input').fill(words);
  await expect(page.locator(`[data-testid="${table}-row"]:visible`)).toHaveCount(rows);
}

/** The email inbox filtered by «Asignada a» `option`, picked by its name in the filter's search. */
async function assignedTo(page: Page, option: string): Promise<void> {
  await shown(page).locator('[data-testid=email-inbox-filters-toggle]').click();
  await page.locator('[data-testid=email-inbox-filter-assigned-search]:visible').click();
  await page.locator('[data-testid=email-inbox-filter-assigned-option]:visible', { hasText: option }).click();
  await page.locator('[data-testid=email-inbox-filters-apply]:visible').click();
  await expect(page.locator('[data-testid=email-inbox-filters-apply]:visible')).toHaveCount(0);
}

test('WHATSAPP_INBOX-F03 — the conversations, searched, come down with their headers and status in Spanish', async ({ browser }) => {
  const contact = `Descarga ${RUN}`;
  const phone = e2ePhone();
  receive(phone, 'Hola, ¿tenéis hueco el sábado?', contact);
  const { page } = await ownerAt(browser, '/whatsapp_inbox/inbox');
  await searched(page, 'whatsapp-inbox', contact, 1);
  const [headers, ...rows] = (await listInEveryFormat(page, 'whatsapp-inbox', 'whatsapp')).sheet;
  expect(headers).toEqual(['Contacto', 'Teléfono', 'Estado', 'Asignada a', 'Sin leer', 'Último mensaje']);
  expect(rows).toHaveLength(1);
  expect(rows[0].slice(0, 5)).toEqual([contact, phone, 'Abierta', null, 1]);
  expect(rows[0][5]).toBeInstanceOf(Date);
});

test('EMAIL_INBOX-F09 — the conversations, searched, come down with their headers and status in Spanish', async ({ browser }) => {
  const subject = `Presupuesto de boda ${RUN}`;
  deliver(
    ACCOUNT,
    rawEmail({ from: `Lucía Descarga <lucia.${RUN}@correo.example>`, to: ACCOUNT, subject, messageId: `boda-${RUN}@correo.example`, text: '¿Me pasáis precio?' }),
  );
  await expect.poll(() => allDelivered(), { message: 'the fake mailbox took the email' }).toBe(true);
  readMailboxes();
  const { page } = await ownerAt(browser);
  await searched(page, 'email-inbox', RUN, 1);
  const [headers, ...rows] = (await listInEveryFormat(page, 'email-inbox', 'correo')).sheet;
  expect(headers).toEqual(['Contacto', 'Asunto', 'Cuenta', 'Asignada a', 'Estado', 'Último correo']);
  expect(rows).toHaveLength(1);
  expect(rows[0].slice(0, 5)).toEqual(['Lucía Descarga', subject, ACCOUNT, null, 'Abierta']);
  expect(rows[0][5]).toBeInstanceOf(Date);

  // EMAIL_INBOX-F11: the PDF's heading names the filter as the list does, «Sin asignar», never «none».
  await assignedTo(page, 'Sin asignar');
  await expect(page.locator('[data-testid="email-inbox-row"]:visible')).toHaveCount(1);
  const pdf = await readPdf(downloadFrom(page, 'email-inbox', 'pdf'));
  expect(pdf.words).toContain('Asignada a: Sin asignar');
  expect(pdf.words).not.toContain('Asignada a: none');
});

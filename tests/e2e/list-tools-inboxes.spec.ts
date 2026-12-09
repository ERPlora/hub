// flow: BASE-F138 WHATSAPP_INBOX-F03 EMAIL_INBOX-F09
// «Download» of the two inboxes' lists against the stack: the WhatsApp conversations and the emails of this run,
// searched down to them, come down in Excel, PDF and CSV, the Excel with the table's headers in Spanish and their status
// in words. The files are kept in `LIST_FILES` (`list-tools-helpers.ts`) to be opened by hand.
import { expect, test } from '@playwright/test';

import { allDelivered, deliver, eachSpecOwnsTheInbox, ownerAt, rawEmail, readMailboxes } from './email-inbox-helpers';
import { listInEveryFormat, searchedList } from './list-files';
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

test('WHATSAPP_INBOX-F03 — the conversations, searched, come down with their headers and status in Spanish', async ({ browser }) => {
  const contact = `Descarga ${RUN}`;
  const phone = e2ePhone();
  receive(phone, 'Hola, ¿tenéis hueco el sábado?', contact);
  const { page } = await ownerAt(browser, '/whatsapp_inbox/inbox');
  await searchedList(page, 'whatsapp-inbox', contact, 1);
  const [headers, ...rows] = await listInEveryFormat(page, 'whatsapp-inbox', 'whatsapp', 1);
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
  await searchedList(page, 'email-inbox', RUN, 1);
  const [headers, ...rows] = await listInEveryFormat(page, 'email-inbox', 'correo', 1);
  expect(headers).toEqual(['Contacto', 'Asunto', 'Cuenta', 'Asignada a', 'Estado', 'Último correo']);
  expect(rows).toHaveLength(1);
  expect(rows[0].slice(0, 5)).toEqual(['Lucía Descarga', subject, ACCOUNT, null, 'Abierta']);
  expect(rows[0][5]).toBeInstanceOf(Date);
});

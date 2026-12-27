// flow: EMAIL_INBOX-F17
// The answer of «Añadir nota» lost on its way in Chrome, the connection cut after the server kept the note: the composer
// says that it could not be confirmed, with the note still written, and pressing again leaves one note in the thread.
// Against the run's fake mail servers (email-inbox-helpers.ts).
import { expect, test } from '@playwright/test';

import { inboxWithCustomerEmail, openContact, openedConversation, ownerAt, replyComposer } from './email-inbox-helpers';
import { pressedTwice } from './lost-answer';
import { psql } from './psql';

const RUN = Date.now();
const NOTE = `Llamarla después de las cinco ${RUN}`;

inboxWithCustomerEmail('citas@salon.example', {
  from: `Lucía Corte <lucia.${RUN}@cliente.example>`,
  subject: `Cena ${RUN}`,
  messageId: `nota-${RUN}@cliente.example`,
  text: '¿Tenéis sitio el viernes?',
});

test('EMAIL_INBOX-F17: «Añadir nota» after a lost answer adds the note once', async ({ browser }) => {
  const { page } = await ownerAt(browser);
  await openContact(page, 'Lucía Corte');
  const composer = replyComposer(page);
  await composer.locator('[data-testid=email-inbox-composer-invite]').click();
  await composer.locator('[data-testid=email-inbox-composer-mode]').click();
  await page.getByTestId('email-inbox-composer-mode-note').click();
  const text = composer.locator('[data-testid=email-inbox-composer-note] textarea');
  await text.fill(NOTE);
  const added = openedConversation(page).locator('[data-testid^=email-inbox-note-]', { hasText: NOTE });
  await pressedTwice(
    page,
    {
      submit: composer.locator('[data-testid=email-inbox-composer-add-note]'),
      notice: composer.locator('[data-testid=email-inbox-composer-note-error]'),
      scrolls: true,
      // The note reaches the thread on its own and moves the composer down.
      settled: () => expect(added).toHaveCount(1),
    },
    {
      path: '/email_inbox/notes',
      status: 201,
      said: 'No hemos podido confirmar si la nota se añadió. Si vuelves a añadirla no se duplicará.',
      capture: 'email-note',
    },
  );
  await expect(added).toHaveCount(1);
  expect(psql(`select count(*) from email_inbox_note where text = '${NOTE}'`)).toBe('1');
});

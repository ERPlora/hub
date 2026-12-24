// flow: EMAIL_INBOX-F31 EMAIL_INBOX-F32 EMAIL_INBOX-F33 EMAIL_INBOX-F34
// Reply all, Bcc, forward and moving an email to a conversation of its own, in a hidden Chrome against the run's fake
// mail servers (email-inbox-helpers.ts): a customer writes with someone else in copy; «Reply all» copies them, without
// the account itself, and a Bcc leaves in nobody's headers while the thread shows it; her email with a PDF is
// forwarded to the accountancy firm in a new conversation, its PDF brought from the mailbox; her second email, about
// another matter, moves to a conversation of its own, «Undo» puts it back, and it moves again. The assistant writing
// in a reply to all, and two replies to all one after the other, leave with Jorge in copy; a reply already written
// stays when «Reply all» opens it again, also from a forward, and the person goes to another conversation. Each screen
// captured at 1280, 820 and 390, in Spanish.
import { expect, type Page, test } from '@playwright/test';

import { panel } from './assistant-panel';
import { asks, call, lastHeard, playedTurn, says } from './played-turn';

import { capturedAtSizes } from './service-helpers';
import {
  allDelivered,
  deliver,
  headerOf,
  INBOX_SIZES as SIZES,
  inboxWithCustomerEmail,
  openContact,
  openedConversation as opened,
  ownerAt,
  rawEmail,
  readMailboxes,
  replyComposer as composer,
  replyText as text,
  sentEmails,
  writeReply,
} from './email-inbox-helpers';

const ACCOUNT = 'citas@salon.example';
const RUN = Date.now();
const LUCIA = `lucia.${RUN}@cliente.example`;
const JORGE = `jorge.${RUN}@estudio.example`;
const SUBJECT = `Cena de empresa ${RUN}`;
const FIRST = `cena-${RUN}@cliente.example`;

inboxWithCustomerEmail(ACCOUNT, { from: `Lucía Ferrer <${LUCIA}>`, subject: SUBJECT, messageId: FIRST, text: '¿Tenéis sitio para 12 el sábado?' });

/** Lucía writes again in her thread, with Jorge in copy, a PDF and another matter. */
test.beforeAll(async () => {
  const raw = rawEmail({
    from: `Lucía Ferrer <${LUCIA}>`,
    to: ACCOUNT,
    subject: `Re: ${SUBJECT}`,
    text: 'Otra cosa: el viernes 8 de enero queremos repetir con otro equipo.',
    messageId: `otra-${RUN}@cliente.example`,
    inReplyTo: FIRST,
    headers: { Cc: `Jorge Vidal <${JORGE}>` },
    pdf: 'datos-facturacion.pdf',
  });
  deliver(ACCOUNT, raw);
  await expect.poll(() => allDelivered(), { message: 'the fake mailbox took the email' }).toBe(true);
  readMailboxes();
});

const lastMessage = (page: Page) => opened(page).locator('[data-testid=email-inbox-message]').last();

/** Lucía's email about another matter, opened when the thread folds it. */
async function otherMatter(page: Page) {
  const found = opened(page).locator('[data-testid=email-inbox-message]', { hasText: 'Otra cosa' }).first();
  await expect(found).toBeVisible();
  const summary = found.locator('[data-testid=email-inbox-message-summary]');
  if (await summary.isVisible()) await summary.click();
  await expect(found.locator('[data-testid=email-inbox-message-reply]')).toBeVisible();
  return found;
}
const sentWith = (needle: string) => sentEmails().filter((raw) => raw.includes(needle));

/** Lucía's conversation open with «Reply all» pressed on her email about another matter, Jorge in Cc; its Cc. */
async function replyingAllToLucia(page: Page) {
  await openContact(page, 'Lucía');
  await (await otherMatter(page)).locator('[data-testid=email-inbox-message-reply-all]').click();
  const cc = composer(page).locator('[data-testid=email-inbox-composer-cc-chips]');
  await expect(cc).toContainText('Jorge Vidal', { timeout: 15_000 });
  return cc;
}

test('«Reply all» copies everyone else, and a Bcc leaves in nobody’s headers while the thread shows it', async ({ browser }) => {
  const { page } = await ownerAt(browser);
  await openContact(page, 'Lucía');
  await lastMessage(page).locator('[data-testid=email-inbox-message-reply-all]').click();
  const cc = composer(page).locator('[data-testid=email-inbox-composer-cc-chips]');
  await expect(cc).toContainText('Jorge Vidal', { timeout: 15_000 });
  await expect(composer(page).locator('[data-testid=email-inbox-composer-mode]')).toContainText('Responder a todos');
  await composer(page).locator('[data-testid=email-inbox-composer-bcc-toggle]').click();
  const bcc = composer(page).locator('[data-testid=email-inbox-composer-bcc-chips-input]');
  await bcc.fill(`jefa.${RUN}@salon.example`);
  await bcc.press('Enter');
  await text(page).fill('Hola, Lucía:\n\nEl viernes 8 de enero tenemos sitio.');
  await capturedAtSizes(page, 'email-inbox-reply-all', SIZES, async () => {
    await composer(page).scrollIntoViewIfNeeded();
    await expect(cc).toBeVisible();
  });
  await composer(page).locator('[data-testid=email-inbox-composer-send]').click();
  await expect.poll(() => sentWith('El viernes 8 de enero tenemos sitio').length, { timeout: 60_000 }).toBe(1);
  const [sent] = sentWith('El viernes 8 de enero tenemos sitio');
  expect(headerOf(sent, 'Cc')).toContain(JORGE);
  expect(headerOf(sent, 'Cc')).not.toContain(ACCOUNT);
  expect(headerOf(sent, 'Bcc'), 'nobody reads the Bcc').toBe('');
  const out = lastMessage(page);
  await expect(out.locator('[data-testid=email-inbox-message-bcc]')).toContainText(`jefa.${RUN}@salon.example`, { timeout: 30_000 });
  await capturedAtSizes(page, 'email-inbox-sent-bcc', SIZES, () => expect(out.locator('[data-testid=email-inbox-message-bcc]')).toBeVisible());
});

/** Sends the reply in the composer and waits until the fake SMTP server took it; what it took. */
async function sentReply(page: Page, words: string): Promise<string> {
  await composer(page).locator('[data-testid=email-inbox-composer-send]').click();
  await expect.poll(() => sentWith(words).length, { timeout: 60_000 }).toBe(1);
  return sentWith(words)[0];
}

test('the assistant writes in a reply to all, which leaves with Jorge in copy', async ({ browser }) => {
  const { page } = await ownerAt(browser);
  const turn = playedTurn(page);
  const cc = await replyingAllToLucia(page);
  await composer(page).locator('[data-testid=email-inbox-composer-assistant]').click();
  await expect(panel(page)).toHaveAttribute('data-open', 'true');
  const words = `Os esperamos a los dos el viernes 8. ${RUN}`;
  turn.script.push(
    asks(call('r1', 'email_composer_read', {})),
    (body) => asks(call('w1', 'email_composer_write', { version: (lastHeard(body) as { version: string }).version, text: words })),
    says('Te lo he dejado en el redactor.'),
  );
  const box = panel(page).locator('[data-testid="assistant-input"] textarea');
  await box.fill('contesta que el viernes 8 los esperamos');
  await box.press('Enter');
  await expect(text(page)).toHaveValue(words, { timeout: 30_000 });
  await expect(composer(page).locator('[data-testid=email-inbox-composer-mode]')).toContainText('Responder a todos');
  await expect(cc, 'the assistant never touches the copies').toContainText('Jorge Vidal');
  const sent = await sentReply(page, words);
  expect(headerOf(sent, 'Cc')).toContain(JORGE);
});

test('two replies to all one after the other each leave with Jorge in copy', async ({ browser }) => {
  const { page } = await ownerAt(browser);
  await openContact(page, 'Lucía');
  for (const round of ['primera', 'segunda']) {
    await (await otherMatter(page)).locator('[data-testid=email-inbox-message-reply-all]').click();
    await expect(composer(page).locator('[data-testid=email-inbox-composer-cc-chips]')).toContainText('Jorge Vidal', { timeout: 15_000 });
    const words = `Respuesta ${round} a todos ${RUN}`;
    await text(page).fill(words);
    const sent = await sentReply(page, words);
    expect(headerOf(sent, 'Cc'), round).toContain(JORGE);
  }
});

test('a reply already written stays when «Reply all» opens it again, also from a forward, and the person goes elsewhere', async ({ browser }) => {
  const nerea = `nerea.${RUN}@cliente.example`;
  deliver(ACCOUNT, rawEmail({ from: `Nerea Gil <${nerea}>`, to: ACCOUNT, subject: `Presupuesto ${RUN}`, text: '¿Me pasáis el presupuesto?', messageId: `presupuesto-${RUN}@cliente.example` }));
  await expect.poll(() => allDelivered(), { message: 'the fake mailbox took the email' }).toBe(true);
  readMailboxes();
  const { page } = await ownerAt(browser);
  const cc = await replyingAllToLucia(page);
  const words = `Lo miro y os digo algo. ${RUN}`;
  await writeReply(page, words);
  const awayAndBack = async () => {
    await openContact(page, 'Nerea Gil');
    await expect(opened(page)).toContainText(`Presupuesto ${RUN}`);
    await openContact(page, 'Lucía');
    await expect(text(page)).toHaveValue(words, { timeout: 15_000 });
  };
  await awayAndBack();
  await (await otherMatter(page)).locator('[data-testid=email-inbox-message-reply-all]').click();
  await expect(text(page)).toHaveValue(words);
  await awayAndBack();
  await expect(cc, 'opening it again asks the Hub nothing').toContainText('Jorge Vidal');
  // From a forward, «Reply all» brings back a composer that has still to read the draft.
  await (await otherMatter(page)).locator('[data-testid=email-inbox-message-forward]').click();
  await opened(page).locator('[data-testid=email-inbox-forward-mode]').click();
  await page.locator('[data-testid=email-inbox-forward-mode-replyAll]').click();
  await expect(text(page)).toHaveValue(words, { timeout: 15_000 });
  await awayAndBack();
  await composer(page).locator('[data-testid=email-inbox-composer-discard]').click();
  await page.getByRole('button', { name: 'Descartar', exact: true }).click();
  await expect(composer(page).locator('[data-testid=email-inbox-composer-invite]')).toBeVisible();
});

test('a forward goes to a new conversation with the email below and its PDF brought from the mailbox', async ({ browser }) => {
  const { page } = await ownerAt(browser);
  await openContact(page, 'Lucía');
  const withPdf = await otherMatter(page);
  await withPdf.locator('[data-testid=email-inbox-message-forward]').click();
  const forward = opened(page).locator('[data-testid=email-inbox-forward]');
  await expect(forward.locator('[data-testid=email-inbox-forward-forward-notice]')).toBeVisible();
  await expect(forward.locator('[data-testid=email-inbox-forward-file-0]')).toContainText('datos-facturacion.pdf', { timeout: 15_000 });
  await expect(forward.locator('[data-testid=email-inbox-forward-subject] input')).toHaveValue(`Fwd: Re: ${SUBJECT}`);
  const to = forward.locator('[data-testid=email-inbox-forward-to-input]');
  await to.fill(`gestoria.${RUN}@asesores.example`);
  await to.press('Enter');
  await forward.locator('[data-testid=email-inbox-forward-text] textarea').fill('Os reenvío los datos para la factura.');
  await capturedAtSizes(page, 'email-inbox-forward', SIZES, async () => {
    await forward.scrollIntoViewIfNeeded();
    await expect(forward.locator('[data-testid=email-inbox-forward-file-0]')).toBeVisible();
  });
  await forward.locator('[data-testid=email-inbox-forward-send]').click();
  await expect.poll(() => sentWith('Os reenvío los datos para la factura').length, { timeout: 60_000 }).toBe(1);
  const [sent] = sentWith('Os reenvío los datos para la factura');
  expect(sent).toContain('Mensaje reenviado');
  expect(sent).toContain('filename="datos-facturacion.pdf"');
  expect(headerOf(sent, 'In-Reply-To'), 'a new conversation, not the customer’s').toBe('');
  await expect(composer(page), 'the conversation goes on with its reply').toBeVisible();
});

test('an email about another matter moves to a conversation of its own, «Undo» puts it back, and it moves again', async ({ browser }) => {
  const { page } = await ownerAt(browser);
  await openContact(page, 'Lucía');
  const from = new URL(page.url()).searchParams.get('conversation');
  const other = await otherMatter(page);
  const move = page.locator('[data-testid=email-inbox-message-move-to-new]');
  // Its menu, opened again at each size: a popover stays where it opened.
  await capturedAtSizes(page, 'email-inbox-move-to-new', SIZES, async () => {
    if (await move.isVisible()) {
      await page.keyboard.press('Escape');
      await expect(move).toBeHidden();
    }
    await other.locator('[data-testid=email-inbox-message-more]').click();
    await expect(move).toBeVisible();
  });
  await page.keyboard.press('Escape');
  await expect(move).toBeHidden();
  await other.locator('[data-testid=email-inbox-message-more]').click();
  await move.click();
  const notice = page.getByTestId('toast').filter({ hasText: 'Movido a una conversación nueva' }).first();
  await expect(notice).toBeVisible();
  await expect.poll(() => new URL(page.url()).searchParams.get('conversation')).not.toBe(from);
  await expect(opened(page).locator('[data-testid=email-inbox-message]')).toHaveCount(1);
  await notice.getByRole('button', { name: 'Deshacer' }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get('conversation'), { timeout: 15_000 }).toBe(from);
  await expect(opened(page).locator('[data-testid=email-inbox-message]', { hasText: 'Otra cosa' })).toHaveCount(1);
  await (await otherMatter(page)).locator('[data-testid=email-inbox-message-more]').click();
  await page.locator('[data-testid=email-inbox-message-move-to-new]').click();
  await expect.poll(() => new URL(page.url()).searchParams.get('conversation')).not.toBe(from);
  await capturedAtSizes(page, 'email-inbox-moved-to-new', SIZES, () => expect(opened(page).locator('[data-testid=email-inbox-message]')).toHaveCount(1));
});

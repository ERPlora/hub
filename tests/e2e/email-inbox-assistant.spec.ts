// flow: EMAIL_INBOX-F19 EMAIL_INBOX-F12 EMAIL_INBOX-F13 EMAIL_INBOX-F24
// The assistant writes in the inbox's composer and the person sends (EMAIL_INBOX-F19), in a hidden Chrome against the
// run's fake mail servers, with its turns played by the spec (played-turn.ts), so the page's tools run as in a real
// turn. At 1280, 820 and 390: opened from the composer, the panel says what is open; asked for a reply, the text lands
// in the composer marked as the assistant's, with what is new highlighted, kept as a draft, and the line of the earlier
// conversation it read, with its link; two changes rewrite it in place; «Undo» goes back one; touched up by hand, the
// next change starts from it and «Undo» brings it back; nothing leaves until the person sends it, once. On a phone «Ver
// el borrador» shows the composer and the chat goes on when it opens again. A new email gets To, Subject and its text,
// with an address read nowhere the person said left out. Each screen captured in Spanish.
import { copyFileSync } from 'node:fs';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { panel } from './assistant-panel';
import { shot } from './captures';
import { api } from './hub-api';
import { shown } from './page-on-view';
import { asks, type Body, call, lastHeard, playedTurn, readThenAsks, says } from './played-turn';
import { capturedAtSizes } from './service-helpers';
import { A } from './stack';
import { openAssistant } from './topbar';
import {
  customerWrites,
  draftStatus as status,
  INBOX_SIZES as SIZES,
  inboxWithCustomerEmail,
  openedConversation as opened,
  ownerAt,
  replyComposer as composer,
  replyText as text,
  sentEmails,
} from './email-inbox-helpers';

const ACCOUNT = 'citas@salon.example';
const RUN = Date.now();
const LUCIA = `Lucía Ferrer <lucia.${RUN}@cliente.example>`;
const EARLIER = `Comunión de Hugo ${RUN}`;
const READ = 'email_composer_read';
const WRITE = 'email_composer_write';
const subjectAt = (label: string) => `Cena de empresa ${label} ${RUN}`;

inboxWithCustomerEmail(ACCOUNT, { from: LUCIA, subject: EARLIER, messageId: `earlier-${RUN}@cliente.example`, text: 'Para la comunión seremos 20, dos con menú sin gluten.' });
test.beforeAll(async () => {
  for (const size of SIZES) {
    const mail = { from: LUCIA, subject: subjectAt(size.label), messageId: `lucia-${size.label}-${RUN}@cliente.example`, text: '¿Tenéis sitio para 12 el sábado?' };
    await customerWrites(ACCOUNT, mail);
  }
});

type Turn = ReturnType<typeof playedTurn>;
let calls = 0;
const next = (prefix: string) => `${prefix}${(calls += 1)}`;

/** A turn whose model reads the composer and writes `args` in it from the version read, after the Hub's read of the
 *  earlier emails `before` when given, and then answers `said`. */
function writes(turn: Turn, args: Record<string, unknown>, said: string, before?: { id: string; result: unknown }): void {
  const answer = (body: Body) => {
    const write = call(next('w'), WRITE, { version: (lastHeard(body) as { version: string }).version, ...args });
    if (!before) return asks(write);
    return readThenAsks(call(next('h'), 'email_inbox__message__list', { id: before.id }), before.result, write);
  };
  turn.script.push(asks(call(next('r'), READ, {})), answer, says(said));
}

async function conversationId(context: BrowserContext, subject: string): Promise<string> {
  const listed = await api<{ rows: { id: string; subject: string }[] }>(context, A, 'GET', `/email_inbox/conversations?search=${encodeURIComponent(subject)}`);
  return listed.data.rows.find((row) => row.subject === subject)!.id;
}

/** The earlier conversation, and its emails as the Hub's read gives them. */
async function earlier(context: BrowserContext): Promise<{ id: string; result: unknown }> {
  const id = await conversationId(context, EARLIER);
  return { id, result: (await api(context, A, 'GET', `/email_inbox/messages?id=${id}`)).data };
}

const part = (page: Page, name: string) => composer(page).locator(`[data-testid=email-inbox-composer-${name}]`);
const answers = (page: Page) => panel(page).locator('[data-testid="assistant-bubble-assistant"]');
const seeTheDraft = (page: Page) => panel(page).locator('[data-testid=assistant-see-on-page]');

/** Asks the open panel `words` and waits for the turn's answer. */
async function ask(page: Page, words: string): Promise<void> {
  const before = await answers(page).count();
  const box = panel(page).locator('[data-testid="assistant-input"] textarea');
  await box.fill(words);
  await box.press('Enter');
  await expect(answers(page)).toHaveCount(before + 1);
  await expect(panel(page).locator('[data-testid="assistant-send"]')).toBeVisible({ timeout: 30_000 });
}

/** On a phone the panel covers the page: «Ver el borrador» shows the composer. */
async function onPage(page: Page, phone: boolean): Promise<void> {
  if (!phone) return;
  await seeTheDraft(page).click();
  await expect(panel(page)).toHaveAttribute('data-open', 'false');
}

/** Copies the captures of `name` at `sizes` beside the test's results, which outlive the stack. */
function keep(name: string, sizes: readonly { label: string }[] = SIZES): void {
  for (const { label } of sizes) copyFileSync(shot(`${name}-${label}`), test.info().outputPath(`${name}-${label}.png`));
}

for (const size of SIZES) {
  const phone = size.width < 768;

  test(`the assistant writes the reply in the composer, changes it in place, and the person sends it, at ${size.label}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const owner = await ownerAt(browser);
    const subject = subjectAt(size.label);
    const id = await conversationId(owner.context, subject);
    const reviewed = await earlier(owner.context);
    const { page } = owner;
    const turn = playedTurn(page);
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto(`${A}/email_inbox/inbox?conversation=${id}`);
    await expect(composer(page)).toBeVisible();
    const sentBefore = sentEmails().length;

    await part(page, 'invite').click();
    await part(page, 'assistant').click();
    await expect(panel(page)).toHaveAttribute('data-open', 'true');
    await expect(panel(page).locator('[data-testid=assistant-page-context]')).toContainText(`${subject} · Lucía Ferrer`);

    const first = 'Hola, Lucía:\n\nEl sábado tenemos sitio para 12. Os preparamos dos menús sin gluten.\n\nUn saludo';
    writes(turn, { text: first }, 'Te he dejado la respuesta en el redactor.', reviewed);
    await ask(page, 'dile que el sábado tenemos sitio para 12');
    expect(turn.offered(0)).toEqual([READ, WRITE]);
    const receipt = panel(page).locator('[data-testid=assistant-page-receipt-toggle]');
    await expect(receipt).toHaveText(/He revisado 1 conversación anterior con Lucía Ferrer/);
    await receipt.click();
    await expect(panel(page).locator('[data-testid=assistant-page-receipt-link]')).toContainText(EARLIER);
    await expect(seeTheDraft(page)).toBeVisible({ visible: phone });
    await capturedAtSizes(page, `email-inbox-assistant-draft-${size.label}`, [size], async () => {
      if (!phone) await composer(page).scrollIntoViewIfNeeded();
      await expect(phone ? seeTheDraft(page) : part(page, 'assistant-draft')).toBeVisible();
    });
    // The captures leave the page at a desk's size.
    await page.setViewportSize({ width: size.width, height: size.height });
    await onPage(page, phone);
    await expect(text(page)).toHaveValue(first);
    await expect(part(page, 'assistant-draft')).toContainText('Borrador del asistente');
    await expect(status(page)).toContainText('Borrador guardado', { timeout: 15_000 });

    const shorter = 'Hola, Lucía:\n\nEl sábado tenemos sitio para 12, con dos menús sin gluten.\n\nUn saludo';
    const formal = 'Estimada Lucía:\n\nEl sábado tenemos sitio para 12, con dos menús sin gluten.\n\nUn cordial saludo';
    for (const [words, wanted] of [['hazlo más corto', shorter], ['más formal', formal]] as const) {
      if (phone) await openAssistant(page);
      writes(turn, { text: wanted }, 'Cambiado.');
      await ask(page, words);
      await onPage(page, phone);
      await expect(text(page)).toHaveValue(wanted);
    }
    await expect(part(page, 'changed').locator('mark')).toHaveText(/Estimada|cordial/);
    await expect(panel(page).locator('[data-testid=assistant-page-receipt-toggle]'), 'the earlier conversation is said once').toHaveCount(1);

    await part(page, 'undo-assistant').click();
    await expect(text(page)).toHaveValue(shorter);

    const touched = `${shorter}\nPD: llegad a las 21:00.`;
    await text(page).fill(touched);
    await expect(part(page, 'assistant-draft'), 'typed by hand, the text is the person’s').toBeHidden();
    if (phone) await openAssistant(page);
    const adjusted = `${touched.replace('Hola, Lucía', 'Hola, Lucía, qué alegría')}`;
    writes(turn, { text: adjusted }, 'Listo.');
    await ask(page, 'empieza más cercano');
    expect(JSON.stringify(turn.bodies.at(-2)?.messages.at(-1)), 'the change starts from what was touched up').toContain('PD: llegad a las 21:00.');
    await onPage(page, phone);
    await expect(text(page)).toHaveValue(adjusted);
    await part(page, 'undo-assistant').click();
    await expect(text(page)).toHaveValue(touched);
    await expect(status(page)).toContainText('Borrador guardado', { timeout: 15_000 });
    if (phone) {
      await openAssistant(page);
      await expect(answers(page), 'the chat goes on where it was').toHaveCount(4);
      await page.keyboard.press('Escape');
    }

    expect(sentEmails().length, 'nothing left while the assistant wrote').toBe(sentBefore);
    for (const round of turn.bodies.keys()) expect(turn.offered(round)).toEqual([READ, WRITE]);
    await part(page, 'send').click();
    await expect(opened(page).locator('[data-testid=email-inbox-message-state]').last()).toContainText('Enviado', { timeout: 40_000 });
    await expect.poll(() => sentEmails().length, { message: 'the person sent it, once' }).toBe(sentBefore + 1);
    await expect(opened(page).locator('[data-testid=email-inbox-message]').last()).toContainText('llegad a las 21:00');
    keep(`email-inbox-assistant-draft-${size.label}`, [size]);
  });
}

test('the assistant fills a new email’s To, Subject and text, never with an address the person did not say', async ({ browser }) => {
  const { page } = await ownerAt(browser);
  const turn = playedTurn(page);
  await shown(page).locator('[data-testid=email-inbox-primary-action]').click();
  await expect(page).toHaveURL(/[?&]compose=new/);
  await openAssistant(page);
  await expect(panel(page).locator('[data-testid=assistant-page-context]')).toContainText('Correo nuevo');
  const order = `Hola:\n\nNecesitamos dos cajas de champú para el lunes.\n\nGracias ${RUN}`;
  const to = ['pedidos@proveedor.example', 'copia@fuera.example'];
  writes(turn, { to, subject: 'Pedido de champú', text: order }, 'Te he dejado el correo escrito.');
  await ask(page, 'escribe a pedidos@proveedor.example pidiendo dos cajas de champú');
  const written = shown(page).locator('[data-testid=email-inbox-compose]');
  await expect(written.locator('[data-testid=email-inbox-composer-subject] input')).toHaveValue('Pedido de champú');
  await expect(written.locator('[data-testid=email-inbox-composer-text] textarea')).toHaveValue(order);
  await expect(written.locator('[data-testid=email-inbox-composer-to]')).toContainText('pedidos@proveedor.example');
  await expect(written.locator('[data-testid=email-inbox-composer-to]')).not.toContainText('copia@fuera.example');
  expect(lastHeard(turn.bodies.at(-1)!)).toMatchObject({ written: true, left_out_of_to: ['copia@fuera.example'] });
  await capturedAtSizes(page, 'email-inbox-assistant-compose', SIZES, async (at) => {
    if (at.width < 768) await expect(seeTheDraft(page)).toBeVisible();
    else await expect(written.locator('[data-testid=email-inbox-composer-send]')).toBeVisible();
  });
  keep('email-inbox-assistant-compose');
  await page.setViewportSize({ width: 1280, height: 860 });
  await expect(written.locator('[data-testid=email-inbox-composer-status]')).toContainText('Borrador guardado', { timeout: 15_000 });
});

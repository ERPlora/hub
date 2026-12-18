// flow: EMAIL_INBOX-F09 EMAIL_INBOX-F13 EMAIL_INBOX-F19
// The conversation and the new email in the inbox's page, in a hidden Chrome against the run's fake mail servers
// (email-inbox-helpers.ts), with the worker's reading of the mailboxes played by the spec: a conversation opened from
// the list goes in the address, so a reload (a link, the notice of a conversation assigned) opens it again; on a desk it
// sits beside the list, on a tablet and a phone it takes the whole page and its own Back returns to the list; the email
// that answers an earlier one than the email before it says «En respuesta a…»; an open conversation's link is copied and
// opens it in another tab, and Back or its own button closes it; «Escribir un correo» opens the new email in the page
// and, with the assistant open beside it, what was written stays and can still be written; closing it with something
// written asks first. Each screen captured in the three sizes, in Spanish.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { allDelivered, customerWrites, deliver, eachSpecOwnsTheInbox, ownerAt, rawEmail, readMailboxes } from './email-inbox-helpers';
import { shown, THREE_SIZES as FLOW_VIEWPORTS } from './page-on-view';
import { copiesItsLink, entries, newTab } from './record-address-helpers';
import { A } from './stack';
import { capturedAtSizes } from './service-helpers';
import { openAssistant, pressAssistant } from './topbar';

test.describe.configure({ mode: 'serial' });

const ACCOUNT = 'citas@salon.example';
const LUCIA = 'Lucía Ferrer <lucia.ferrer@estudionorte.example>';
const SUBJECT = 'Cena de empresa, 12 personas';
const FIRST = `cena-${Date.now()}@estudionorte.example`;
const NEW_SUBJECT = 'Cena del viernes 8 de enero';

const contact = (page: Page, name: string) => shown(page).locator('[data-testid=email-inbox-contact]:visible', { hasText: name }).first();
const conversation = (page: Page) => shown(page).locator('[data-testid=email-inbox-conversation]');
const compose = (page: Page) => shown(page).locator('[data-testid=email-inbox-compose]');
const list = (page: Page) => shown(page).locator('.ei-layout__main');

/** Whether each line of the conversation's facts has its words above its controls (true) or beside them (false). */
function factLines(page: Page): Promise<boolean[]> {
  return shown(page)
    .locator('[data-testid=email-inbox-conversation]')
    .evaluate((pane) =>
      [
        ['.ei-facts__label', '[data-testid=email-inbox-customer-link]'],
        ['.inbox-assignee__label', '.inbox-assignee__label + *'],
        ['.inbox-status-choice__label', '.inbox-status-choice__label + *'],
      ].map(([label, control]) => {
        const words = pane.querySelector(label)!.getBoundingClientRect();
        const first = pane.querySelector(control)!.getBoundingClientRect();
        return first.top >= words.bottom - 2;
      }),
    );
}

/** How wide the start of the text of each folded email shows. */
function foldedPreviews(page: Page): Promise<number[]> {
  return shown(page)
    .locator('[data-testid=email-inbox-conversation] .ei-message__preview')
    .evaluateAll((previews) => previews.map((preview) => Math.round(preview.getBoundingClientRect().width)));
}
/** An email's Date counts whole seconds: the next one, a second later, is the later one of the thread. */
const aSecondLater = () => new Promise((resolve) => setTimeout(resolve, 1_100));

eachSpecOwnsTheInbox({ connect: ACCOUNT, read: true });

test('a conversation goes in the address: beside the list on a desk, the whole page elsewhere with its own Back', async ({ browser }) => {
  deliver(ACCOUNT, rawEmail({
    from: LUCIA,
    to: ACCOUNT,
    subject: SUBJECT,
    messageId: FIRST,
    text: 'Somos un equipo de 12 personas y queremos celebrar la cena de empresa el sábado 19.',
  }));
  await aSecondLater();
  deliver(ACCOUNT, rawEmail({
    from: `Salón Aurora <${ACCOUNT}>`,
    to: LUCIA,
    subject: `Re: ${SUBJECT}`,
    messageId: `respuesta-${Date.now()}@salon.example`,
    inReplyTo: FIRST,
    text: 'Sí, el sábado 19 a las 21:00 os juntamos en una mesa para 12.',
  }), 'Sent');
  await aSecondLater();
  deliver(ACCOUNT, rawEmail({
    from: LUCIA,
    to: ACCOUNT,
    subject: `Re: ${SUBJECT}`,
    messageId: `otra-${Date.now()}@estudionorte.example`,
    inReplyTo: FIRST,
    text: 'Otra cosa: el viernes 8 de enero queremos repetir con otro equipo, unas 20 personas.',
  }));
  await expect.poll(() => allDelivered(), { message: 'the fake mailbox took the three emails' }).toBe(true);
  readMailboxes();
  const { page } = await ownerAt(browser);
  await contact(page, 'Lucía').click();
  await expect(page).toHaveURL(/[?&]conversation=/);
  // A link opens it as the list left it: a reload, the notice of a conversation assigned.
  await page.reload();
  const opened = conversation(page);
  await expect(opened.locator('[data-testid=email-inbox-conversation-title]')).toHaveText(SUBJECT);
  // Lucía writes again answering her first email, not the business's reply in between.
  const again = opened.locator('[data-testid=email-inbox-message]').last();
  await expect(again.locator('[data-testid=email-inbox-message-reply-to]')).toContainText('En respuesta a Lucía Ferrer', { timeout: 30_000 });
  await expect(opened.locator('[data-testid=email-inbox-message-reply-to]')).toHaveCount(1);
  await capturedAtSizes(page, 'email-inbox-conversation-page', FLOW_VIEWPORTS, async (viewport) => {
    await expect(opened).toBeVisible();
    const beside = viewport.width >= 1280;
    await expect(list(page), `the list beside it at ${viewport.label}`).toBeVisible({ visible: beside });
    expect(new Set(await factLines(page)).size, `the three lines of facts laid out alike at ${viewport.label}`).toBe(1);
    for (const width of await foldedPreviews(page)) expect(width, `a folded email’s text is read at ${viewport.label}`).toBeGreaterThan(100);
  });
  // Back at a desk of 1280, beside the list: the conversation is at its narrowest there.
  for (const width of await foldedPreviews(page)) expect(width, 'a folded email’s text is read beside the list').toBeGreaterThan(100);
  // Beside the docked assistant a tablet's page is as narrow as a phone's: the facts still split alike.
  await page.setViewportSize({ width: 820, height: 1180 });
  await openAssistant(page);
  await expect.poll(async () => new Set(await factLines(page)).size, { message: 'the three lines of facts laid out alike' }).toBe(1);
  await pressAssistant(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(list(page)).toBeHidden();
  await opened.locator('[data-testid=email-inbox-conversation-close]').click();
  await expect(opened).toBeHidden();
  await expect(page).not.toHaveURL(/conversation=/);
  await expect(contact(page, 'Lucía')).toBeVisible();
});

test('an open conversation keeps its address, copies its link, and Back or its own button closes it', async ({ browser }) => {
  const subject = `Reserva para el sábado ${Date.now()}`;
  await customerWrites(ACCOUNT, {
    from: 'Marta Ruiz <marta.ruiz@example.com>',
    subject,
    messageId: `reserva-${Date.now()}@example.com`,
    text: '¿Tenéis mesa para cuatro el sábado a las 14:00?',
  });
  const { context, page } = await ownerAt(browser);
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: A });
  const row = (tab: Page) => contact(tab, 'Marta Ruiz');
  const opened = (tab: Page) => expect(conversation(tab).locator('[data-testid=email-inbox-conversation-title]')).toHaveText(subject);
  const close = (tab: Page) => conversation(tab).locator('[data-testid=email-inbox-conversation-close]').click();
  for (const size of FLOW_VIEWPORTS) {
    await page.setViewportSize(size);
    await page.goto(`${A}/email_inbox/inbox?search=${encodeURIComponent(subject)}`);
    await row(page).click();
    await opened(page);
    await expect(page).toHaveURL(/[?&]conversation=[0-9a-f-]{36}$/);
    await capture(page, `email-inbox-conversation-link-${size.label}`);
    await copiesItsLink(page, 'email-inbox-conversation-copy-link');
    const link = page.url();

    // Opening it added a step in front of the searched list: Back lands on that list, which a replaced entry would not.
    await page.goBack();
    await expect(conversation(page)).toBeHidden();
    await expect(page).not.toHaveURL(/conversation=/);
    await expect(page).toHaveURL(/[?&]search=/);
    await page.goForward();
    await opened(page);
    await close(page);
    await expect(conversation(page)).toBeHidden();
    await expect(page).not.toHaveURL(/conversation=/);

    // Its link, opened in another tab without the list behind: its own button leaves the list in its place.
    const shared = await newTab(context, link, size);
    await opened(shared);
    const behind = await entries(shared);
    await close(shared);
    await expect(conversation(shared)).toBeHidden();
    await expect(shared).not.toHaveURL(/conversation=/);
    await expect(row(shared)).toBeVisible();
    expect(await entries(shared)).toBe(behind);
    await shared.close();
  }
});

test('«Escribir un correo» opens its page; the assistant opens beside it, and leaving keeps it in «Borradores»', async ({ browser }) => {
  const { page } = await ownerAt(browser);
  await shown(page).locator('[data-testid=email-inbox-primary-action]').click();
  await expect(page).toHaveURL(/[?&]compose=new/);
  const written = compose(page);
  await expect(written.locator('[data-testid=email-inbox-compose-title]')).toHaveText('Correo nuevo');
  await written.locator('[data-testid=email-inbox-composer-subject] input').fill(NEW_SUBJECT);
  await written.locator('[data-testid=email-inbox-composer-text] textarea').fill('Hola, Lucía:');
  await capturedAtSizes(page, 'email-inbox-compose-page', FLOW_VIEWPORTS, () => expect(written.locator('[data-testid=email-inbox-composer-send]')).toBeVisible());

  const panel = await openAssistant(page);
  await expect(written, 'the assistant closes nothing').toBeVisible();
  await expect(written.locator('[data-testid=email-inbox-composer-subject] input')).toHaveValue(NEW_SUBJECT);
  const text = written.locator('[data-testid=email-inbox-composer-text] textarea');
  await text.fill('Hola, Lucía:\n\nOs esperamos el viernes 8 de enero a las 21:00.');
  await expect(text).toHaveValue('Hola, Lucía:\n\nOs esperamos el viernes 8 de enero a las 21:00.');
  await expect(panel).toHaveAttribute('data-open', 'true');
  await capturedAtSizes(page, 'email-inbox-compose-assistant', FLOW_VIEWPORTS.filter((size) => size.width >= 834), () =>
    expect(written.locator('[data-testid=email-inbox-composer-send]')).toBeVisible(),
  );
  await expect(written.locator('[data-testid=email-inbox-composer-status]')).toContainText('Borrador guardado', { timeout: 15_000 });
  await expect(page, 'once kept, its address names its draft').toHaveURL(/[?&]compose=[0-9a-f-]{36}/);

  await written.locator('[data-testid=email-inbox-compose-close]').click();
  await expect(written).toBeHidden();
  await expect(page.getByText('¿Descartar los cambios?'), 'leaving asks nothing: it is kept').toBeHidden();
  await expect(page.getByText('Guardado en Borradores')).toBeVisible();
  await expect(page).not.toHaveURL(/compose=/);
});

// flow: EMAIL_INBOX-F07 EMAIL_INBOX-F09 EMAIL_INBOX-F11 EMAIL_INBOX-F12 EMAIL_INBOX-F13 EMAIL_INBOX-F15 EMAIL_INBOX-F16 EMAIL_INBOX-F17
// flow: EMAIL_INBOX-F18
// The email inbox's conversations, in a hidden Chrome against the run's fake mail servers (email-inbox-helpers.ts): with
// citas@ connected and nothing in it, «No conversations.»; «Write an email» to a customer, which leaves through the
// account's SMTP server and opens its conversation in its window; a reply in the same window; «Create card», «Assign to
// me», an internal note and «Closed»; «Move to
// Other» only this conversation, which moves it to «Other»; the search and a filter with its chip. Each screen captured in
// the three sizes, in Spanish.
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';

import { A, capture, horizontalOverflow, shown, signedInSpanish, turnOffTurnedOn, turnOnMissing } from './helpers';
import { connectAccount, fakeMailUp, forgetAccounts, sentCount } from './email-inbox-helpers';

const SIZES = [
  { label: '1440', width: 1440, height: 900 },
  { label: '834', width: 834, height: 1112 },
  { label: '390', width: 390, height: 844 },
];
const ACCOUNT = 'citas@salon.example';
const CUSTOMER = 'carmen@correo.example';
const SUBJECT = 'Cambiar mi cita del viernes';
const turnedOn: string[] = [];

async function owner(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  return signedInSpanish(browser, { width: 1440, height: 900 }, '/email_inbox/inbox');
}

async function atEachSize(page: Page, name: string, ready: () => Promise<void>): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await ready();
    expect(await horizontalOverflow(page), `${name} ${size.label}`).toBe(0);
    await capture(page, `email-inbox-${name}-${size.label}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

const dialog = (page: Page, testid: string) => page.locator(`ion-modal[data-testid=${testid}]`);

test.beforeAll(async ({ browser }) => {
  fakeMailUp();
  const { context } = await owner(browser);
  await turnOnMissing(context, A, ['customer', 'email_inbox'], turnedOn);
  await forgetAccounts(context);
  await connectAccount(context, ACCOUNT);
});

test.afterAll(async ({ browser }) => {
  const { context } = await owner(browser);
  await forgetAccounts(context);
  await turnOffTurnedOn(context, A, turnedOn);
});

test('an account with nothing in it says «No conversations.» beside its account', async ({ browser }) => {
  const { page } = await owner(browser);
  await expect(shown(page).locator('[data-testid=email-inbox-accounts]')).toContainText('citas@');
  const empty = shown(page).locator('[data-testid=email-inbox-empty]');
  await atEachSize(page, 'inbox-empty', () => expect(empty.first()).toContainText('Sin conversaciones.'));
});

test('a new email leaves through the account, opens its conversation, gets a reply, a card and moves to «Other»', async ({ browser }) => {
  const { page } = await owner(browser);
  const before = sentCount();
  await shown(page).locator('[data-testid=email-inbox-primary-action]').click();
  const compose = dialog(page, 'email-inbox-compose');
  await expect(compose).toBeVisible();
  await compose.locator('[data-testid=email-inbox-compose-to] input').fill(CUSTOMER);
  await compose.locator('[data-testid=email-inbox-compose-subject] input').fill(SUBJECT);
  await compose.locator('[data-testid=email-inbox-compose-text] textarea').fill('Hola, Carmen:\n\n¿Te va bien el sábado a las 10?');
  await atEachSize(page, 'compose', () => expect(compose.locator('[data-testid=email-inbox-compose-subject]')).toBeVisible());
  await compose.locator('[data-testid=email-inbox-compose-send]').click();
  await expect(compose).toBeHidden();

  const opened = dialog(page, 'email-inbox-conversation');
  await expect(opened).toBeVisible();
  await expect(opened.locator('[data-testid=email-inbox-message-state]').last()).toContainText('Enviado', { timeout: 30_000 });
  await expect.poll(() => sentCount(), { message: 'the fake SMTP server took the email' }).toBeGreaterThan(before);

  await opened.locator('[data-testid=email-inbox-reply-text] textarea').fill('Te confirmo el sábado a las 10.');
  await opened.locator('[data-testid=email-inbox-reply-send]').click();
  await expect(opened.locator('[data-testid=email-inbox-message]')).toHaveCount(2);
  await expect(opened.locator('[data-testid=email-inbox-message-state]').last()).toContainText('Enviado', { timeout: 30_000 });

  await opened.locator('[data-testid=email-inbox-create-card]').click();
  await expect(opened.locator('[data-testid=email-inbox-view-card]')).toBeVisible();
  await opened.locator('[data-testid=email-inbox-detail-assign-me]').click();
  await expect(opened.locator('[data-testid=email-inbox-detail-assign-me]')).toBeHidden();
  await opened.locator('[data-testid=email-inbox-composer-tab-note]').click();
  await opened.locator('[data-testid=email-inbox-composer-note] textarea').fill('Prefiere los sábados por la mañana.');
  await opened.locator('[data-testid=email-inbox-composer-add-note]').click();
  await expect(opened.locator('[data-testid^=email-inbox-note-]').first()).toContainText('Prefiere los sábados');
  await opened.locator('[data-testid=email-inbox-detail-status-closed]').click();
  await expect(opened.locator('[data-testid=email-inbox-detail-status-closed]')).toHaveClass(/segment-button-checked/);
  await atEachSize(page, 'conversation', () => expect(opened.locator('[data-testid=email-inbox-thread]')).toBeVisible());

  await opened.locator('[data-testid=email-inbox-move]').click();
  await page.locator('[data-testid=email-inbox-move-once]').click();
  await expect(opened.locator('[data-testid=email-inbox-move]')).toContainText('Mover a Importantes');
  await opened.locator('[data-testid=email-inbox-conversation-close]').click();
  await expect(opened).toBeHidden();

  await shown(page).locator('[data-testid=email-inbox-view-other]').click();
  const contact = shown(page).locator('[data-testid=email-inbox-contact]', { hasText: 'carmen' });
  await atEachSize(page, 'inbox-other', () => expect(contact.first()).toBeVisible());
});

test('the search and a filter narrow the list, and the filter shows in its chip', async ({ browser }) => {
  const { page } = await owner(browser);
  await shown(page).locator('[data-testid=email-inbox-view-other]').click();
  const contacts = shown(page).locator('[data-testid=email-inbox-contact]:visible');
  await expect(contacts.first()).toBeVisible();

  await shown(page).locator('[data-testid=email-inbox-search] input').fill('zz-nada');
  await expect(shown(page).locator('[data-testid=email-inbox-empty]').first()).toContainText('Sin resultados');
  await shown(page).locator('[data-testid=email-inbox-search] input').fill('cita');
  await expect(contacts.first()).toBeVisible();

  await shown(page).locator('[data-testid=email-inbox-filters-toggle]').click();
  await shown(page).locator('[data-testid=email-inbox-filter-awaiting_reply]').click();
  await page.locator('ion-popover ion-item, ion-alert button', { hasText: 'No' }).first().click();
  const apply = page.locator('[data-testid=email-inbox-filters-apply]:visible');
  if (await apply.count()) await apply.click();
  const chip = shown(page).locator('[data-testid=email-inbox-chip-awaiting_reply]');
  await atEachSize(page, 'inbox-filtered', () => expect(chip).toContainText('Esperan respuesta: No'));
  await shown(page).locator('[data-testid=email-inbox-chips-clear]').click();
  await expect(chip).toBeHidden();
});

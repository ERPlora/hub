// flow: EMAIL_INBOX-F07 EMAIL_INBOX-F09 EMAIL_INBOX-F11 EMAIL_INBOX-F12 EMAIL_INBOX-F13 EMAIL_INBOX-F15 EMAIL_INBOX-F16 EMAIL_INBOX-F17
// flow: EMAIL_INBOX-F18
// The email inbox's conversations, in a hidden Chrome against the run's fake mail servers (email-inbox-helpers.ts): with
// citas@ connected and nothing in it, «No conversations.»; «Write an email» to a customer, which leaves through the
// account's SMTP server once its «Undo» ends and starts its conversation; a reply in the same conversation; «Create
// card», «Assign to me», an internal note and «Closed»; «Move to Other» only this conversation, from its «⋮», which moves it to «Other»;
// the search and a filter with its chip. Each screen captured in the three sizes, in Spanish.
import { expect, type Page, test } from '@playwright/test';

import { browserBack } from './browser-back-helpers';
import { shown, THREE_SIZES as FLOW_VIEWPORTS } from './page-on-view';
import { eachSpecOwnsTheInbox, ownerAt, sentEmails } from './email-inbox-helpers';
import { capturedAtSizes } from './service-helpers';

const ACCOUNT = 'citas@salon.example';
// A new address each run: a card made by an earlier run would be joined to it by its address.
const CUSTOMER = `carmen.${Date.now()}@correo.example`;
const SUBJECT = 'Cambiar mi cita del viernes';

const pane = (page: Page, testid: string) => shown(page).locator(`[data-testid=${testid}]`);

eachSpecOwnsTheInbox({ connect: ACCOUNT });

test('an account with nothing in it says «No conversations.» beside its account', async ({ browser }) => {
  const { page } = await ownerAt(browser);
  await expect(shown(page).locator('[data-testid=email-inbox-accounts]')).toContainText('citas@');
  const empty = shown(page).locator('[data-testid=email-inbox-empty]');
  await capturedAtSizes(page, 'email-inbox-inbox-empty', FLOW_VIEWPORTS, () => expect(empty.first()).toContainText('Sin conversaciones.'));
});

test('a new email leaves through the account, opens its conversation, gets a reply, a card and moves to «Other»', async ({ browser }) => {
  const { page } = await ownerAt(browser);
  const before = sentEmails().length;
  await shown(page).locator('[data-testid=email-inbox-primary-action]').click();
  const compose = pane(page, 'email-inbox-compose');
  await expect(compose).toBeVisible();
  await compose.locator('[data-testid=email-inbox-composer-to-input]').fill(CUSTOMER);
  await compose.locator('[data-testid=email-inbox-composer-to-input]').press('Enter');
  await compose.locator('[data-testid=email-inbox-composer-subject] input').fill(SUBJECT);
  await compose.locator('[data-testid=email-inbox-composer-text] textarea').fill('Hola, Carmen:\n\n¿Te va bien el sábado a las 10?');
  await capturedAtSizes(page, 'email-inbox-compose', FLOW_VIEWPORTS, () => expect(compose.locator('[data-testid=email-inbox-composer-subject]')).toBeVisible());
  await compose.locator('[data-testid=email-inbox-composer-send]').click();
  await expect(compose).toBeHidden();

  // Back at the list, it leaves once its «Undo» ends and starts its conversation.
  await shown(page).locator('[data-testid=email-inbox-contact]', { hasText: 'carmen' }).first().click({ timeout: 30_000 });
  const opened = pane(page, 'email-inbox-conversation');
  await expect(opened).toBeVisible();
  await expect(opened.locator('[data-testid=email-inbox-message-state]').last()).toContainText('Enviado', { timeout: 30_000 });
  await expect.poll(() => sentEmails().length, { message: 'the fake SMTP server took the email' }).toBeGreaterThan(before);

  await opened.locator('[data-testid=email-inbox-composer-invite]').click();
  await opened.locator('[data-testid=email-inbox-composer-text] textarea').fill('Te confirmo el sábado a las 10.');
  await opened.locator('[data-testid=email-inbox-composer-send]').click();
  await expect(opened.locator('[data-testid=email-inbox-message]')).toHaveCount(2, { timeout: 30_000 });
  await expect(opened.locator('[data-testid=email-inbox-message-state]').last()).toContainText('Enviado', { timeout: 30_000 });

  // «Unir a una ficha» and «Crear ficha» on one line from the tablet up.
  const card = opened.locator('[data-testid=email-inbox-customer-link]');
  await capturedAtSizes(page, 'email-inbox-conversation-no-card', FLOW_VIEWPORTS, async (viewport) => {
    await expect(card.locator('[data-testid=email-inbox-create-card]')).toBeVisible();
    if (viewport.width < 834) return;
    const tops = await card.locator('[data-testid=email-inbox-link-card], [data-testid=email-inbox-create-card]').evaluateAll((buttons) =>
      buttons.map((button) => Math.round(button.getBoundingClientRect().top)),
    );
    expect(new Set(tops).size, `one line at ${viewport.label}`).toBe(1);
  });
  await opened.locator('[data-testid=email-inbox-create-card]').click();
  await expect(opened.locator('[data-testid=email-inbox-view-card]')).toBeVisible();
  await opened.locator('[data-testid=email-inbox-detail-assign-me]').click();
  await expect(opened.locator('[data-testid=email-inbox-detail-assign-me]')).toBeHidden();
  await opened.locator('[data-testid=email-inbox-composer-shortcut-note]').click();
  await opened.locator('[data-testid=email-inbox-composer-note] textarea').fill('Prefiere los sábados por la mañana.');
  await opened.locator('[data-testid=email-inbox-composer-add-note]').click();
  await expect(opened.locator('[data-testid^=email-inbox-note-]').first()).toContainText('Prefiere los sábados');
  await opened.locator('[data-testid=email-inbox-detail-status-closed]').click();
  await expect(opened.locator('[data-testid=email-inbox-detail-status-closed]')).toHaveClass(/segment-button-checked/);
  await capturedAtSizes(page, 'email-inbox-conversation', FLOW_VIEWPORTS, () => expect(opened.locator('[data-testid=email-inbox-thread]')).toBeVisible());

  await opened.locator('[data-testid=email-inbox-move]').click();
  await expect(page.locator('[data-testid=email-inbox-move-heading]')).toHaveText('Mover a Otros');
  await page.locator('[data-testid=email-inbox-move-once]').click();
  await expect(page.locator('[data-testid=email-inbox-move-heading]')).toBeHidden();
  await opened.locator('[data-testid=email-inbox-conversation-close]').click();
  await expect(opened).toBeHidden();

  await shown(page).locator('[data-testid=email-inbox-view-other]').click();
  const contact = shown(page).locator('[data-testid=email-inbox-contact]', { hasText: 'carmen' });
  await capturedAtSizes(page, 'email-inbox-inbox-other', FLOW_VIEWPORTS, () => expect(contact.first()).toBeVisible());
});

test('the search and a filter narrow the list, and the filter shows in its chip', async ({ browser }) => {
  const { page } = await ownerAt(browser);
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
  await capturedAtSizes(page, 'email-inbox-inbox-filtered', FLOW_VIEWPORTS, () => expect(chip).toContainText('Esperan respuesta: No'));
  await shown(page).locator('[data-testid=email-inbox-chips-clear]').click();
  await expect(chip).toBeHidden();
});

test('the browser’s Back closes what the inbox has open, one step, and stays in the inbox', async ({ browser }) => {
  const { page } = await ownerAt(browser);
  const list = page.url();
  const compose = pane(page, 'email-inbox-compose');
  for (const leave of [() => browserBack(page), () => pane(page, 'email-inbox-compose-close').click()]) {
    await shown(page).locator('[data-testid=email-inbox-primary-action]').click();
    await expect(compose).toBeVisible();
    await expect(page).not.toHaveURL(list);

    await leave();
    await expect(compose).toBeHidden();
    await expect(page).toHaveURL(list);
  }
});

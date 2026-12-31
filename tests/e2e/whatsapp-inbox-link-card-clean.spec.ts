// flow: WHATSAPP_INBOX-F37
// «Link to a card» joins the conversation to the card picked in Customers' search and closes its window with nothing
// thrown. The search lived in the part of the panel that only a conversation without a card shows: the card it linked
// took that part out while Ionic was still closing the window, and every link threw «Cannot read properties of null
// (reading 'insertBefore')» (hub#5449). On hub `a`, in the three sizes: the window leaves the page, the conversation
// shows its card and the screen underneath is given back. What it creates is named `e2e.…` and deleted after the file.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { cleanUp as forgetCards, createCard, e2eName } from './customer-helpers';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { A } from './stack';
import { settled } from './still';
import { cleanUp, e2ePhone, keepPhoto, PREFIX, pushChannel, receive, restorePhoto } from './whatsapp-helpers';

test.describe.configure({ mode: 'serial' });

test.beforeAll(() => {
  keepPhoto();
  pushChannel({ status: 'connected' });
});

test.afterAll(() => {
  cleanUp();
  forgetCards();
  restorePhoto();
});

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;
  test(`WHATSAPP_INBOX-F37 at ${label}: a card picked with «Link to a card» is joined and nothing is thrown`, async ({ page, context }) => {
    const thrown: string[] = [];
    page.on('pageerror', (error) => thrown.push(String(error)));
    page.on('console', (line) => /insertBefore|Unhandled error/.test(line.text()) && thrown.push(line.text()));
    await page.setViewportSize(size);
    const phone = e2ePhone();
    const { conversation_id: id } = receive(phone, '¿Tenéis hueco el sábado?', `${PREFIX}Lucy ${label}`);
    await login(page, A, `/whatsapp_inbox/inbox?conversation=${id}`);
    const card = await createCard(context, { name: e2eName(`Lucy Martin ${label}`), phone });

    const panel = shown(page).locator('[data-testid=whatsapp-inbox-detail]');
    await panel.locator('[data-testid=customer-search-trigger]').click();
    const search = page.locator('ion-modal[data-testid=customer-search-modal]');
    await expect(search).toBeVisible();
    await settled(page);
    await search.locator('[data-testid=customer-picker-search] input').fill(phone.slice(3));
    await search.locator(`[data-testid=customer-picker-result-${card.id}]`).click();

    await expect(search, 'the window leaves the page').toHaveCount(0);
    await expect(panel.locator('[data-testid=whatsapp-inbox-detail-customer]')).toHaveText(card.name);
    // What Ionic throws comes when it ends closing the window, after the card is on screen.
    await settled(page);
    await capture(page, `whatsapp-linked-card-${label}`);
    expect(thrown, 'nothing is thrown').toEqual([]);
    await expect(page.locator('ion-app ion-router-outlet').first(), 'the screen is given back').not.toHaveAttribute('aria-hidden', 'true');
  });
}

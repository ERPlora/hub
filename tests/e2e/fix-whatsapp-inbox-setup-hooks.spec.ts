// flow: WHATSAPP_INBOX-F09
// The WhatsApp inbox's counter of the bell (the old module's `bell`, the old hub's bell) in the action center: on the
// Home of hub `a`, as its owner reads it in Spanish, a customer writes on WhatsApp and the bell counts her without a
// reload; opened, the notice «N clientes de WhatsApp esperando respuesta» leads with «Contestar a los clientes» to the
// inbox, where the owner answers her from the composer, and the bell goes down by itself. In each of the three sizes,
// leaving the capture `<KEY>-<width>` with the action center open. erplora.com's pushes (the customer's message, the
// number connected) run as its doors do (whatsapp-helpers.ts); nothing seeds erplora.com, so `a`'s photo stays as it
// was. What it creates (`e2e.` numbers and names, the number's row) is removed before and after.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { shown, THREE_SIZES as FLOW_VIEWPORTS } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { bellSays, bellTotal, featureNotice, noticeButton, noticeIn, openActionCenter } from './action-center';
import { capturedFitting } from './screen';
import { homeRead, spanishOwnerOnMyApps as spanishOwner, streamsQuiet as settled } from './home-helpers';
import { cleanUp, e2ePhone, keepPhoto, PREFIX, pushChannel, receive, restorePhoto } from './whatsapp-helpers';

const KEY = 'FIX-WHATSAPP_INBOX-SETUP-HOOKS';
const RUN = Date.now().toString(36);
/** The notice's title, in the singular for one customer. */
const waitingTitle = (count: number): string =>
  count === 1 ? '1 cliente de WhatsApp esperando respuesta' : `${count} clientes de WhatsApp esperando respuesta`;
const WAITING = /\d+ clientes? de WhatsApp esperando respuesta/;

test.beforeAll(() => {
  keepPhoto();
  cleanUp();
});
test.afterAll(() => {
  cleanUp();
  restorePhoto();
});

/** How many customers wait for an answer now, as the server says (`whatsapp_inbox.awaiting_reply`). */
async function waitingNow(context: BrowserContext): Promise<number> {
  const res = await api<{ counters: { key: string; count: number }[] }>(context, A, 'GET', '/home/bell');
  expect(res.status).toBe(200);
  return res.data.counters.find((counter) => counter.key === 'whatsapp_inbox.awaiting_reply')?.count ?? 0;
}

const rowOf = (page: Page, contact: string): Locator =>
  shown(page).locator('[data-testid=whatsapp-inbox-row]', { hasText: contact });
const panel = (page: Page): Locator => shown(page).locator('[data-testid=whatsapp-inbox-detail]');

FLOW_VIEWPORTS.forEach(({ label, width, height }) => {
  test(`WHATSAPP_INBOX-F09: the action center counts the customers waiting for an answer: a customer writing counts live, leads to the inbox and goes once answered — ${label}`, async ({
    browser,
  }) => {
    // erplora.com says the number is connected (each test again: a refused delivery may change it).
    pushChannel({ status: 'connected' });
    const phone = e2ePhone();
    const name = `${PREFIX}Lucía ${label} ${RUN}`;
    const { context, page, streams } = await spanishOwner(browser, { width, height });
    try {
      const [total, waiting] = await Promise.all([bellTotal(context), waitingNow(context)]);
      await homeRead(page, streams);
      await bellSays(page, total);
      const onTheHome = streams.length;

      // The customer writes: counted without a reload, over the stream already open (her message re-runs the bell).
      const { conversation_id: conversation } = receive(phone, 'Hola, ¿tenéis hora mañana a las 17:00?', name);
      await bellSays(page, total + 1);
      expect(streams.length, 'the message reached the bell without a new /api/live').toBe(onTheHome);

      // The capture: the Home with the action center open on the notice.
      const featured = await featureNotice(page, WAITING);
      await expect(featured.locator('h3')).toHaveText(waitingTitle(waiting + 1));
      const answer = noticeButton(featured, 'Contestar a los clientes');
      await expect(answer).toBeVisible();
      await capturedFitting(page, `${KEY}-${label}`, label);

      // Its button leads to the inbox, filtered to those waiting for an answer, where she is.
      await answer.click();
      await expect(page).toHaveURL(`${A}/whatsapp_inbox/inbox?awaiting_reply=true`);
      await rowOf(page, name).click();
      await expect(page).toHaveURL(new RegExp(`conversation=${conversation}`));
      const text = panel(page).locator('[data-testid=whatsapp-inbox-composer-text] textarea');
      await expect(text).toBeEnabled();
      await settled(streams);
      const inTheInbox = streams.length;

      // The owner answers from the composer: the bell, in the inbox's bar too, takes her away without a reload.
      await text.fill('¡Hola! Sí, a las 17:00 tenemos hueco.');
      await panel(page).locator('[data-testid=whatsapp-inbox-composer-send]').click();
      await expect(text).toHaveValue('');
      await bellSays(page, total);
      expect(streams.length, 'the answer reached the bell without a new /api/live').toBe(inTheInbox);
      expect(psql(`select last_message_direction from whatsapp_inbox_conversation where id = '${conversation}'`)).toBe('outbound');
      if (waiting === 0) await expect(noticeIn(await openActionCenter(page), WAITING)).toHaveCount(0);
    } finally {
      await context.close();
    }
  });
});

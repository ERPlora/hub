// flow: WHATSAPP_INBOX-F41
// The automatic reply keeps quiet in a conversation a person of the team has: with «Book a table» on, the owner answers a
// customer (from the inbox or from the phone) and the open conversation says the automatic reply is paused and until
// when; «Resume the automatic reply», an icon alone, takes the notice away; what the customer writes meanwhile starts no
// automatic reply. In three sizes, in Spanish.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { appsOnForTheFile } from './local-owner-apps';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { localOwner } from './reports-local-auth';
import { noHorizontalScroll, settled } from './service-helpers';
import { A } from './stack';
import { cleanUp, e2ePhone, keepPhoto, PREFIX, pushChannel, receive, restorePhoto } from './whatsapp-helpers';

const ANSWER = 'whatsapp_inbox/reservation_from_whatsapp';
const PAUSED = 'La respuesta automática está en pausa en esta conversación.';

const part = (page: Page, name: string) => shown(page).locator(`[data-testid=whatsapp-inbox-${name}]`);
const pausedIn = (messageId: string): string =>
  psql(`select payload->>'auto_reply_paused' from live_outboxevent where name = 'whatsapp_inbox.message.received' and payload->>'id' = '${messageId}'`);

async function switchTheAnswer(context: BrowserContext, action: 'enable' | 'disable'): Promise<void> {
  const answered = await api(context, A, 'POST', `/flow/recipes/${action}`, { recipe: ANSWER });
  expect(answered.status, JSON.stringify(answered.data)).toBe(200);
}

appsOnForTheFile(['customer', 'reservation', 'flow', 'whatsapp_inbox']);

test.beforeAll(() => {
  keepPhoto();
  cleanUp();
  pushChannel({ status: 'connected' });
});

test.afterAll(() => {
  cleanUp();
  restorePhoto();
});

for (const [index, size] of FLEET_SIZES.entries()) {
  const label = `${size.width}x${size.height}`;
  test(`the open conversation says the automatic reply is paused and resumes it (${label})`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await localOwner(browser, size, { language: 'es' });
    try {
      await switchTheAnswer(context, 'enable');
      const phone = e2ePhone();
      const name = `${PREFIX}Lucía`;
      // A minute ago: what leaves the phone within seconds is taken for its away message and pauses nothing.
      const sentAt = new Date(Date.now() - 60_000).toISOString();
      const first = receive(phone, 'Quiero una mesa para el sábado', name, { sent_at: sentAt });
      expect(pausedIn(first.id)).toBe('false');
      await page.goto(`/whatsapp_inbox/inbox?conversation=${first.conversation_id}`);
      await expect(part(page, 'message')).toHaveCount(1);
      await expect(part(page, 'auto-reply-paused')).toHaveCount(0);

      // The owner answers: from the inbox once, from the phone the other times.
      if (index === 0) {
        await part(page, 'composer-text').click();
        await page.keyboard.type('Hola Lucía, soy Luis. Te lo miro.');
        await part(page, 'composer-send').click();
      } else {
        receive(phone, 'Hola Lucía, soy Luis. Te lo miro.', '', { direction: 'outbound' });
      }
      await expect(part(page, 'auto-reply-paused')).toContainText(PAUSED);
      const resume = part(page, 'auto-reply-resume');
      await expect(resume).toHaveAttribute('title', 'Reanudar la respuesta automática');
      await part(page, 'auto-reply-paused').scrollIntoViewIfNeeded();
      await settled(page);
      await noHorizontalScroll(page, label);
      const box = (await resume.boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(size.width <= 640 ? 44 : 36);
      await capture(page, `whatsapp-auto-reply-paused-${label}`);

      expect(pausedIn(receive(phone, 'Somos 4', name).id)).toBe('true');
      await expect(part(page, 'message')).toHaveCount(3);

      await resume.click();
      await expect(part(page, 'auto-reply-paused')).toHaveCount(0);
      expect(pausedIn(receive(phone, 'A las 21', name).id)).toBe('false');
    } finally {
      await switchTheAnswer(context, 'disable');
      await context.close();
    }
  });
}

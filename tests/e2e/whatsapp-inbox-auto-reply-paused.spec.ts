// flow: WHATSAPP_INBOX-F41
// The agent keeps quiet in a conversation a person of the team has: the owner answers a customer (from the inbox or from the
// phone) and the open conversation says that the agent is paused and until when; «Let the agent answer again», an icon alone,
// takes the notice away; what the customer writes meanwhile is not handed to it. In three sizes, in Spanish.
import { expect, type Page, test } from '@playwright/test';

import { agentAtRest, agentInThePlan } from './agent-at-work';
import { capture } from './captures';
import { appsOnForTheFile } from './local-owner-apps';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { localOwner } from './reports-local-auth';
import { noHorizontalScroll, settled } from './service-helpers';
import { cleanUp, e2ePhone, keepPhoto, PREFIX, pushChannel, receive, restorePhoto } from './whatsapp-helpers';

const PAUSED = 'El agente está en pausa en esta conversación.';

const part = (page: Page, name: string) => shown(page).locator(`[data-testid=whatsapp-inbox-${name}]`);
const pausedIn = (messageId: string): string =>
  psql(`select payload->>'auto_reply_paused' from live_outboxevent where name = 'whatsapp_inbox.message.received' and payload->>'id' = '${messageId}'`);

appsOnForTheFile(['customer', 'whatsapp_inbox']);

test.beforeAll(() => {
  keepPhoto();
  cleanUp();
  pushChannel({ status: 'connected' });
  agentInThePlan();
});

test.afterAll(() => {
  cleanUp();
  agentAtRest();
  restorePhoto();
});

for (const [index, size] of FLEET_SIZES.entries()) {
  const label = `${size.width}x${size.height}`;
  test(`the open conversation says the agent is paused and resumes it (${label})`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await localOwner(browser, size, { language: 'es' });
    try {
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
      await expect(resume).toHaveAttribute('title', 'Que el agente vuelva a contestar');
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
      await context.close();
    }
  });
}

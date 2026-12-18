// flow: WHATSAPP_INBOX-F08 WHATSAPP_INBOX-F32
// The owner writes from the WhatsApp Business app of the phone to somebody who never wrote to the business: the
// conversation is in the inbox and its composer says that customer has not written yet, never that 24 hours have gone
// by since a message that does not exist, in the three sizes. Once the customer answers, the reply opens by itself.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { noHorizontalScroll, settled } from './service-helpers';
import { cleanUp, e2ePhone, keepPhoto, PREFIX, pushChannel, receive, restorePhoto } from './whatsapp-helpers';

const PHONE = e2ePhone();
const NEVER_WROTE =
  'Este cliente todavía no te ha escrito: WhatsApp solo deja escribirle primero con una plantilla aprobada. ' +
  'Cuando conteste podrás escribirle libremente durante 24 horas.';

test.beforeAll(() => keepPhoto());

test.afterAll(() => {
  cleanUp();
  restorePhoto();
});

test('a conversation the business started says the customer has not written yet, until the answer comes', async ({ browser }) => {
  test.setTimeout(180_000);
  pushChannel({ status: 'connected' });
  const { conversation_id: id } = receive(PHONE, 'Hola', '', { direction: 'outbound' });
  const { context, page } = await signedInSpanish(browser, THREE_SIZES[0], `/whatsapp_inbox/inbox?conversation=${id}`);
  try {
    await saveSessionForTheSweep(context);
    const part = (name: string) => shown(page).locator(`[data-testid=whatsapp-inbox-${name}]`);
    await expect(part('message-from-phone')).toHaveText('Desde el móvil');
    for (const viewport of THREE_SIZES) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await part('composer-closed').scrollIntoViewIfNeeded();
      await expect(part('composer-closed')).toHaveText(NEVER_WROTE);
      await expect(part('composer-send')).toHaveJSProperty('disabled', true);
      await expect(part('composer-template')).toHaveJSProperty('disabled', false);
      await settled(page);
      await noHorizontalScroll(page, viewport.label);
      await capture(page, `WHATSAPP-INBOX-CUSTOMER-HAS-NOT-WRITTEN-${viewport.label}`);
    }

    receive(PHONE, 'Hola, dime', `${PREFIX}Ana`);
    await expect(part('composer-closed')).toBeHidden();
    await expect(part('composer-window')).toContainText('Puedes escribir libremente hasta el');
  } finally {
    await context.close();
  }
});

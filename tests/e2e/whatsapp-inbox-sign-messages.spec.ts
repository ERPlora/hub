// flow: WHATSAPP_INBOX-F40 WHATSAPP_INBOX-F32
// The owner turns on «Sign messages with the name of whoever writes them» in Settings, seen in three sizes and still on
// after a reload; from then on what she writes in the inbox starts with her name, as the customer gets it. Turned off, the
// next message goes out as it was written. What it creates is named `e2e.…` and deleted after the file.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { cleanUp, e2ePhone, flowShots, keepPhoto, PREFIX, pushChannel, receive, restorePhoto } from './whatsapp-helpers';

const SETTINGS = '/whatsapp_inbox/settings';

const forgetTheSetting = () => psql('delete from whatsapp_inbox_settings');
const part = (page: Page, name: string): Locator => shown(page).locator(`[data-testid=whatsapp-inbox-${name}]`);

test.beforeAll(() => {
  keepPhoto();
  forgetTheSetting();
});

test.afterAll(() => {
  cleanUp();
  forgetTheSetting();
  restorePhoto();
});

/** Turns the signature on or off in Settings, and waits until the Hub has it. */
async function sign(page: Page, on: boolean): Promise<void> {
  await page.goto(SETTINGS);
  const toggle = part(page, 'settings-sign');
  await expect(toggle).toHaveJSProperty('checked', !on);
  const saved = page.waitForResponse((r) => r.url().endsWith('/api/whatsapp_inbox/settings') && r.request().method() === 'POST');
  await toggle.click();
  expect((await saved).ok()).toBe(true);
  await expect(toggle).toHaveJSProperty('checked', on);
}

/** Writes `text` in the conversation `id` and gives the bubble it leaves, by its last words. */
async function write(page: Page, id: string, text: string): Promise<Locator> {
  await page.goto(`/whatsapp_inbox/inbox?conversation=${id}`);
  await part(page, 'composer-text').click();
  await part(page, 'composer-text').locator('textarea').fill(text);
  await part(page, 'composer-send').click();
  const bubble = shown(page).locator('[data-testid=whatsapp-inbox-message][data-side=outbound]', { hasText: text });
  await expect(bubble).toBeVisible();
  return bubble.locator('.wa-bubble__body');
}

test('what a person writes is signed with their name while the business says so', async ({ browser }) => {
  test.setTimeout(180_000);
  pushChannel({ status: 'connected' });
  const { conversation_id: id } = receive(e2ePhone(), '¿Tenéis hora mañana?', `${PREFIX}Ana`);
  const { context, page } = await signedInSpanish(browser, THREE_SIZES[2], SETTINGS);
  try {
    await saveSessionForTheSweep(context);

    await sign(page, true);
    await page.reload();
    await expect(part(page, 'settings-sign')).toHaveJSProperty('checked', true);
    await flowShots(page, 'WHATSAPP_INBOX-F40', async () => {
      await expect(part(page, 'settings-messages')).toContainText('Firmar los mensajes con el nombre de quien escribe');
      await part(page, 'settings-sign').scrollIntoViewIfNeeded();
    });

    await expect(await write(page, id, 'Sí, a las 10.')).toHaveText(/^\*[^*\n]+\*\nSí, a las 10\.$/);
    await flowShots(page, 'WHATSAPP_INBOX-F40-message');

    await sign(page, false);
    await expect(await write(page, id, 'Te esperamos.')).toHaveText('Te esperamos.');
  } finally {
    await context.close();
  }
});

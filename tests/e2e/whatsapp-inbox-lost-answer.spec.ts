// flow: WHATSAPP_INBOX-F32
// A reply of the WhatsApp inbox whose answer never came back (the connection cut just after «Enviar»), in a computer's,
// a tablet's and a phone's size: the Hub kept it, the box keeps it with why, and another reply written over it goes
// out as a new message, in the thread and in what the Hub keeps, instead of the box emptying as if it had gone. What it
// creates is named `e2e.…` and deleted after the file.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { untilStill } from './still';
import { cleanUp, e2ePhone, keepPhoto, PREFIX, pushChannel, receive, restorePhoto } from './whatsapp-helpers';

test.describe.configure({ mode: 'serial' });

const LOST = 'Los domingos cerramos a las 2.';
const OTHER = 'Y sí, vendemos productos para el pelo.';

const part = (page: Page, name: string): Locator => shown(page).locator(`[data-testid=whatsapp-inbox-${name}]`);
const ours = (page: Page): Locator => shown(page).locator('[data-testid=whatsapp-inbox-message][data-side=outbound]');

test.beforeAll(() => {
  keepPhoto();
  pushChannel({ status: 'connected' });
});

test.afterAll(() => {
  cleanUp();
  restorePhoto();
});

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;

  test(`WHATSAPP_INBOX-F32: another reply written after one whose answer was lost goes out as a new message (${label})`, async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const { conversation_id: id } = receive(e2ePhone(), '¿Abrís el domingo?', `${PREFIX}Ana`);
    const { context, page } = await signedInSpanish(browser, size, `/whatsapp_inbox/inbox?conversation=${id}`);
    try {
      await saveSessionForTheSweep(context);
      let cut = true;
      await context.route('**/api/whatsapp_inbox/messages/send', async (route) => {
        if (!cut) return route.continue();
        cut = false;
        await route.fetch();
        await route.abort('connectionreset');
      });
      const box = part(page, 'composer-text').locator('textarea');

      await part(page, 'composer-text').click();
      await box.fill(LOST);
      await part(page, 'composer-send').click();
      await expect(part(page, 'composer-error')).toBeVisible();
      await expect(box).toHaveValue(LOST);
      await expect(ours(page).filter({ hasText: LOST })).toHaveCount(1);

      await box.fill(OTHER);
      // The first answer may be lost at once: «Enviar» again within a double tap would be taken for its repeat.
      await afterADoubleTap(page);
      await part(page, 'composer-send').click();
      await expect(box).toHaveValue('');
      await expect(part(page, 'composer-error')).toHaveCount(0);
      await expect(ours(page).filter({ hasText: OTHER })).toHaveCount(1);
      await expect(ours(page)).toHaveCount(2);
      const kept = psql(
        `select string_agg(body, '|' order by sent_at) from whatsapp_inbox_message where conversation_id = '${id}' and direction = 'outbound'`,
      );
      expect(kept).toBe(`${LOST}|${OTHER}`);
      await ours(page).filter({ hasText: OTHER }).scrollIntoViewIfNeeded();
      await untilStill(page);
      await capture(page, `whatsapp-lost-answer-${label}`);
    } finally {
      await context.close();
    }
  });
}

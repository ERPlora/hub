// flow: WHATSAPP_INBOX-F05 WHATSAPP_INBOX-F27
// What Meta sends as a code is said in Spanish, never by its code (hub#3965): a message of a type the screen does not
// know, in the list and in its bubble, and why Meta rejected a template, in the table and in its sheet. In the three
// sizes the fleet checks a screen at.
import { expect, type Page, test } from '@playwright/test';

import { formatPhone } from '../../base/frontend/lib/phone-display';
import { capture } from './captures';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { expectRowShows } from './opened-row';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { noHorizontalScroll } from './service-helpers';
import { cleanUp, e2ePhone, keepPhoto, PREFIX, pushChannel, receive, restorePhoto, template } from './whatsapp-helpers';

const TASK = 'FIX-HUB-WHATSAPP-META-CODES-ES';
const UNSEEN = 'Un mensaje que WhatsApp no deja ver aquí';
const TABLE = 'whatsapp-inbox-templates';

test.beforeAll(() => {
  keepPhoto();
  cleanUp();
});
test.afterAll(() => {
  cleanUp();
  restorePhoto();
});

/** The screen in each size, with `ready` in sight. */
async function shots(page: Page, key: string, ready: () => Promise<void>): Promise<void> {
  for (const size of FLEET_SIZES) {
    const label = `${size.width}x${size.height}`;
    await page.setViewportSize(size);
    await ready();
    await noHorizontalScroll(page, `${key} ${label}`);
    await capture(page, `${TASK}-${key}-${label}`);
  }
  await page.setViewportSize(FLEET_SIZES[0]);
}

test('WHATSAPP_INBOX-F05: a message of a type the screen does not know says WhatsApp does not show it', async ({ browser }) => {
  const phone = e2ePhone();
  const { conversation_id: conversation } = receive(phone, '', `${PREFIX}Noa`, { type: 'errors' });
  const { context, page } = await signedInSpanish(browser, FLEET_SIZES[0], '/whatsapp_inbox/inbox');
  try {
    await saveSessionForTheSweep(context);
    const row = shown(page).locator('[data-testid=whatsapp-inbox-row]', { hasText: formatPhone(phone) });
    await expect(row.locator('[data-testid=whatsapp-inbox-preview]')).toHaveText(UNSEEN);
    await shots(page, 'F05-list', () => expect(shown(page).locator('[data-testid=whatsapp-inbox-row]', { hasText: `${PREFIX}Noa` })).toBeVisible());

    await page.goto(`/whatsapp_inbox/inbox?conversation=${conversation}`);
    const kind = shown(page).locator('[data-testid=whatsapp-inbox-message-kind]');
    await expect(kind).toHaveText(UNSEEN);
    await shots(page, 'F05-thread', async () => {
      await kind.scrollIntoViewIfNeeded();
      await expect(kind).toBeVisible();
    });
  } finally {
    await context.close();
  }
});

test('WHATSAPP_INBOX-F27: a rejected template says why in Spanish, and one with a reason the Hub does not know where to read it', async ({ browser }) => {
  const stamp = Date.now().toString(36);
  const [format, unknown] = [`e2e_formato_${stamp}`, `e2e_motivo_${stamp}`];
  pushChannel({
    status: 'connected',
    templates: [
      template(format, { status: 'REJECTED', rejected_reason: 'INVALID_FORMAT' }),
      template(unknown, { status: 'REJECTED', rejected_reason: 'BRAND_NEW' }),
    ],
  });
  const idOf = (name: string): string => psql(`select id from whatsapp_inbox_template where name = '${name}' and deleted_at is null`);
  const { context, page } = await signedInSpanish(browser, FLEET_SIZES[0], '/whatsapp_inbox/settings');
  try {
    await shown(page).locator(`[data-testid=${TABLE}-search] input`).fill(stamp);
    const rowOf = (name: string) => shown(page).locator(`[data-testid=${TABLE}-row]`, { hasText: name });
    await expect(rowOf(format)).toContainText('Rechazada · Motivo de Meta: su formato no es válido');
    await expect(rowOf(unknown)).toContainText('Rechazada · Motivo de Meta: consúltalo en WhatsApp Manager');
    await shots(page, 'F27', () => expectRowShows(page, TABLE, idOf(format), 'Motivo de Meta: su formato no es válido'));

    await rowOf(format).click();
    const sheet = page.locator('ion-modal[data-testid=whatsapp-inbox-template-editor]');
    await expect(sheet).toContainText('Motivo de Meta: su formato no es válido');
    await shots(page, 'F27-sheet', () => expect(sheet).toBeVisible());
  } finally {
    await context.close();
  }
});

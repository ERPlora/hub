// flow: WHATSAPP_INBOX-F32 WHATSAPP_INBOX-F33 WHATSAPP_INBOX-F36
// A reply or a note half written in the WhatsApp inbox, in a computer's, a tablet's and a phone's size: it stays in its
// own conversation while the person opens another one, closes the panel or goes Back; a refused send keeps it and a sent
// one empties it; leaving the inbox (the bar's Back, «My apps», a reload) asks first, and what was discarded is gone.
// Nothing leaves the Hub: the page's send is answered here. The preview of a template reads in every palette, light and
// dark. What it creates is named `e2e.…` and deleted after the file.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { askedByTheBrowser, browserBack } from './browser-back-helpers';
import { capture } from './captures';
import { contrastOnScreen } from './chat-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { noHorizontalScroll } from './service-helpers';
import { A } from './stack';
import { untilStill } from './still';
import { openFromMyApps } from './topbar';
import { askedQuestion, discardedOnTheWayOut, noQuestion } from './unsaved-back-helpers';
import { cleanUp, e2ePhone, keepPhoto, PREFIX, pushChannel, receive, restorePhoto, template } from './whatsapp-helpers';

const INBOX = `${A}/whatsapp_inbox/inbox`;
const REPLY = 'Sí, mañana a las 10 tenemos hueco.';
const NOTE = 'Prefiere las tardes.';
const PALETTES = ['', 'corporate', 'forest', 'minimal', 'ocean', 'terracotta', 'violet'];

let ana = '';
let bea = '';

const part = (page: Page, name: string): Locator => shown(page).locator(`[data-testid=whatsapp-inbox-${name}]`);
const text = (page: Page): Locator => part(page, 'composer-text').locator('textarea');
const note = (page: Page): Locator => part(page, 'composer-note').locator('textarea');

async function openRow(page: Page, id: string, name: string): Promise<void> {
  await shown(page).locator(`[data-testid=whatsapp-inbox-row][data-id="${id}"]`).click();
  await expect(part(page, 'detail-name')).toHaveText(`${PREFIX}${name}`);
  await untilStill(page);
}

/** What the page sends, answered here: refused first, then taken. Nothing reaches the Hub, let alone a phone. */
async function answerSends(context: BrowserContext): Promise<unknown[]> {
  const sent: unknown[] = [];
  await context.route('**/api/whatsapp_inbox/messages/send', async (route) => {
    sent.push(route.request().postDataJSON());
    if (sent.length === 1) {
      await route.fulfill({ status: 503, json: { error: { code: 'service_unavailable', message: 'El Hub no contesta.' } } });
    } else {
      await route.fulfill({ status: 201, json: { id: 'm1', status: 'queued' } });
    }
  });
  return sent;
}

test.afterAll(() => {
  cleanUp();
  restorePhoto();
});

test.beforeAll(() => {
  keepPhoto();
  pushChannel({ status: 'connected', templates: [template('e2e_recordatorio')] });
  ana = receive(e2ePhone(), '¿Tenéis hora mañana?', `${PREFIX}Ana`).conversation_id;
  bea = receive(e2ePhone(), '¿Cuánto cuesta el tinte?', `${PREFIX}Bea`).conversation_id;
});

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;

  test(`what is written stays in its conversation, and leaving the inbox asks (${label})`, async ({ browser }) => {
    test.setTimeout(150_000);
    const { context, page } = await signedInSpanish(browser, size, '/whatsapp_inbox/inbox');
    try {
      await saveSessionForTheSweep(context);
      const sent = await answerSends(context);

      await openRow(page, ana, 'Ana');
      await text(page).click();
      await text(page).pressSequentially(REPLY);
      await openRow(page, bea, 'Bea');
      await expect(text(page)).toHaveValue('');
      await part(page, 'composer-mode-note').click();
      await note(page).fill(NOTE);

      // «Close» and the browser's Back close the panel without asking: nothing is lost.
      await part(page, 'detail-close').click();
      await expect(part(page, 'detail')).toBeHidden();
      await noQuestion(page);
      await openRow(page, ana, 'Ana');
      await expect(text(page)).toHaveValue(REPLY);
      await browserBack(page);
      await expect(part(page, 'detail')).toBeHidden();
      await noQuestion(page);
      await openRow(page, bea, 'Bea');
      await expect(note(page)).toHaveValue(NOTE);
      await openRow(page, ana, 'Ana');
      await expect(text(page)).toHaveValue(REPLY);
      await part(page, 'composer').scrollIntoViewIfNeeded();
      await noHorizontalScroll(page, label);
      await capture(page, `whatsapp-unsent-kept-${label}`);

      // Every way out asks, and «Seguir editando» leaves it as it was.
      const ways: [string, () => Promise<unknown>][] = [
        ['the bar’s Back', () => shown(page).locator('[data-testid=topbar-back]').click()],
        ['«Mis apps»', () => openFromMyApps(page, 'Clientes')],
      ];
      for (const [way, leave] of ways) {
        const asked = await askedQuestion(page, leave, way);
        await capture(page, `whatsapp-unsent-asks-${label}`);
        await asked.locator('.ep-form-modal__cancel').click();
        await noQuestion(page);
        await expect(text(page), way).toHaveValue(REPLY);
      }
      expect(await askedByTheBrowser(page, 'stay', (timeout) => page.reload({ timeout })), 'a reload').toBe(true);
      await expect(text(page)).toHaveValue(REPLY);

      // Refused, it stays with why; sent, the box is empty. It goes to whom it was written for, with one key.
      await part(page, 'composer-send').click();
      await expect(part(page, 'composer-error')).toContainText('El Hub no contesta.');
      await expect(text(page)).toHaveValue(REPLY);
      await part(page, 'composer-retry').click();
      await expect(text(page)).toHaveValue('');
      expect(sent).toMatchObject([{ id: ana, text: REPLY }, { id: ana, text: REPLY }]);
      const [first, second] = sent as { client_message_id: string }[];
      expect(second.client_message_id).toBe(first.client_message_id);

      // Bea's note still holds the inbox; discarded, it is gone on the way back and nothing asks.
      await discardedOnTheWayOut(page, 'Bandeja de WhatsApp');
      await openRow(page, bea, 'Bea');
      await part(page, 'composer-mode-note').click();
      await expect(note(page)).toHaveValue('');
      await openFromMyApps(page, 'Clientes');
      await expect(page).toHaveURL(/\/customer\//);
      await noQuestion(page);
    } finally {
      await context.close();
    }
  });

  test(`a template half filled asks before Back closes it, and its preview reads in every palette (${label})`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { context, page } = await signedInSpanish(browser, size, `/whatsapp_inbox/inbox?conversation=${ana}`);
    try {
      await expect(page).toHaveURL(`${INBOX}?conversation=${ana}`);
      await part(page, 'composer-template').click();
      const form = page.locator('ion-modal[data-testid=whatsapp-inbox-template-form]');
      await form.locator('ion-radio', { hasText: 'e2e_recordatorio' }).click();
      const variable = form.locator('[data-testid=whatsapp-inbox-template-variable-1] input');
      await variable.fill('Ana');
      const asked = await askedQuestion(page, () => browserBack(page));
      await asked.locator('.ep-form-modal__cancel').click();
      await noQuestion(page);
      await expect(variable).toHaveValue('Ana');

      const preview = form.locator('[data-testid=whatsapp-inbox-template-preview]');
      await expect(preview).toContainText('Hola Ana, te esperamos mañana.');
      for (const palette of PALETTES) {
        for (const dark of [false, true]) {
          await page.evaluate(
            ([id, on]) => {
              const root = document.documentElement;
              root.classList.toggle('ion-palette-dark', on as boolean);
              if (id) root.setAttribute('data-ep-palette', id as string);
              else root.removeAttribute('data-ep-palette');
            },
            [palette, dark] as const,
          );
          const look = `${palette || 'erplora'} ${dark ? 'dark' : 'light'}`;
          await untilStill(page);
          expect.soft(await contrastOnScreen(preview.locator('span')), `«Vista previa», ${look}`).toBeGreaterThanOrEqual(4.5);
          expect.soft(await contrastOnScreen(preview.locator('p')), `the message, ${look}`).toBeGreaterThanOrEqual(4.5);
          if ((!palette && !dark) || (palette === 'minimal' && dark)) {
            await preview.scrollIntoViewIfNeeded();
            await capture(page, `whatsapp-template-preview-${palette || 'erplora'}-${dark ? 'dark' : 'light'}-${label}`);
          }
        }
      }
    } finally {
      await context.close();
    }
  });
}

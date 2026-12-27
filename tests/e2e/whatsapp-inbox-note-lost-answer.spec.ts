// flow: WHATSAPP_INBOX-F36
// The answer of «Añadir nota» lost on its way in Chrome, the connection cut after the server kept the note: the composer
// says that it could not be confirmed, with the note still written, also after opening another conversation; pressing
// again leaves one note in the thread and an empty box, and leaving the inbox then asks nothing.
import { expect, test } from '@playwright/test';

import { pressedTwice } from './lost-answer';
import { signedInSpanish } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { untilStill } from './still';
import { openFromMyApps } from './topbar';
import { noQuestion } from './unsaved-back-helpers';
import { cleanUp, e2ePhone, keepPhoto, PREFIX, pushChannel, receive, restorePhoto } from './whatsapp-helpers';

const NOTE = `Prefiere las tardes ${Date.now()}`;
const SAID = 'No hemos podido confirmar si la nota se añadió. Si vuelves a añadirla no se duplicará.';

let ana = '';
let bea = '';

test.beforeAll(() => {
  keepPhoto();
  pushChannel({ status: 'connected' });
  ana = receive(e2ePhone(), '¿Tenéis hora mañana?', `${PREFIX}Ana`).conversation_id;
  bea = receive(e2ePhone(), '¿Cuánto cuesta el tinte?', `${PREFIX}Bea`).conversation_id;
});

test.afterAll(() => {
  cleanUp();
  restorePhoto();
});

test('WHATSAPP_INBOX-F36: «Añadir nota» after a lost answer adds the note once', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/whatsapp_inbox/inbox');
  try {
    const part = (name: string) => shown(page).locator(`[data-testid=whatsapp-inbox-${name}]`);
    const openRow = async (id: string, name: string) => {
      await shown(page).locator(`[data-testid=whatsapp-inbox-row][data-id="${id}"]`).click();
      await expect(part('detail-name')).toHaveText(`${PREFIX}${name}`);
      await untilStill(page);
    };
    const box = part('composer-note').locator('textarea');
    const added = part('detail').locator('[data-testid^=whatsapp-inbox-note-]', { hasText: NOTE });

    await openRow(ana, 'Ana');
    await part('composer-mode-note').click();
    await box.fill(NOTE);
    await pressedTwice(
      page,
      {
        submit: part('composer-add-note'),
        notice: part('composer-note-error'),
        scrolls: true,
        settled: async () => {
          await expect(added).toHaveCount(1);
          await openRow(bea, 'Bea');
          await expect(part('composer-note-error')).toHaveCount(0);
          await openRow(ana, 'Ana');
          await expect(box).toHaveValue(NOTE);
          await expect(added).toHaveCount(1);
        },
      },
      { path: '/whatsapp_inbox/notes', status: 201, said: SAID, capture: 'whatsapp-note' },
    );
    await expect(box).toHaveValue('');
    await expect(added).toHaveCount(1);
    expect(psql(`select count(*) from whatsapp_inbox_note where text = '${NOTE}'`)).toBe('1');

    await openFromMyApps(page, 'Clientes');
    await expect(page).toHaveURL(/\/customer\//);
    await noQuestion(page);
  } finally {
    await context.close();
  }
});

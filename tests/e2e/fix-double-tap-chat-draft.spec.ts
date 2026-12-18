// flow: CHAT-F07
// On the chat page, a file chosen before sending is taken off with the ✕ of its chip; the chips after it move up into
// its place. A phone repeats a tap about 0.15 s after the first, on the same spot, and the repeat took off the chip
// that moved under the finger too. By touch, on a phone, a double tap on a ✕ takes off only that file.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { chatSpec, draftFiles, openChat, photo, startChat } from './chat-helpers';
import { touchTwice } from './click-landing';
import { shown } from './page-on-view';
import { settled } from './still';

chatSpec();
/** The window of the phone the QA saw it on. */
const PHONE = { width: 412, height: 915 };

test('CHAT-F07: a double tap on ✕ of a file chosen takes off that one, not the one that moves into its place', async ({ browser }) => {
  const context = await browser.newContext({ viewport: PHONE, locale: 'es-ES', hasTouch: true });
  try {
    const page = await context.newPage();
    await openChat(page);
    await startChat(page, `dedo.${Date.now()}@cliente.example`, 'Os mando unas fotos del color.');
    const names = [1, 2, 3, 4, 5].map((n) => `tono-${n}.png`);
    await shown(page).getByTestId('support-chat-attach-input').setInputFiles(await Promise.all(names.map((name) => photo(page, name))));
    await expect(draftFiles(page)).toHaveCount(5);

    await touchTwice(page, draftFiles(page).nth(2).getByTestId('support-chat-draft-remove'));
    await settled(page);
    await capture(page, `FIX-HUB-3733-CHAT-DRAFT-${PHONE.width}x${PHONE.height}`);

    await expect(draftFiles(page)).toHaveCount(4);
    await expect(draftFiles(page)).toContainText(['tono-1.png', 'tono-2.png', 'tono-4.png', 'tono-5.png']);
  } finally {
    await context.close();
  }
});

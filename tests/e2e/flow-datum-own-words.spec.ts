// flow: FLOW-F11
// Automations names a datum by the words its own action gives it, never with the sense the same name has in another
// app: the place of a new category and the order of the email inbox's conversations are «Orden» ("Sort order") in
// «Añadir información», never a «Pedido» of Sales; and who a read email was sent to is «Para» ("Sent to") in
// «¿Qué dato?», never the «Hasta» of a range of dates. In English and in Spanish, at the three sizes. Nothing is saved.
import { expect, type Locator, test } from '@playwright/test';

import { choose, newAutomationIn, option, withAppsOn } from './flow-helpers';
import { capture, horizontalOverflow } from './helpers';
import { THREE_SIZES } from './screen';

const LANGUAGES = [
  { code: 'en', order: 'Sort order', sentTo: 'Sent to', read: 'Read an email' },
  { code: 'es', order: 'Orden', sentTo: 'Para', read: 'Leer un correo' },
] as const;

/** A step `id` of `operation` added to `editor` («Do something» or «Look something up», by `kind`). */
async function added(editor: Locator, kind: 'command' | 'query', id: string, operation: string): Promise<void> {
  await editor.locator(`[data-testid=flow-editor-add-${kind}]`).click();
  await editor.locator(`[data-testid=flow-step-action-${id}] input`).click();
  await option(editor.page(), `flow-step-action-${id}`, operation).click();
}

/** The datum `field` of the step `id`, added through «Add information» by `words`, which its box then says. */
async function addedInfo(editor: Locator, id: string, field: string, words: string): Promise<void> {
  await choose(editor.page(), `flow-step-addinfo-${id}`, words);
  await expect(editor.locator(`[data-testid=flow-step-param-${id}-${field}]`)).toContainText(words);
}

for (const language of LANGUAGES) {
  for (const size of THREE_SIZES) {
    const at = `${size.width}x${size.height}`;
    test(`a datum goes by the words its own action gives it, in ${language.code} at ${at}`, async ({ browser }) => {
      await withAppsOn({ browser, viewport: size, apps: ['email_inbox', 'inventory', 'task'] }, async (page) => {
        const editor = await newAutomationIn(page, language.code);
        await added(editor, 'command', 's1', 'inventory.category.create');
        await addedInfo(editor, 's1', 'order', language.order);
        await added(editor, 'query', 's2', 'email_inbox.conversation.list');
        await addedInfo(editor, 's2', 'order', language.order);
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await capture(page, `FIX-FLOW-DATUM-OWN-WORDS-order-${language.code}-${at}`);

        await added(editor, 'query', 's3', 'email_inbox.message.get');
        await added(editor, 'command', 's4', 'task.task.create');
        await editor.locator('[data-testid=flow-step-param-s4-title-insert]').click();
        const datum = page.locator('[data-testid="flow-picker-steps.s3.to"]');
        await expect(datum).toContainText(`3. ${language.read} › ${language.sentTo}`);
        await datum.scrollIntoViewIfNeeded();
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await capture(page, `FIX-FLOW-DATUM-OWN-WORDS-sent-to-${language.code}-${at}`);
      });
    });
  }
}

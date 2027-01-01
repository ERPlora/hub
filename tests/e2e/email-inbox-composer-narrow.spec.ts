// flow: EMAIL_INBOX-F12
// Folded at the foot of a conversation, the line that invites to reply reads whole beside its three shortcuts on a phone
// drawn in Roboto, as Android draws it, from 320 to 412 px, in Spanish and in English: on one line, with the internal
// note's button inside the phone and the page still. Against the run's fake mail servers (email-inbox-helpers.ts).
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { inboxWithCustomerEmail, openContact, ownerAt, replyComposer } from './email-inbox-helpers';
import { noHorizontalScroll } from './service-helpers';
import { A } from './stack';
import { settled } from './still';
import { inRoboto, measureInOneFont } from './one-font';
import { cutTexts } from './text-cut';

const RUN = Date.now();

inboxWithCustomerEmail('citas@salon.example', {
  from: `Marta Gil <marta.${RUN}@cliente.example>`,
  subject: `Cita del sábado ${RUN}`,
  messageId: `sabado-${RUN}@cliente.example`,
  text: '¿Tenéis hueco el sábado por la mañana?',
});

const WIDTHS = [320, 360, 375, 390, 412];

for (const { language, words } of [
  { language: 'es', words: 'Responder…' },
  { language: 'en', words: 'Write a reply…' },
]) {
  test(`folded, «${words}» reads whole beside its shortcuts on every phone in Roboto, in ${language}`, async ({ browser }) => {
    const { context, page } = await ownerAt(browser);
    await measureInOneFont(context);
    await context.addCookies([{ name: 'django_language', value: language, domain: new URL(A).hostname, path: '/' }]);
    await page.setViewportSize({ width: WIDTHS[0], height: 780 });
    await page.reload();
    expect(await inRoboto(page), 'measured in Roboto').toBe(true);
    await openContact(page, 'Marta');
    const composer = replyComposer(page);
    const invite = composer.locator('[data-testid=email-inbox-composer-invite]');
    const note = composer.locator('[data-testid=email-inbox-composer-shortcut-note]');
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 780 });
      await composer.scrollIntoViewIfNeeded();
      await settled(page);
      await capture(page, `email-inbox-composer-folded-${language}-${width}x780`);
      // Measured with the page at its left edge: scrolling a control into view may have moved it sideways.
      const edge = await note.evaluate((button) => {
        const scroller = button.closest('ion-content')?.shadowRoot?.querySelector('[part~="scroll"]');
        if (scroller) scroller.scrollLeft = 0;
        document.documentElement.scrollLeft = 0;
        return button.getBoundingClientRect().right;
      });
      expect(edge, `the internal note’s button ends inside a phone of ${width}`).toBeLessThanOrEqual(width);
      expect(await cutTexts(page, '', '[data-testid=email-inbox-composer]'), `texts cut at ${width}`).toEqual([]);
      expect((await invite.boundingBox())?.height, `one line at ${width}`).toBe(48);
      await noHorizontalScroll(page, `${width}x780`);
    }
    await expect(invite).toHaveText(words);
  });
}

// flow: EMAIL_INBOX-F12
// Folded at the foot of a conversation, «Escribe una respuesta…» and its shortcuts fit a phone of 360 drawn in Roboto,
// as Android draws it: the line cuts its words with «…» instead of pushing the internal note's button past the edge,
// and the page does not move sideways. Against the run's fake mail servers (email-inbox-helpers.ts), in Spanish.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { inboxWithCustomerEmail, openContact, ownerAt, replyComposer } from './email-inbox-helpers';
import { noHorizontalScroll } from './service-helpers';
import { settled } from './still';
import { inRoboto, measureInOneFont } from './text-cut';

const RUN = Date.now();

inboxWithCustomerEmail('citas@salon.example', {
  from: `Marta Gil <marta.${RUN}@cliente.example>`,
  subject: `Cita del sábado ${RUN}`,
  messageId: `sabado-${RUN}@cliente.example`,
  text: '¿Tenéis hueco el sábado por la mañana?',
});

test('folded, «Escribe una respuesta…» and its shortcuts fit a phone of 360 in Roboto', async ({ browser }) => {
  const { context, page } = await ownerAt(browser);
  await measureInOneFont(context);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.reload();
  expect(await inRoboto(page), 'measured in Roboto').toBe(true);
  await openContact(page, 'Marta');
  const composer = replyComposer(page);
  const invite = composer.locator('[data-testid=email-inbox-composer-invite]');
  const note = composer.locator('[data-testid=email-inbox-composer-shortcut-note]');
  await composer.scrollIntoViewIfNeeded();
  await settled(page);
  await expect(invite).toHaveText('Escribe una respuesta…');
  // Measured with the page at its left edge: scrolling a control into view may have moved it sideways.
  const edge = await note.evaluate((button) => {
    const scroller = button.closest('ion-content')?.shadowRoot?.querySelector('[part~="scroll"]');
    if (scroller) scroller.scrollLeft = 0;
    document.documentElement.scrollLeft = 0;
    return button.getBoundingClientRect().right;
  });
  expect(edge, 'the internal note’s button ends inside the phone').toBeLessThanOrEqual(360);
  await noHorizontalScroll(page, '360x780');
  await capture(page, 'email-inbox-composer-folded-360x780');
});

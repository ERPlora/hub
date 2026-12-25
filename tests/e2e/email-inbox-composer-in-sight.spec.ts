// flow: EMAIL_INBOX-F17 EMAIL_INBOX-F32
// The composer opens at the end of the thread, far from the buttons at its top: forwarding from there brings it into
// view, and so does «Keep editing» when the person was about to leave a note half written. Against the run's fake mail
// servers (email-inbox-helpers.ts), at a desk, a tablet and a phone, in Spanish.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { inboxWithCustomerEmail, openContact, openedConversation as opened, ownerAt, replyComposer } from './email-inbox-helpers';
import { REVIEW_SIZES } from './service-helpers';
import { settled } from './still';

const RUN = Date.now();
const LONG = Array.from({ length: 90 }, (_, i) => `Línea ${i + 1}: seguimos hablando de la cena de empresa.`).join('\n\n');
const SIZES = REVIEW_SIZES.filter(({ label }) => ['1440x900', '820x1180', '375x667'].includes(label));

inboxWithCustomerEmail('citas@salon.example', {
  from: `Lucía Ferrer <lucia.${RUN}@cliente.example>`,
  subject: `Cena larga ${RUN}`,
  messageId: `larga-${RUN}@cliente.example`,
  text: LONG,
});

async function inSight(page: Page, said: Locator): Promise<void> {
  await expect(said).toBeInViewport();
  await settled(page);
  await expect(said, 'once still').toBeInViewport();
}

for (const size of SIZES) {
  test(`«Reenviar» at the top of a long thread brings the forward into view at ${size.label}`, async ({ browser }) => {
    const { page } = await ownerAt(browser);
    await page.setViewportSize(size);
    await openContact(page, 'Lucía');
    const forward = opened(page).locator('[data-testid=email-inbox-forward]');
    const button = opened(page).locator('[data-testid=email-inbox-head-forward]');
    await button.scrollIntoViewIfNeeded();
    await button.click();
    await inSight(page, forward.locator('[data-testid=email-inbox-forward-to-input]'));
    await capture(page, `email-inbox-forward-in-sight-${size.label}`);
  });

  test(`«Seguir editando» goes back to the note half written at ${size.label}`, async ({ browser }) => {
    const { page } = await ownerAt(browser);
    await page.setViewportSize(size);
    await openContact(page, 'Lucía');
    const composer = replyComposer(page);
    await composer.locator('[data-testid=email-inbox-composer-invite]').click();
    await composer.locator('[data-testid=email-inbox-composer-mode]').click();
    await page.getByTestId('email-inbox-composer-mode-note').click();
    const note = composer.locator('[data-testid=email-inbox-composer-note] textarea');
    await note.fill('Llamar antes del viernes');
    const close = opened(page).locator('[data-testid=email-inbox-conversation-close]');
    await close.scrollIntoViewIfNeeded();
    await settled(page);
    await expect(note).not.toBeInViewport();
    await close.click();
    await page.getByRole('button', { name: 'Seguir editando' }).click();
    await inSight(page, note);
    await expect(note).toHaveValue('Llamar antes del viernes');
    await capture(page, `email-inbox-note-in-sight-${size.label}`);
  });
}

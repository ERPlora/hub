// flow: EMAIL_INBOX-F27 EMAIL_INBOX-F24
// «Undo» of a new email pressed from Home, in a hidden Chrome against the run's fake mail servers
// (email-inbox-helpers.ts): the side menu's «Home» leaves no inbox under it, so «Undo» pressed a few seconds later
// opens the inbox again from scratch, with the person's accounts still on their way, and the new email's page shows
// what was written, kept as a draft. In the three sizes, in Spanish.
import { expect, test } from '@playwright/test';

import { eachSpecOwnsTheInbox, ownerAt } from './email-inbox-helpers';
import { testid } from './page-on-view';
import { capturedAtSizes } from './service-helpers';
import { fromSideMenu } from './topbar';

const RUN = Date.now();
const TO = 'comercial@distribuciones.example';
const TEXT = 'Os paso el pedido de la semana.';
const SIZES = [
  { label: '1440x900', width: 1440, height: 900 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '375x667', width: 375, height: 667 },
] as const;

eachSpecOwnsTheInbox({ connect: 'citas@salon.example' });

for (const size of SIZES) {
  test(`«Undo» pressed from Home opens the new email as it was written, at ${size.label}`, async ({ browser }) => {
    const { page } = await ownerAt(browser);
    await page.setViewportSize(size);
    const subject = `Pedido ${RUN} ${size.label}`;
    await testid(page, 'email-inbox-primary-action').click();
    const to = testid(page, 'email-inbox-composer-to-input');
    await to.fill(TO);
    await to.press('Enter');
    await testid(page, 'email-inbox-composer-subject').locator('input').fill(subject);
    await testid(page, 'email-inbox-composer-text').locator('textarea').fill(TEXT);
    await expect(testid(page, 'email-inbox-composer-status')).toContainText('Borrador guardado', { timeout: 15_000 });
    await testid(page, 'email-inbox-composer-send').click();
    const notice = page.getByTestId('toast').filter({ hasText: 'Enviado' }).first();
    await expect(notice).toBeVisible();

    await fromSideMenu(page, 'home');
    await expect(testid(page, 'home-my-apps')).toBeVisible();
    // A few seconds on Home, as a person takes: the page has let go of what the inbox followed, its accounts too.
    await page.waitForTimeout(3_000);
    await notice.getByRole('button', { name: 'Deshacer' }).click();

    const compose = testid(page, 'email-inbox-compose');
    await expect(compose.locator('[data-testid=email-inbox-composer-subject] input')).toHaveValue(subject, { timeout: 15_000 });
    await expect(compose.locator('[data-testid=email-inbox-composer-text] textarea')).toHaveValue(TEXT);
    await expect(compose.locator('[data-testid=email-inbox-composer-to-chip-0]')).toContainText(TO);
    await expect(compose.locator('[data-testid=email-inbox-composer-status]')).toContainText('Borrador guardado');
    await capturedAtSizes(page, 'email-inbox-undo-from-home', [size], () => expect(compose.locator('[data-testid=email-inbox-composer-send]')).toBeVisible());
  });
}

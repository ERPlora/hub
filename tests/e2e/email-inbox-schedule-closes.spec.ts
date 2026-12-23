// flow: EMAIL_INBOX-F28
// Scheduling a new email with «Pick date and time», in a hidden Chrome against the run's fake mail servers
// (email-inbox-helpers.ts): its page closes, the notice says when it leaves and nothing asks to discard changes, since
// there is nothing left unsaved. In the three sizes, in Spanish.
import { expect, test } from '@playwright/test';

import { pickTime } from './date-time-fields';
import { eachSpecOwnsTheInbox, INBOX_SIZES as SIZES, ownerAt } from './email-inbox-helpers';
import { testid } from './page-on-view';
import { capturedAtSizes } from './service-helpers';

eachSpecOwnsTheInbox({ connect: 'citas@salon.example' });

const DIALOG = 'email-inbox-composer-later-dialog';

for (const size of SIZES) {
  test(`a new email scheduled for another day closes without a question, at ${size.label}`, async ({ browser }) => {
    const { page } = await ownerAt(browser);
    await page.setViewportSize(size);
    await testid(page, 'email-inbox-primary-action').click();
    const to = testid(page, 'email-inbox-composer-to-input');
    await to.fill('comercial@distribuciones.example');
    await to.press('Enter');
    await testid(page, 'email-inbox-composer-subject').locator('input').fill(`Pedido ${size.label}`);
    await testid(page, 'email-inbox-composer-text').locator('textarea').fill('Os paso el pedido de la semana.');
    await testid(page, 'email-inbox-composer-later').click();
    await page.getByTestId('email-inbox-composer-later-pick').click();
    await pickTime(page, page.getByTestId(`${DIALOG}-at-time`), '10:30');
    await page.getByTestId(`${DIALOG}-submit`).click();

    await expect(page.getByTestId('toast').filter({ hasText: 'Programado para el' }).first()).toContainText('10:30');
    await expect(testid(page, 'email-inbox-compose')).toHaveCount(0);
    // The question came once the page of the email had gone, within its closing.
    await page.waitForTimeout(1_000);
    await expect(page.locator('.ep-confirm-dialog')).toHaveCount(0);
    await capturedAtSizes(page, 'email-inbox-scheduled-new-closed', [size], () => expect(testid(page, 'email-inbox-order')).toBeVisible());
  });
}

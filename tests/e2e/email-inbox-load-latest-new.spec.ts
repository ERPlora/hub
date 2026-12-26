// flow: EMAIL_INBOX-F24
// «Load the latest» on a new email started in that same page, in a hidden Chrome against the run's fake mail servers
// (email-inbox-helpers.ts): kept once, the same email goes on in a second tab; back in the first, what is typed there is
// refused as changed elsewhere, and «Load the latest» brings what the second tab kept, with its address and subject,
// not a blank «New email». In the three sizes, in Spanish.
import { expect, type Page, test } from '@playwright/test';

import { eachSpecOwnsTheInbox, INBOX_SIZES as SIZES, ownerAt } from './email-inbox-helpers';
import { testid } from './page-on-view';
import { capturedAtSizes } from './service-helpers';

const RUN = Date.now();
const TO = 'comercial@distribuciones.example';

eachSpecOwnsTheInbox({ connect: 'citas@salon.example' });

const text = (page: Page) => testid(page, 'email-inbox-composer-text').locator('textarea');
/** The Hub's answer to the save that keeps `words`. */
const saveOf = (page: Page, words: string) =>
  page.waitForResponse((response) => response.url().includes('/api/email_inbox/drafts/save') && (response.request().postData() ?? '').includes(words), {
    timeout: 15_000,
  });

for (const size of SIZES) {
  test(`«Load the latest» brings a new email started in the same page as kept elsewhere, at ${size.label}`, async ({ browser }) => {
    const { context, page } = await ownerAt(browser);
    await page.setViewportSize(size);
    const subject = `Pedido ${RUN} ${size.label}`;
    await testid(page, 'email-inbox-primary-action').click();
    const to = testid(page, 'email-inbox-composer-to-input');
    await to.fill(TO);
    await to.press('Enter');
    await testid(page, 'email-inbox-composer-subject').locator('input').fill(subject);
    const first = saveOf(page, 'Base');
    await text(page).fill('Base');
    expect((await first).ok()).toBe(true);
    await expect(page).not.toHaveURL(/compose=new/);

    const other = await context.newPage();
    await other.setViewportSize(size);
    await other.goto(page.url());
    await expect(text(other)).toHaveValue('Base', { timeout: 15_000 });
    const second = saveOf(other, 'Desde la segunda');
    await text(other).fill('Desde la segunda');
    expect((await second).ok()).toBe(true);
    await other.close();

    await page.bringToFront();
    await text(page).fill('Desde la primera');
    const conflict = testid(page, 'email-inbox-composer-conflict');
    await expect(conflict).toContainText('Este borrador ha cambiado en otra pestaña o en otro dispositivo.', { timeout: 15_000 });
    await testid(page, 'email-inbox-composer-load-latest').click();

    await expect(text(page)).toHaveValue('Desde la segunda');
    await expect(testid(page, 'email-inbox-composer-subject').locator('input')).toHaveValue(subject);
    await expect(testid(page, 'email-inbox-composer-to-chip-0')).toContainText(TO);
    await expect(conflict).toBeHidden();
    await capturedAtSizes(page, 'email-inbox-load-latest-new', [size], () => expect(testid(page, 'email-inbox-composer-send')).toBeVisible());
  });
}

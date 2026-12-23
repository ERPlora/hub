// flow: EMAIL_INBOX-F09 EMAIL_INBOX-F11
// The inbox's list as its address says it, in a hidden Chrome against the run's fake mail servers
// (email-inbox-helpers.ts): the account, «Other» and «Oldest first» chosen come back on a reload and from their link in
// another tab, and what the list begins with leaves the address clean; an account picked from «Drafts» shows its
// conversations. In the three sizes, in Spanish.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { connectAccount, eachSpecOwnsTheInbox, emailAccounts, INBOX_SIZES as SIZES, ownerAt } from './email-inbox-helpers';
import { chosen, shown, testid } from './page-on-view';
import { capturedAtSizes } from './service-helpers';
import { pickSelect } from './tax-helpers';

const PHONE = 640;
const INFO = 'info@salon.example';

eachSpecOwnsTheInbox({ connect: 'citas@salon.example' });

/** `info@`, connected by the first test that needs it. */
async function infoAccount(context: BrowserContext): Promise<{ id: string; name: string }> {
  const known = (await emailAccounts(context)).find((row) => row.address === INFO);
  return { id: known?.id ?? (await connectAccount(context, INFO)), name: 'info@' };
}

const order = (page: Page) => testid(page, 'email-inbox-order');
const views = (page: Page) => testid(page, 'email-inbox-views');

/** Picks an account from the column beside the list or, on a phone, from the selector over it. */
async function pickAccount(page: Page, account: { id: string; name: string }): Promise<void> {
  if ((page.viewportSize()?.width ?? 0) <= PHONE) await pickSelect(page, testid(page, 'email-inbox-account-select'), account.name);
  else await testid(page, `email-inbox-account-${account.id}`).click();
}

async function picked(page: Page, account: { id: string }): Promise<void> {
  await expect(order(page)).toBeVisible();
  await expect.poll(() => chosen(order(page))).toBe('oldest');
  await expect.poll(() => chosen(views(page))).toBe('other');
  if ((page.viewportSize()?.width ?? 0) <= PHONE) await expect.poll(() => chosen(testid(page, 'email-inbox-account-select'))).toBe(account.id);
  else await expect(testid(page, `email-inbox-account-${account.id}`)).toHaveAttribute('aria-current', 'true');
}

test('the account, the view and the order come back on a reload and from their link', async ({ browser }) => {
  const { context, page } = await ownerAt(browser);
  const info = await infoAccount(context);
  const all = { id: 'all', name: 'Todas' };
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expect(page).toHaveURL(/\/email_inbox\/inbox$/);
    await pickAccount(page, info);
    await expect(page).toHaveURL(new RegExp(`account=${info.id}`));
    await testid(page, 'email-inbox-view-other').click();
    await expect(page).toHaveURL(/view=other/);
    await pickSelect(page, order(page), 'Más antiguas primero');
    await expect(page).toHaveURL(/order=oldest/);

    await page.reload();
    await picked(page, info);
    await capturedAtSizes(page, 'email-inbox-list-address', [size], () => picked(page, info));
    await page.setViewportSize(size);

    const shared = await context.newPage();
    await shared.setViewportSize(size);
    await shared.goto(page.url());
    await picked(shared, info);
    await shared.close();

    await pickSelect(page, order(page), 'Más recientes primero');
    await expect(page).not.toHaveURL(/order=/);
    await testid(page, 'email-inbox-view-important').click();
    await expect(page).not.toHaveURL(/view=/);
    await pickAccount(page, all);
    await expect(page).toHaveURL(/\/email_inbox\/inbox$/);
  }
});

test('an account picked from «Drafts» shows its conversations', async ({ browser }) => {
  const { context, page } = await ownerAt(browser, '/email_inbox/inbox?folder=drafts');
  await expect(testid(page, 'email-inbox-drafts-empty')).toBeVisible();
  const info = await infoAccount(context);
  await pickAccount(page, info);
  await expect(page).toHaveURL(new RegExp(`/email_inbox/inbox\\?account=${info.id}$`));
  await expect(order(page)).toBeVisible();
  await expect(shown(page).locator('[data-testid=email-inbox-drafts-empty]')).toHaveCount(0);
});

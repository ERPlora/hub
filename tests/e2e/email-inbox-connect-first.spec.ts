// flow: EMAIL_INBOX-F01 EMAIL_INBOX-F02
// The first account, connected from the empty inbox, in a hidden Chrome against the run's fake mail servers
// (email-inbox-helpers.ts): while «Who sees it» is up the inbox takes the empty screen's place under it, and «Save» or
// the window's close button closes it over the inbox with its account, with no error in the page. In the three sizes, in
// Spanish.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { eachSpecOwnsTheInbox, emailAccounts, FAKE_MAIL, forgetAccounts, ownerAt, writeServers } from './email-inbox-helpers';
import { FLEET_SIZES, shown, testid } from './page-on-view';
import { painted, settled } from './still';

const ADDRESS = 'citas@salon.example';

eachSpecOwnsTheInbox({ at: '/' });

for (const size of FLEET_SIZES) {
  for (const way of ['submit', 'close'] as const) {
    test(`EMAIL_INBOX-F01 at ${size.width}: «Who sees it» of the first account closes with «${way}»`, async ({ browser }) => {
      const { context, page } = await ownerAt(browser);
      await forgetAccounts(context);
      const failed: string[] = [];
      page.on('pageerror', (error) => failed.push(String(error)));
      page.on('console', (line) => /insertBefore|Unhandled error/.test(line.text()) && failed.push(line.text()));
      await page.setViewportSize(size);
      await page.goto('/email_inbox/inbox');
      await testid(page, 'email-inbox-connect-first').click();

      const connect = page.locator('ion-modal[data-testid=email-inbox-connect]');
      await expect(connect).toBeVisible();
      await settled(page);
      await connect.locator('[data-testid=email-inbox-connect-address] input').fill(ADDRESS);
      await connect.locator('[data-testid=email-inbox-connect-password] input').fill(FAKE_MAIL.password);
      await expect(connect.locator('[data-testid=email-inbox-connect-not-found]')).toBeVisible({ timeout: 30_000 });
      await writeServers(page);
      await connect.locator('[data-testid=email-inbox-connect-submit]').click();
      await expect(connect.locator('[data-testid=email-inbox-access]')).toBeVisible({ timeout: 30_000 });
      // The new account reaches the page under the window, which takes the empty screen away.
      await expect(shown(page).locator('[data-testid=email-inbox-no-accounts]')).toHaveCount(0);
      await settled(page);
      await capture(page, `email-inbox-first-access-${way}-${size.width}`);

      // «Save» is the button «Connect» was: sooner than a double tap, the shell takes the press for its repeat.
      await afterADoubleTap(page);
      await connect.locator(`[data-testid=email-inbox-connect-${way}]`).click();
      await expect(connect).toBeHidden();
      await expect(testid(page, 'email-inbox-layout')).toBeVisible();
      await painted(page);
      await capture(page, `email-inbox-first-connected-${way}-${size.width}`);
      expect((await emailAccounts(context)).map((row) => row.address)).toEqual([ADDRESS]);
      expect(failed, 'the page throws nothing').toEqual([]);
    });
  }
}

// «Upgrade plan» pressed in the hub by a browser with no session of erplora.com.
import { expect, type Locator, type Page } from '@playwright/test';

import { psql } from './psql';
import { SAAS } from './stack';

/** «Upgrade plan» pressed in a browser with no session of erplora.com (BASE-F11): a tab of its own lands inside `a`'s
 *  plans by a pass, never on the sign-in form, and cannot reach back into the hub. */
export async function upgradeLandsInside(page: Page, link: Locator): Promise<void> {
  const context = page.context();
  // Only the SaaS's cookies (host `localhost`): the hub's session, on `a.localhost`, stays.
  await context.clearCookies({ domain: new URL(SAAS).hostname });
  const inside = `${SAAS}/dashboard/store/plans?business=${psql("SELECT id FROM base_hub WHERE slug = 'a'")}`;
  const passes: string[] = [];
  const seen = (request: { url(): string }) => {
    if (request.url().startsWith(`${SAAS}/hub-pass/?pass=`)) passes.push(request.url());
  };
  context.on('request', seen);
  const before = context.pages().length;
  const [tab] = await Promise.all([page.waitForEvent('popup'), link.click()]);
  await tab.waitForURL((url) => url.href.startsWith(inside));
  await expect(tab.getByTestId('store-plans')).toBeVisible();
  await expect(tab.getByTestId('login-form')).toHaveCount(0);
  expect(await tab.evaluate(() => window.opener), 'the new tab cannot reach back into the hub').toBeNull();
  expect(context.pages(), 'one tab, not two: the click did not also follow the link').toHaveLength(before + 1);
  expect(passes, 'through the door with one pass').toHaveLength(1);
  context.off('request', seen);
  await tab.close();
}

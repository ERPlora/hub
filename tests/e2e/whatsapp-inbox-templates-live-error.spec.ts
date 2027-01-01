// WHATSAPP_INBOX-F27, «Si falla»: while the server answers the live connection with an error (a 503 as it restarts),
// «Meta templates», opened meanwhile and never read, says it could not load them, with Retry, never «No templates»
// and «0 templates»; the channel says its own error above it, as it already did.
// The inbox is open before (the session comes by the live connection); from then on the server answers the live
// connection with a 503, and the settings are opened from inside the Hub, as their tab does: the change of the
// subscriptions is refused, the stream opens again and its opening gets the 503 too.
import { expect, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { login } from './login';
import { shown } from './page-on-view';
import { openInside } from './router';
import { A } from './stack';

const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
];

for (const size of SIZES) {
  const where = `${size.width}x${size.height}`;
  test(`WHATSAPP_INBOX-F27: with the live connection answered 503, «Meta templates» says it could not load them at ${where}`, async ({ browser }) => {
    const context = await browser.newContext({ baseURL: A, viewport: size, locale: 'en-US' });
    const page = await context.newPage();
    const turnedOn: string[] = [];
    try {
      await login(page, A, '/');
      await turnOnMissing(context, A, ['customer', 'whatsapp_inbox'], turnedOn);
      await page.goto('/whatsapp_inbox/inbox');
      await expect(shown(page).locator('[data-testid^=whatsapp-inbox]').first()).toBeVisible();

      await page.route('**/api/live**', (route) => route.fulfill({ status: 503, body: 'Service unavailable' }));
      await openInside(page, '/whatsapp_inbox/settings');

      const screen = shown(page);
      await expect(screen.locator('[data-testid=whatsapp-inbox-templates-retry]')).toBeVisible({ timeout: 30_000 });
      await expect(screen.locator('[data-testid=whatsapp-inbox-settings-error]')).toBeVisible();
      await expect(screen.locator('.wa-settings__block--templates .data-table__empty')).toHaveCount(0);
      await screen.locator('[data-testid=whatsapp-inbox-templates-retry]').scrollIntoViewIfNeeded();
      await capture(page, `whatsapp-inbox-templates-live-error-${where}`);
    } finally {
      await page.unroute('**/api/live**');
      await turnOffTurnedOn(context, A, turnedOn);
      await context.close();
    }
  });
}

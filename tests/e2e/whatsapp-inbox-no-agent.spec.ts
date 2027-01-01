// flow: WHATSAPP_INBOX-F14 WHATSAPP_INBOX-F17 WHATSAPP_INBOX-F20
// WhatsApp's settings say, in sight, that there is no agent to answer by itself and why, and lead to the plans; turned off,
// the inbox is answered by hand and says nothing of it. In three sizes, in Spanish.
import { expect, type Page, test } from '@playwright/test';

import { agentAtRest } from './agent-at-work';
import { capture } from './captures';
import { appsOnForTheFile } from './local-owner-apps';
import { FLEET_SIZES, shown } from './page-on-view';
import { localOwner } from './reports-local-auth';
import { noHorizontalScroll, settled } from './service-helpers';

const part = (page: Page, name: string) => shown(page).locator(`[data-testid=whatsapp-inbox-${name}]`);

appsOnForTheFile(['customer', 'whatsapp_inbox']);
test.beforeAll(agentAtRest);

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;
  test(`the settings say that the plan has no agent, and answering by hand is one tap away (${label})`, async ({ browser }) => {
    const { context, page } = await localOwner(browser, size, { language: 'es' });
    try {
      await page.goto('/whatsapp_inbox/settings');
      await expect(part(page, 'no-agent')).toContainText('No hay agente para contestar solo');
      await expect(part(page, 'no-agent')).toContainText('Tu plan no lo incluye.');
      await part(page, 'autoreply').scrollIntoViewIfNeeded();
      await noHorizontalScroll(page, label);
      await settled(page);
      await capture(page, `whatsapp-no-agent-${label}`);

      await part(page, 'autoreply-on').click();
      await expect(part(page, 'no-agent')).toHaveCount(0);
      await part(page, 'autoreply-on').click();
      await expect(part(page, 'no-agent')).toBeVisible();
    } finally {
      await context.close();
    }
  });
}

// The owner inside the installed app, with the month of the assistant spent (BASE-F104): the answer and the foot say the
// numbers and the day they renew, with neither «Upgrade plan», which the app never offers, nor the line that asks the
// owner. The browser says it is the app as the app's WebView does, by the token at the end of its user agent.
import { expect, test } from '@playwright/test';

import { ask, openPanelAtTheDesk, panel, shots } from './assistant-panel';
import { login } from './login';
import { panelSpec, spend } from './provider-helpers';
import { A } from './stack';

const APP_ON_A_TABLET =
  'Mozilla/5.0 (Linux; Android 16; TB370FU) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 ERPloraApp/1.1.41';

test.use({ userAgent: APP_ON_A_TABLET });

panelSpec();

test('the owner in the installed app with the month spent is told the numbers, never to ask the owner', async ({ page }) => {
  await login(page, A, '/');
  await expect(page.locator('html')).toHaveAttribute('data-surface', 'mobile');
  spend(30);
  await openPanelAtTheDesk(page);
  await ask(page, 'Hola');
  const failure = panel(page).locator('[data-testid="assistant-failure"]').last();
  await expect(failure).toContainText(/You have used all the assistant's messages of this month \(30 of 30\)\. They renew on \S+ 1\./);
  await expect(panel(page).locator('[data-testid="assistant-usage"]')).toHaveText(
    /^You have used all 30 messages of this month\. They renew on \S+ 1\.$/,
  );
  await expect(panel(page)).not.toContainText("Ask the business's owner to upgrade the plan.");
  await expect(panel(page).locator('[data-testid="assistant-spent-note"]')).toHaveCount(0);
  await expect(panel(page).locator('[data-testid="assistant-upgrade"]')).toHaveCount(0);
  await shots(page, 'BASE-G122-spent-app');
});

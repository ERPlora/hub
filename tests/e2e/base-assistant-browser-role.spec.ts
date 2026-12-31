// flow: BASE-F144 BASE-F100
// The assistant that works from the browser knows whom it serves and the writes their role does not let them run: to an
// employee, adding an item of Demo is a manager's. Asked for it, no card shows, nothing is created and the receipt says it
// was not allowed; what the model heard says so too. The model is a script in the page's requests.
import { expect, test } from '@playwright/test';

import { scripted } from './assistant-browser-script';
import { ask, card, lastAnswer, panel, receipts } from './assistant-panel';
import { capture } from './captures';
import { api } from './hub-api';
import { hostPage, saveSessionForTheSweep } from './login';
import { THREE_SIZES } from './screen';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';

test('BASE-F144 BASE-F100 — an employee asks for a write their role does not let them run: no card, nothing done, and the receipt says so', async ({ browser }) => {
  const name = `Mesa sin permiso ${Date.now().toString(36)}`;
  const { context, page } = await hostPage(browser, A, { next: '/', credentials: EMPLOYEE, viewport: { width: 1440, height: 900 } });
  try {
    await saveSessionForTheSweep(context);
    const seen = await scripted(page, [[['hub_write', { operation: 'demo.item.create', input: { name }, summary: 'A new item' }]]]);
    await page.goto(`${A}/`);
    await page.getByTestId('assistant-button-browser').click();
    await expect(panel(page)).toBeVisible();

    await ask(page, `Add ${name}`);
    await expect(lastAnswer(page)).toContainText('Listo.');
    await expect(card(page)).toBeHidden();
    await expect(receipts(page).last()).toContainText('Not done, not allowed: Create in Demo');
    const items = await api<{ rows: unknown[] }>(context, A, 'GET', `/demo/items?search=${encodeURIComponent(name)}`);
    expect(items.data.rows).toHaveLength(0);
    expect(seen[0].instructions).toContain('You talk to the «Employee» of this business.');
    expect(seen[0].instructions).toMatch(/- a «Manager» or the «Owner» can: .*\bdemo\.item\([^)]*\bcreate\b/);
    const heard = seen[1].messages.filter(({ role }) => role === 'tool').map(({ content }) => JSON.parse(String(content)));
    expect(heard).toEqual([{ error: expect.objectContaining({ code: 'base.assistant_role_denied' }) }]);
    for (const size of THREE_SIZES) {
      await page.setViewportSize(size);
      await expect(receipts(page).last()).toBeVisible();
      await capture(page, `BASE-F144-ROLE-${size.width}x${size.height}`);
    }
  } finally {
    await context.close();
  }
});

// flow: FLOW-F02
// In «Your automations» the search finds an automation by the words its row and its steps say, in the reader's
// language, never by the internal names of its event or its actions. The owner of hub `a`, in Spanish, at 390, 834 and
// 1440 px: an automation made for this run (through the API) that starts «Cuando se crea una ficha de cliente» and
// creates a task is found by «ficha de cliente» and by «crear una tarea», and not by «customer.customer.created» nor
// by «task.task.create». No sideways scroll; each width leaves its capture. The automation is deleted after it.
import { expect, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { asSpanishOwner } from './flow-flows-helpers';
import { api } from './hub-api';
import { horizontalOverflow, shown } from './page-on-view';
import { A } from './stack';

const KEY = 'FIX-HUB-FLOW-SEARCH-SHOWN-WORDS';
const SIZES = [
  { label: '390', width: 390, height: 844 },
  { label: '834', width: 834, height: 1112 },
  { label: '1440', width: 1440, height: 900 },
];

for (const size of SIZES) {
  test(`FLOW-F02 at ${size.label}: the search finds an automation by the words of its row, in Spanish`, async ({ browser }) => {
    await asSpanishOwner(browser, { width: size.width, height: size.height }, async (page) => {
      const name = `E2E Flow ${Date.now().toString(36)}`;
      const created = await api<{ id: string }>(page.context(), A, 'POST', '/flow/flows', {
        name,
        trigger: { kind: 'event', event: 'customer.customer.created' },
        steps: [{ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: name } }],
      });
      expect(created.status, JSON.stringify(created.data)).toBe(201);
      try {
        await openWhenFree(page, `${A}/flow/automations`);
        await expect(page.locator('html')).toHaveAttribute('lang', /^es/);
        const list = shown(page).locator('[data-testid=flow-list-section]');
        const search = list.locator('[data-testid=flow-list-search] input');
        const row = list.locator('[data-testid=flow-list-row]').filter({ hasText: name });

        for (const internal of ['customer.customer.created', 'task.task.create']) {
          await search.fill(internal);
          await expect(row, `«${internal}» is no word of the screen`).toHaveCount(0);
        }
        await search.fill('crear una tarea');
        await expect(row).toHaveCount(1);
        await search.fill('ficha de cliente');
        await expect(row).toContainText('Cuando se crea una ficha de cliente');

        expect(await horizontalOverflow(page), `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
        await capture(page, `${KEY}-${size.label}`);
      } finally {
        await api(page.context(), A, 'POST', '/flow/flows/delete', { id: created.data.id });
      }
    });
  });
}

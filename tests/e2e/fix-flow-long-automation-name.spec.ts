// flow: FLOW-F02
// In «Your automations» a long automation name is read whole. The owner of hub `a` finds an automation with a long name
// (made for this run, through the API) at 390, 834 and 1440 px. In the table it is read whole, with nothing of it hidden,
// and its `title` carries it too; on the phone and the tablet it wraps over several lines of its row, breaking only
// between words; on a desk it may fit on one.
// Never a word cut at the edge with no sign. No sideways scroll. Each width leaves its capture. The automation is
// deleted after it.
import { expect, type Locator, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { A } from './stack';
import { untilStill } from './still';
import { signedIn } from './task-helpers';
import { linesOf, splitWords } from './words';

const KEY = 'FIX-HUB-FLOW-LONG-AUTOMATION-NAME-READ-WHOLE';
const SIZES = [
  { label: '390', width: 390, height: 844, wraps: true },
  { label: '834', width: 834, height: 1112, wraps: true },
  { label: '1440', width: 1440, height: 900, wraps: false },
];

/** Where the text of `name` is cut on screen, by itself or by a box around it that clips it (`overflow` other than
 *  visible): '' when nothing cuts it. */
function cutOf(name: Locator): Promise<string> {
  return name.evaluate((el: HTMLElement) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const text = range.getBoundingClientRect();
    let right = Infinity;
    let bottom = Infinity;
    for (let box: HTMLElement | null = el; box && box !== document.body; box = box.parentElement) {
      const style = getComputedStyle(box);
      const edges = box.getBoundingClientRect();
      if (style.overflowX !== 'visible') right = Math.min(right, edges.right);
      if (style.overflowY !== 'visible') bottom = Math.min(bottom, edges.bottom);
    }
    if (text.right > right + 1) return `cut on the right at ${Math.round(right)}px (its text runs to ${Math.round(text.right)}px)`;
    if (text.bottom > bottom + 1) return `cut below at ${Math.round(bottom)}px (its text runs to ${Math.round(text.bottom)}px)`;
    return '';
  });
}

/** The table: the whole name, in its tooltip too, over several lines that break only between words where the row has
 *  no room for it on one. */
async function expectReadWholeInTheRow(shownName: Locator, name: string, size: (typeof SIZES)[number]): Promise<void> {
  const { label } = size;
  expect(await cutOf(shownName), `the long name at ${label} px`).toBe('');
  if (size.wraps) expect(await linesOf(shownName), `the long name takes several lines at ${label} px`).toBeGreaterThan(1);
  expect(await splitWords(shownName), `words split over two lines at ${label} px`).toEqual([]);
  await expect(shownName).toHaveAttribute('title', name);
}

for (const size of SIZES) {
  test(`FLOW-F02 at ${size.label}: a long automation name is read whole, never cut mid-word`, async ({ browser }) => {
    const stamp = Date.now().toString(36);
    const name = `E2E Flow ${stamp} Tell the customer by WhatsApp when their reservation changes and remind them the day before`;
    const { context, page } = await signedIn(browser, '/flow/automations', undefined, { width: size.width, height: size.height });
    let flowId = '';
    try {
      const created = await api<{ id: string }>(context, A, 'POST', '/flow/flows', {
        name,
        trigger: { kind: 'event', event: 'customer.customer.created' },
        steps: [{ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: `E2E Flow ${stamp}` } }],
      });
      expect(created.status, JSON.stringify(created.data)).toBe(201);
      flowId = created.data.id;

      await page.goto(`${A}/flow/automations`);
      const list = shown(page).locator('[data-testid=flow-list-section]');
      await list.locator('[data-testid=flow-list-search] input').fill(stamp);
      const row = list.locator('[data-testid=flow-list-row]').filter({ hasText: stamp });
      await expect(row).toHaveCount(1);
      // The table shows the name once, at every width.
      const shownName = row.getByText(name, { exact: true });
      await expect(shownName).toHaveCount(1);
      await untilStill(page);
      await shownName.scrollIntoViewIfNeeded();
      await expectReadWholeInTheRow(shownName, name, size);

      const overflow = await horizontalOverflow(page);
      expect(overflow, `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
      await capture(page, `${KEY}-${size.label}`);
      await saveSessionForTheSweep(context);
    } finally {
      if (flowId) await api(context, A, 'POST', '/flow/flows/delete', { id: flowId });
      await context.close();
    }
  });
}

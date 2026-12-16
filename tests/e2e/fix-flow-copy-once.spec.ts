// flow: FLOW-F06
// A double click on «Make a copy» of an automation in the list made two copies: each click sent its own request, since
// the row's button stayed on while the first copy was being made. Now a double click makes one copy; clicking again
// later, on purpose (once a double tap has passed), makes another.
import { expect, type Page, test } from '@playwright/test';

import { afterADoubleTap } from './click-landing';
import { onAutomations } from './flow-helpers';
import { api } from './hub-api';
import { shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';

const TAG = 'E2E copy once';

const forget = () => {
  const flows = `select id from flow_flow where name like '%${TAG}%'`;
  psql(`delete from flow_flowrun where flow_id in (${flows}); delete from flow_flow where id in (${flows})`);
};
test.beforeAll(forget);
test.afterAll(forget);

const isCopy = (method: string, url: string) => method === 'POST' && new URL(url).pathname === '/api/flow/flows/duplicate';

/** The «make a copy» the page sends from now on, and how many of them have been answered. */
function copiesSent(page: Page): { sent: number; answered: number } {
  const seen = { sent: 0, answered: 0 };
  page.on('request', (request) => {
    if (isCopy(request.method(), request.url())) seen.sent += 1;
  });
  page.on('response', (response) => {
    if (isCopy(response.request().method(), response.url())) seen.answered += 1;
  });
  return seen;
}

/** Once every copy sent has been answered, how many were sent. */
async function sentOnceAnswered(seen: { sent: number; answered: number }, atLeast: number): Promise<number> {
  await expect.poll(() => seen.sent >= atLeast && seen.answered === seen.sent).toBe(true);
  return seen.sent;
}

/** The copies of `name` saved in the business. */
const copiesOf = (name: string) => Number(psql(`select count(*) from flow_flow where name like 'Copy of ${name}%'`));

test('FLOW-F06 a double click on «Make a copy» makes one copy, and a click later makes another', async ({ browser }) => {
  await onAutomations(browser, THREE_SIZES[2], TAG, async ({ context, page, name }) => {
    const created = await api<{ id: string }>(context, A, 'POST', '/flow/flows', { name, trigger: { kind: 'manual' }, steps: [] });
    expect(created.status, JSON.stringify(created.data)).toBe(201);
    const { id } = created.data;
    await page.reload();
    await shown(page).locator('[data-testid=flow-list-search] input').fill(name);
    await expect(shown(page).locator('[data-testid=flow-list-row]')).toHaveCount(1);
    const seen = copiesSent(page);
    const copy = shown(page).locator(`[data-testid=flow-list-row-${id}-duplicate]`);

    await copy.dblclick();
    await expect(copy).toBeEnabled();
    expect(await sentOnceAnswered(seen, 1)).toBe(1);
    expect(copiesOf(name)).toBe(1);

    await afterADoubleTap(page);
    await copy.click();
    expect(await sentOnceAnswered(seen, 2)).toBe(2);
    expect(copiesOf(name)).toBe(2);
  });
});

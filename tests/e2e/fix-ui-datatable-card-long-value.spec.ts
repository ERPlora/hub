// flow: ui:DataTable — a value with no spaces (a 54-character email in Staff › Members) must not run past the right
// edge of its cell and be cut with no «…» (hub#91). In the table it reads whole where its column has room, or ends in
// «…» inside its own cell, with the whole value in its title; where it does not fit (a phone) it waits under the row,
// and opened there it wraps inside its field, whole.
import { type Browser, expect, type Locator, test } from '@playwright/test';

import { shot } from './captures';
import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { settled, VIEWPORTS } from './schedule-helpers';
import { openRowUnder } from './opened-row';

const TAG = 'E2ELong';
const EMAIL = 'fix.ui.datatable.card.long.value.clips.e2e@example.com';

function cleanup(): void {
  const members = `select id from staff_member where first_name like '${TAG}%'`;
  psql(
    [
      `delete from staff_timeoff where member_id in (${members})`,
      `delete from staff_scheduleday where schedule_id in (select id from staff_schedule where member_id in (${members}))`,
      `delete from staff_schedule where member_id in (${members})`,
      `delete from staff_member where first_name like '${TAG}%'`,
    ].join('; '),
  );
}

test.beforeEach(cleanup);
test.afterAll(cleanup);

async function signedIn(browser: Browser, viewport: { width: number; height: number }) {
  const context = await browser.newContext({ baseURL: A, viewport, locale: 'en-US' });
  const page = await context.newPage();
  await login(page, A, '/staff/members');
  return { context, page };
}

/** How the email of the seeded record is painted: in its cell of the row, or in its field under the opened row.
 *  `visibleRight` is where the text stops being painted: its own right edge, cut by every box between it and the cell
 *  (or the field) that clips; `limit` is the right edge of that cell or field. `clipper` is the box nearest to the
 *  text that clips it, with its «…» and its title. */
async function probe(table: Locator, email: string) {
  return table.evaluate((root, value) => {
    const text = [...root.querySelectorAll('tbody *')]
      .flatMap((el) => [...el.childNodes])
      .find((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim() === value);
    if (!text?.parentElement) return null;
    const holder = text.parentElement.closest('td, th, dd') as HTMLElement;
    const range = document.createRange();
    range.selectNodeContents(text);
    let visibleRight = Math.max(...[...range.getClientRects()].map((rect) => rect.right));
    let clipper: HTMLElement | null = null;
    for (let el: HTMLElement | null = text.parentElement; el; el = el.parentElement) {
      if (getComputedStyle(el).overflowX !== 'visible') {
        visibleRight = Math.min(visibleRight, el.getBoundingClientRect().right);
        clipper ??= el;
      }
      if (el === holder) break;
    }
    return {
      underRow: holder.localName === 'dd',
      visibleRight: Math.round(visibleRight * 10) / 10,
      limit: Math.round(holder.getBoundingClientRect().right * 10) / 10,
      clipped: !!clipper && clipper.scrollWidth > clipper.clientWidth,
      ellipsis: clipper ? getComputedStyle(clipper).textOverflow : null,
      clipperIsHolder: clipper === holder,
      title: text.parentElement.getAttribute('title'),
    };
  }, email);
}

for (const vp of VIEWPORTS) {
  test(`ui:DataTable at ${vp.label}: a long email stays inside its cell and ends in «…», or wraps whole under the row`, async ({ browser }) => {
    expect(EMAIL).toHaveLength(54);
    const owner = await signedIn(browser, { width: vp.width, height: vp.height });
    try {
      const { context, page } = owner;
      const name = `${TAG}${vp.label} Long`;
      const created = await api<{ id: string }>(context, A, 'POST', '/staff/members', { first_name: `${TAG}${vp.label}`, last_name: 'Long', email: EMAIL });
      expect(created.status, 'the seeded staff record').toBe(201);
      await page.goto(`${A}/staff/members`);
      const view = shown(page);
      const row = view.locator('[data-testid=staff-members-row]', { hasText: name }).first();
      await expect(row).toBeVisible();
      await settled(page);
      // Where the email does not fit the table, it waits under the row: the phone opens it.
      if (!(await row.textContent())?.includes(EMAIL.slice(0, 20))) await openRowUnder(page, row);
      const table = view.locator('.data-table').first();
      await expect.poll(() => probe(table, EMAIL).then((seen) => seen !== null)).toBe(true);
      await settled(page);
      const seen = await probe(table, EMAIL);
      expect(seen, 'the email is painted').not.toBeNull();
      if (vp.width <= 640) expect(seen!.underRow, 'a phone keeps the email under the row').toBe(true);
      expect(seen!.visibleRight, `the email ends inside its ${seen!.underRow ? 'field' : 'cell'} at ${vp.label}`).toBeLessThanOrEqual(seen!.limit + 0.5);
      if (seen!.underRow) {
        // Under the row it wraps: the whole value is read, nothing cut.
        expect(seen!.clipped, 'under the row the 54 characters are whole').toBe(false);
      } else if (seen!.clipped) {
        // In a row too narrow for it the box that cuts the text is the value's own (never the cell), and it says so with «…».
        expect(seen!.clipperIsHolder, 'the cell itself is not what cuts the email').toBe(false);
        expect(seen!.ellipsis).toBe('ellipsis');
        expect(seen!.title).toBe(EMAIL);
      }
      await row.scrollIntoViewIfNeeded();
      await page.screenshot({ path: shot(`FIX-UI-DATATABLE-CARD-LONG-VALUE-CLIP-${vp.label}`) });
    } finally {
      await owner.context.close();
    }
  });
}

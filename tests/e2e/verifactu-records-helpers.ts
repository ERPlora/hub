// What verifactu-records.spec.ts reads and measures in VeriFactu's Records: a record as VeriFactu answers it, its page,
// and where a row of Records places its status and «Corrected».
import { type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { api } from './hub-api';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { openRowUnder } from './opened-row';

export interface RecordOut {
  id: string;
  invoice_number: string;
  record_type: string;
  invoice_type: string;
  status: string;
  qr_url: string;
}

/** The record Invoicing's emission sealed: its real notice (read from the outbox), handed to VeriFactu as the relay
 * will, answers that same record and adds nothing. */
export async function recordOf(context: BrowserContext, invoiceId: string): Promise<RecordOut> {
  const payload = psql(
    `select payload from live_outboxevent where name = 'invoice.invoice.issued' and payload->>'invoice_id' = '${invoiceId}' order by created_at desc, id desc limit 1`,
  );
  expect(payload, `invoice.invoice.issued of ${invoiceId} in the outbox`).not.toBe('');
  const res = await api<{ record: RecordOut; already: boolean }>(context, A, 'POST', '/verifactu/records', JSON.parse(payload));
  expect(res.status, 'VeriFactu answers its record').toBe(201);
  expect(res.data.already, 'the emission already sealed it').toBe(true);
  return res.data.record;
}

/** The fleet's three widths (`ui-clip-sweep.sh`): a desk, a tablet and a low phone; and a wide desk, where the table's
 *  Status column has room for the status and «Corrected» side by side. */
export const CELL_VIEWPORTS = [
  { label: '1440', width: 1440, height: 900 },
  { label: '820', width: 820, height: 1180 },
  { label: '375', width: 375, height: 667 },
  { label: '1920', width: 1920, height: 1080 },
];

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where a record's status pill and its «Corrected» sit, in its row or, where the status waits under the row, in the
 *  opened row: the pill inside the link and the link's own box. */
export async function correctionCell(page: Page, row: Locator): Promise<{ status: Box; pill: Box; link: Box; underline: boolean; gap: number }> {
  const inRow = (await row.locator('[data-testid=verifactu-records-status]').count()) > 0;
  return (inRow ? row : await openRowUnder(page, row)).evaluate((element) => {
    const box = (found: Element | null | undefined) => {
      if (!found) throw new Error('the status and «Corrected» are painted');
      const { x, y, width, height } = found.getBoundingClientRect();
      return { x, y, width, height };
    };
    const link = element.querySelector('[data-testid=verifactu-records-correction-corrected]');
    const status = element.querySelector('[data-testid=verifactu-records-status]');
    return {
      // The cell's own gap between what it holds, across and down.
      gap: parseFloat(getComputedStyle(status?.parentElement ?? element).columnGap) || 0,
      status: box(status),
      pill: box(link?.querySelector('.status-pill')),
      link: box(link),
      underline: link ? getComputedStyle(link).textDecorationLine !== 'none' : false,
    };
  });
}

/** The first box between `element` and its row that cuts its focus ring (its outline, past its edge, falls outside a box
 *  that hides what overflows it), as `tag.class`; `null` when none does. */
export function clippingAncestor(element: Element): string | null {
  const style = getComputedStyle(element);
  const ring = (parseFloat(style.outlineWidth) || 0) + Math.max(0, parseFloat(style.outlineOffset) || 0);
  const own = element.getBoundingClientRect();
  for (let box = element.parentElement; box && !box.matches('[data-testid=verifactu-records-row]'); box = box.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(box);
    if ([overflowX, overflowY].every((overflow) => overflow === 'visible')) continue;
    const edge = box.getBoundingClientRect();
    if (own.left - ring < edge.left || own.right + ring > edge.right || own.top - ring < edge.top || own.bottom + ring > edge.bottom) {
      return `${box.tagName.toLowerCase()}.${box.className}`;
    }
  }
  return null;
}

/** The status and «Corrected» apart by the cell's own gap, side by side and centred on one line (a wide cell) or one
 *  under the other from the same left edge (a narrow cell); the link as tall as its pill, never a line of text around
 *  it that drops the pill below the status. */
export function expectCorrectionBeside(
  { status, pill, link, underline, gap: apart }: { status: Box; pill: Box; link: Box; underline: boolean; gap: number },
  at: string,
): 'side by side' | 'stacked' {
  const boxes = `${at}: ${JSON.stringify({ status, pill, link })}`;
  expect(underline, `«Corrected» is a pill, not underlined text (${at})`).toBe(false);
  const sideBySide = status.y < pill.y + pill.height && pill.y < status.y + status.height;
  if (sideBySide) {
    const gap = pill.x - (status.x + status.width);
    expect(Math.abs(gap - apart), `side by side, ${apart}px apart (${boxes})`).toBeLessThanOrEqual(1);
    expect(Math.abs(status.y + status.height / 2 - (pill.y + pill.height / 2)), `centred on one line (${boxes})`).toBeLessThanOrEqual(1);
  } else {
    const gap = pill.y - (status.y + status.height);
    expect(Math.abs(gap - apart), `one under the other, ${apart}px apart (${boxes})`).toBeLessThanOrEqual(1);
    expect(Math.abs(pill.x - status.x), `from the same left edge (${boxes})`).toBeLessThanOrEqual(0.5);
  }
  expect(Math.abs(link.height - pill.height), `the link is as tall as its pill (${boxes})`).toBeLessThanOrEqual(0.5);
  expect(Math.abs(link.y - pill.y), `the link is as tall as its pill (${boxes})`).toBeLessThanOrEqual(0.5);
  return sideBySide ? 'side by side' : 'stacked';
}

export async function openRecord(page: Page, record: RecordOut): Promise<void> {
  await page.goto(`${A}/verifactu/records/${record.id}`);
  await expect(shown(page).locator('[data-testid=verifactu-record-title]')).toHaveText(`Record ${record.invoice_number}`);
}

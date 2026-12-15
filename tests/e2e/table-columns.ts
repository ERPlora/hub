// How a DataTable list shares its width: what it paints column by column, read from the page as a tablet paints it.
import { expect, type Locator } from '@playwright/test';

import { inRoboto } from './text-cut';

/** What the list paints, column by column: its width, how far its cells drift from its header (px), the texts
 *  it cuts (header label included) and the room its cells leave beside their text (px; negative = cut). */
export interface Column {
  label: string;
  width: number;
  drift: number;
  cut: string[];
  room: number;
}
export interface Painted {
  /** px the list scrolls sideways (0 = none). */
  overflow: number;
  columns: Column[];
}

async function painted(table: Locator): Promise<Painted> {
  return table.evaluate((root) => {
    const scroll = root.querySelector('.data-table__scroll') as HTMLElement;
    // The data columns: neither the arrow that opens a row nor the row's actions.
    const data = ':not(.data-table__cell--expand):not(.data-table__cell--actions)';
    const headers = [...root.querySelectorAll<HTMLElement>(`.data-table__table > thead th.data-table__cell--header${data}`)];
    const rows = [...root.querySelectorAll<HTMLElement>('.data-table__table > tbody > tr.data-table__row')];
    // A label may take more than one line: it is cut too when its lines run past the box that clips it.
    const headerCut = (header: HTMLElement): string[] => {
      const label = header.querySelector<HTMLElement>(':scope > span, :scope > .data-table__sort > span');
      if (!label) return [];
      const clip = (label.closest('.data-table__sort') ?? header).getBoundingClientRect();
      const below = label.getBoundingClientRect().bottom - clip.bottom > 0.5;
      const cut = label.scrollWidth > label.clientWidth || label.scrollHeight > label.clientHeight || below;
      return cut ? [`header ${label.textContent?.trim()}`] : [];
    };
    // What a cell's text paints: a part clipped away whole (a day's long form, once it gave way to figures) is for screen
    // readers, as text-cut.ts reads it, so the width and the text are those of the rest.
    const away = (part: Element): boolean => getComputedStyle(part).clipPath === 'inset(50%)';
    const paintedOf = (span: HTMLElement): { width: number; text: string } => {
      const parts = [...span.children].filter((part) => !away(part));
      if (parts.length === span.children.length) return { width: span.scrollWidth, text: span.textContent?.trim() ?? '' };
      const right = Math.max(0, ...parts.map((part) => part.getBoundingClientRect().right));
      return { width: Math.ceil(right - span.getBoundingClientRect().left), text: parts.map((part) => part.textContent).join('').trim() };
    };
    const columns = headers.map((header, index) => {
      const own = header.getBoundingClientRect();
      const cut = headerCut(header);
      let drift = 0;
      let room = Infinity;
      for (const row of rows) {
        const cell = row.querySelectorAll<HTMLElement>(`:scope > th, :scope > td.data-table__cell${data}`)[index];
        const box = cell.getBoundingClientRect();
        drift = Math.max(drift, Math.abs(box.left - own.left), Math.abs(box.right - own.right));
        // The cell paints its text inside its content box (DataTableCell), never straight in the <td>.
        for (const span of cell.querySelectorAll<HTMLElement>(':scope > .data-table__cell-content > span')) {
          const painted = paintedOf(span);
          if (painted.width > span.clientWidth) cut.push(painted.text);
          const style = getComputedStyle(cell);
          const inside = cell.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
          room = Math.min(room, inside - painted.width);
        }
      }
      return {
        label: header.textContent?.trim() ?? '',
        width: Math.round(own.width * 10) / 10,
        drift: Math.round(drift * 10) / 10,
        cut,
        room: Number.isFinite(room) ? Math.round(room) : 0,
      };
    });
    return { overflow: scroll.scrollWidth - scroll.clientWidth, columns };
  });
}

/** `painted` in Roboto, the tablets' font, once two readings in a row agree: the list settles on its own resize, and on
 *  its font, in a few frames. */
export async function steady(table: Locator): Promise<Painted> {
  expect(await inRoboto(table.page()), 'the list drawn in Roboto').toBe(true);
  let seen: Painted | undefined;
  let last = '';
  await expect
    .poll(async () => {
      seen = await painted(table);
      const now = JSON.stringify(seen);
      const same = now === last;
      last = now;
      return same;
    })
    .toBe(true);
  return seen!;
}

/** Every header and cell of the list whole and over its own column, `labels` among its columns (none given up for
 *  room) and nothing scrolling sideways. */
export function expectWhole(seen: Painted, labels: string[]): void {
  for (const column of seen.columns) {
    expect(column.cut, `«${column.label}» cuts nothing: ${JSON.stringify(seen.columns)}`).toEqual([]);
    expect(column.drift, `«${column.label}» lines up with its cells`).toBeLessThanOrEqual(1);
  }
  expect(seen.columns.map((column) => column.label), 'no column is given up for it').toEqual(expect.arrayContaining(labels));
  expect(seen.overflow, 'nothing scrolls sideways').toBeLessThanOrEqual(0);
}

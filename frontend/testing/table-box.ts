// happy-dom lays nothing out, so a DataTable in a page test measures a 0 px box and keeps every column in the table.
// These lay the page's tables out as a screen does, so a page test sees which columns stay in the table and which
// wait under the row.
import { clearLayout, layOutBox } from '@erplora/ui/testing/data-table';
import { onTestFinished, vi } from 'vitest';

const PHONE_WINDOW_PX = 390;
/** What a phone takes from a page's list: the page's 16 px padding and the table's 1 px border, on each side. */
const PHONE_EDGES_PX = 34;
/** The box a 390 px phone leaves a page's list. */
export const PHONE_BOX_PX = PHONE_WINDOW_PX - PHONE_EDGES_PX;

/** Every DataTable in this test is laid out as on a phone `windowPx` wide. Undone when the test ends. */
export function layOutPhone(windowPx = PHONE_WINDOW_PX): void {
  layOutBox(windowPx - PHONE_EDGES_PX, windowPx);
  onTestFinished(clearLayout);
}

/** Every DataTable in this test measures a box `px` wide, in the test's own window (wider than a phone). Undone when
 *  the test ends. */
export function layOutTables(px: number): void {
  layOutBox(px, window.innerWidth);
  onTestFinished(clearLayout);
}

/** Every text in this test measures 8px a character, so a DataTable sees how wide each word of its cells is and keeps
 *  room for it. Undone when the test ends. */
export function measureWords(): void {
  const words = vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(function (this: Range) {
    return [{ width: this.toString().length * 8 }] as unknown as DOMRectList;
  });
  onTestFinished(() => words.mockRestore());
}

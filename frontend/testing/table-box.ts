// happy-dom lays nothing out, so a DataTable in a page test measures a 0 px box and keeps every column in the table.
// These give that box a width, as a phone leaves it, so a page test sees which columns stay in the table and which
// wait under the row.
import { onTestFinished, vi } from 'vitest';

/** The box a 390 px phone leaves a page's list: the page's 16 px padding on each side and the table's 1 px border. */
export const PHONE_BOX_PX = 356;

/** Every DataTable mounted after this, in this test, measures a box `px` wide. Undone when the test ends. */
export function layOutTables(px: number): void {
  const spy = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('data-table__scroll') ? px : 0;
  });
  onTestFinished(() => spy.mockRestore());
}

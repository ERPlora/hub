// happy-dom lays nothing out: a DataTable measures its box at 0 px and keeps every column in the table. A test that
// wants to see what a narrow list keeps, and what waits under its rows, gives the box a width before mounting.
import { onTestFinished, vi } from 'vitest';

/** The box a list has on a 390 px phone, as Chrome measures it: the screen less the page's padding and the table's
 *  border on each side. */
export const PHONE_TABLE_PX = 356;

/** Every DataTable box (the element the table measures) is `px` wide until the test ends. */
export function tableBox(px: number): void {
  const spy = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('data-table__scroll') ? px : 0;
  });
  onTestFinished(() => spy.mockRestore());
}

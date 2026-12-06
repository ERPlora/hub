// happy-dom lays nothing out, so a DataTable never measures the box of its rows and keeps every column in the table.
// A test that wants the table as a phone shows it says how wide that box is before it mounts the page.
import { vi } from 'vitest';

/** The box of a DataTable's rows on a 390 px phone: the page's padding taken off. */
export const PHONE_BOX_PX = 356;

/** Every DataTable mounted from now on measures the box of its rows as `width` px. `vi.restoreAllMocks()` undoes it. */
export function layOutTables(width: number): void {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('data-table__scroll') ? width : 0;
  });
}

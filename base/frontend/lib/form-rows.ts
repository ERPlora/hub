// The rows a form keeps on the page (the payments of a split, the lines of a price rule) until it is sent. A button that
// adds or removes one sends no command and stays on, so the shell's guard has to be told that its tap did something: the
// repeated tap of a double tap would add another row, or remove the one that took its place.
import { tapStartedAnAction } from '@erplora/ui/shell';

/** `rows` with `row` at the end, for the tap that adds it. */
export function withRow<T>(rows: readonly T[], row: T): T[] {
  tapStartedAnAction();
  return [...rows, row];
}

/** `rows` without the one at `index`, for the tap that removes it. */
export function withoutRow<T>(rows: readonly T[], index: number): T[] {
  tapStartedAnAction();
  return rows.filter((_, at) => at !== index);
}

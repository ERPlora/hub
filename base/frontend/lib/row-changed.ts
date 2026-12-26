// An action of a row changed its state: the list says whose row and what it is now, because the column that shows it
// folds away on a narrow screen and the row would look untouched. A second change takes the place of the first notice.
import { toastSuccess } from '@erplora/ui/shell';

type Translate = (key: string, named?: Record<string, unknown>) => string;

/** `name` as the row shows it and `state` with the words of its column, already translated: «Sending…» ends in its own
 *  dots. */
export function sayRowChanged(name: string, state: string, t: Translate): void {
  toastSuccess(t('base.rows.changed', { name, state }).replace(/…\.$/, '…'), { id: 'row-changed' });
}

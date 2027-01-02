// The words of a datum an operation takes (`base.operation.words`), as a test says only what it needs of them.
import type { DatumWords } from '../../../frontend/generated/operation-types/base';

export function datumWords(label: string, said: Partial<DatumWords> = {}): DatumWords {
  return { label, money: false, number: false, secret: false, options: {}, refers: null, currency: null, fields: {}, hidden: false, input_of: null, ...said };
}

/** The mark of a record `read` names by its id; `beside`, the data of its object it is read with (`within`) and the ones
 *  that name it instead (`unless`). */
export const namedBy = (read: string, name = ['name'], { within = [], unless = [] }: { within?: string[]; unless?: string[] } = {}) => ({
  read,
  param: 'id',
  name,
  within,
  unless,
});

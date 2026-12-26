// Test helper of every list whose table filters a whole number «from / to» (a table's seats, a party, minutes): its
// column says the range steps by whole numbers (`step: 1`), so the table hands each end over with the thousands of the
// page's language («1.000» in Spanish, «1,000» in English: a thousand) before the page reads it with `wholeFilter`.
// Each list's test calls it in one line, with its own mount (`whole-filter.test.ts` checks that every list that reads a
// whole range does).
import { expect, it } from 'vitest';

/** A list mounted, as far as its table's props. */
interface Mounted {
  prop: <T>(name: string) => T;
}

export function itIsAWholeRange(open: () => Promise<Mounted>, key: string): void {
  it(`${key} is a range of whole numbers: the table reads an end with the thousands of the page’s language`, async () => {
    const columns = (await open()).prop<Array<{ key: string; filter?: object }>>('columns');
    expect(columns.find((column) => column.key === key)?.filter).toMatchObject({ type: 'range', step: 1 });
  });
}

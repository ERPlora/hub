// What a sheet holds, by parts, to put back what was written while the server answered: the fields of one part go
// together, such as the footnote and whether it is shown.
import type { Ref } from 'vue';

/** The value of every field, by part; `null` for a part left as it is. */
export type Written = (readonly unknown[] | null)[];

export function useWritten(parts: readonly (readonly Ref<unknown>[])[]) {
  const written = (): Written => parts.map((part) => part.map((field) => field.value));
  /** The parts that changed since `before`. */
  const writtenSince = (before: Written): Written =>
    written().map((part, index) => (JSON.stringify(part) === JSON.stringify(before[index]) ? null : part));

  function write(kept: Written): void {
    kept.forEach((part, index) => part?.forEach((value, field) => (parts[index][field].value = value)));
  }

  return { written, writtenSince, write };
}

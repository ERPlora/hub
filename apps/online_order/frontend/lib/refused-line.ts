// What the server refuses of the order, said of the line it is about. It names the line by its place in what was sent
// (`lines.1`) and, under it, the option that is gone by its id; the sheet marks lines by their key, which stays the same
// as other lines come and go, and knows the option by its name.
import type { FormModalError } from '@erplora/ui/components';
import type { ApiError } from '@erplora/ui/sdk';

import type { BasketLine } from './basket';

/** The sheet's field for what is refused of the line `key`. */
export const lineField = (key: number): string => `line.${key}`;

/** `error` as the sheet says it under the line it is about, one of those `sent`; `null` when it is about none. `gone`
 *  says that the option of that name is no longer offered. */
export function refusedLine(
  error: ApiError,
  sent: readonly BasketLine[],
  gone: (name: string) => string,
): FormModalError | null {
  const fields = Object.entries(error.fields ?? {});
  for (const [index, line] of sent.entries()) {
    const about = fields.filter(([name]) => `${name}.`.startsWith(`lines.${index}.`));
    if (!about.length) continue;
    const ids = new Set(about.map(([name]) => name.slice(name.lastIndexOf('.') + 1)));
    const option = line.picks.flatMap((pick) => [pick, ...(pick.options ?? [])]).find((pick) => ids.has(pick.id));
    const reason = option ? gone(option.name) : about[0][1];
    return { code: error.code, message: reason, fields: { [lineField(line.key)]: reason } };
  }
  return null;
}

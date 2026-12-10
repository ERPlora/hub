import type { FormModalError } from '@erplora/ui/components';

/** What a form judges wrong by itself before sending, said as the server's refusal by fields: handed to FormModal or to
 *  `useFormRefusal`, each reason goes as soon as its field changes. Nothing wrong (no reason, or an empty one), `null`. */
export function judged(reasons: Readonly<Record<string, string | undefined>>): FormModalError | null {
  const fields = Object.fromEntries(Object.entries(reasons).filter((entry): entry is [string, string] => !!entry[1]));
  const [first] = Object.values(fields);
  return first ? { message: first, fields } : null;
}

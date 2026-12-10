import type { FormModalError } from '@erplora/ui/components';

/** The same refusal with its reasons under other fields. Copied by name, never spread: an `ApiError`'s message is an
 *  `Error`'s own, not enumerable, so a spread leaves it behind and FormModal paints an empty notice on top. */
export function refusalWithFields(refusal: FormModalError, fields: Readonly<Record<string, string>>): FormModalError {
  return { message: refusal.message, code: refusal.code, status: refusal.status, fields };
}

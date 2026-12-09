import type { FormModalError } from '@erplora/ui/components';
import type { ApiError } from '@erplora/ui/sdk';

/** A refusal of the files' operations with the screen's own `sentence`, for the refusal and for each field it names:
 *  FormModal takes a refusal by fields away once something changes, and keeps one without them until the next try. */
export function refusedWith(failure: ApiError | null, sentence: string): FormModalError | null {
  if (!failure) return null;
  return { message: sentence, fields: Object.fromEntries(Object.keys(failure.fields ?? {}).map((field) => [field, sentence])) };
}

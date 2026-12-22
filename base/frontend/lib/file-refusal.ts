import type { FormModalError } from '@erplora/ui/components';
import type { ApiError } from '@erplora/ui/sdk';

/** A refusal with the screen's own `sentence`, for the refusal and for each field it names:
 *  FormModal says it under the field it names, or on top until something changes. */
export function refusedWith(failure: ApiError | null, sentence: string): FormModalError | null {
  if (!failure) return null;
  return { message: sentence, fields: Object.fromEntries(Object.keys(failure.fields ?? {}).map((field) => [field, sentence])) };
}

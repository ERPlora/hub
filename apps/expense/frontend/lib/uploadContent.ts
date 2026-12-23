import { tooLarge } from '../../../../base/frontend/lib/files';
import { readAsBase64 } from '../../../../base/frontend/lib/upload';

/** The base64 an upload of Expenses sends. A file over the 25 MB is refused here: once in base64 the server stops its
 *  request by the weight of the whole request, before it can say what the file itself may weigh. */
export async function uploadContent(file: File, t: (key: string) => string): Promise<string> {
  if (tooLarge(file.size)) throw new Error(t('expense.upload.tooLarge'));
  return readAsBase64(file);
}

// Opening a file of a message (an email, a chat): the Hub brings it at that moment, in base64, by the app's own
// operation. What the Hub's viewer shows (`FilePreview`: a PDF, a text, a picture) is handed to it, which names it and
// saves it under that name, in a browser and in the installed app alike: a tab would show the file under a code, since
// a browser names it from its address and the address of what a page holds (`blob:`) never carries the name. Anything
// else is saved under its name (`saveFile`: in the installed app, to the device's Downloads).
import { tapStartedAnAction } from '@erplora/ui/shell';

import { type FetchedFile, viewable } from './browser-file';
import { base64ToBlob } from './data';
import { saveFile } from './download';
import type { FilePreview } from './files';

type Translate = (key: string, values?: Record<string, unknown>) => string;

type MessageFile = { name: string; content_type: string; size: number };
type Where = { t: Translate; win?: object };

/** A message's file as the Hub's viewer shows it, with the bytes the page brought. */
export interface ViewedFile {
  file: { path: ''; name: string; size: number; content_type: string; preview: FilePreview };
  blob: Blob;
}

/** How the viewer shows a message's file: what a browser would show by itself (`viewable`); '' when it is saved. */
export function previewOf(type: string): FilePreview {
  if (!viewable(type)) return '';
  const kind = type.toLowerCase();
  if (kind === 'application/pdf') return 'pdf';
  return kind === 'text/plain' ? 'text' : 'image';
}

/** Brings `file` and hands it to the viewer (`show`) when the viewer shows it, else saves it under its name; a failure
 *  to bring it rejects. */
export async function openAttachment(
  file: MessageFile,
  fetchIt: () => Promise<FetchedFile>,
  { t, win = window, show }: Where & { show: (viewed: ViewedFile) => void },
): Promise<void> {
  const preview = previewOf(file.content_type);
  if (!preview) return saveAttachment(file, fetchIt, { t, win });
  // Nothing turns off while the file comes: the repeat of this tap must not bring it again.
  tapStartedAnAction();
  const fetched = await fetchIt();
  const content_type = fetched.content_type || file.content_type;
  show({
    file: { path: '', name: fetched.filename || file.name, size: file.size, content_type, preview },
    blob: base64ToBlob(fetched.content_base64, content_type),
  });
}

/** Brings `file` and saves it under its name, in a browser or in the installed app; a failure to bring it rejects. */
export async function saveAttachment(
  file: Omit<MessageFile, 'size'>,
  fetchIt: () => Promise<FetchedFile>,
  { t, win = window }: Where,
): Promise<void> {
  // As above: the repeat of this tap must not bring it again.
  tapStartedAnAction();
  const fetched = await fetchIt();
  await saveFile(fetched.filename || file.name, base64ToBlob(fetched.content_base64, fetched.content_type || file.content_type), t, win);
}

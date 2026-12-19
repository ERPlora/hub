// Opening a file of a message (an email, a chat): the Hub brings it at that moment, in base64, by the app's own
// operation. A browser opens it as `browser-file.ts` says (what it shows by itself in a new tab, anything else saved);
// the installed app opens no tab: the file goes to the device's Downloads (`saveFile`).
import { nativeBridge, tapStartedAnAction } from '@erplora/ui/shell';

import { type FetchedFile, openInBrowser, type Opener } from './browser-file';
import { base64ToBlob } from './data';
import { saveFile } from './download';

type Translate = (key: string, values?: Record<string, unknown>) => string;

type MessageFile = { name: string; content_type: string };
type Where = { t: Translate; win?: object };

export async function openAttachment(file: MessageFile, fetchIt: () => Promise<FetchedFile>, { t, win = window }: Where): Promise<void> {
  if (nativeBridge(win) !== null) return saveAttachment(file, fetchIt, { t, win });
  // Nothing turns off while the file comes: the repeat of this tap must not bring it again.
  tapStartedAnAction();
  return openInBrowser(file, fetchIt, win as Opener);
}

/** Brings `file` and saves it under its name, in a browser or in the installed app; a failure to bring it rejects. */
export async function saveAttachment(file: MessageFile, fetchIt: () => Promise<FetchedFile>, { t, win = window }: Where): Promise<void> {
  // As above: the repeat of this tap must not bring it again.
  tapStartedAnAction();
  const fetched = await fetchIt();
  await saveFile(fetched.filename || file.name, base64ToBlob(fetched.content_base64, fetched.content_type || file.content_type), t, win);
}

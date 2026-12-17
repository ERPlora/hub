// Opening a file of a message (an email, a chat): the Hub brings it at that moment, in base64, by the app's own
// operation. A browser opens what it shows by itself in a new tab, opened at the tap (a tab opened after the wait is
// what a popup blocker stops) and pointed at the file once it came; anything else is saved. The installed app opens no
// tab: the file goes to the device's Downloads (`saveFile`).
import { nativeBridge, tapStartedAnAction } from '@erplora/ui/shell';

import { base64ToBlob } from './data';
import { saveFile } from './download';

/** A file as an app's operation hands it. */
export interface FetchedFile {
  filename: string;
  content_type: string;
  content_base64: string;
}

type Translate = (key: string, values?: Record<string, unknown>) => string;

interface Opener {
  open: (url: string, target: string) => { location: { href: string }; close: () => void } | null;
}

/** What a browser shows by itself; an SVG may carry script, so it is saved instead. */
export function viewable(type: string): boolean {
  const kind = type.toLowerCase();
  return kind === 'application/pdf' || kind === 'text/plain' || (kind.startsWith('image/') && kind !== 'image/svg+xml');
}

export async function openAttachment(
  file: { name: string; content_type: string },
  fetchIt: () => Promise<FetchedFile>,
  { t, win = window }: { t: Translate; win?: object },
): Promise<void> {
  // Nothing turns off while the file comes: the repeat of this tap must not bring it again.
  tapStartedAnAction();
  const inApp = nativeBridge(win) !== null;
  const tab = !inApp && viewable(file.content_type) ? (win as Opener).open('', '_blank') : null;
  let fetched: FetchedFile;
  try {
    fetched = await fetchIt();
  } catch (error) {
    tab?.close();
    throw error;
  }
  const blob = base64ToBlob(fetched.content_base64, fetched.content_type || file.content_type);
  if (tab) {
    tab.location.href = URL.createObjectURL(blob);
    return;
  }
  await saveFile(fetched.filename || file.name, blob, t, win);
}

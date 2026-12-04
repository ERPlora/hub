// Opening a file of an email: the Hub brings it from the mailbox at that moment (`email_inbox.attachment.fetch`). A
// browser opens what it shows by itself in a new tab, opened at the tap (a tab opened after the wait is what a popup
// blocker stops) and pointed at the file once it came; anything else is saved. The installed app opens no tab: the
// file goes to the device's Downloads (`saveFile`).
import { nativeBridge } from '@erplora/ui/shell';

import { base64ToBlob } from '../../../../base/frontend/lib/data';
import { saveFile } from '../../../../base/frontend/lib/download';
import type { AttachmentOut } from '../operations/messages';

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
  fetchIt: () => Promise<AttachmentOut>,
  { t, win = window }: { t: Translate; win?: object },
): Promise<void> {
  const inApp = nativeBridge(win) !== null;
  const tab = !inApp && viewable(file.content_type) ? (win as Opener).open('', '_blank') : null;
  let fetched: AttachmentOut;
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

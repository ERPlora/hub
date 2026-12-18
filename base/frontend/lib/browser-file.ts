// A file a page holds or brings, in a browser (the installed app has its own way, `download.ts`): what the browser shows
// by itself opens in a new tab, opened at the tap (a tab opened after the wait is what a popup blocker stops) and
// pointed at the file once it came; anything else is saved through a temporary link on an object URL, never added to
// the page, whose arrival the browser's own downloads say. Nothing of Ionic nor of the shell: the chat page's light
// bundle uses it too.
import { base64ToBlob } from './data';

/** A file as an app's operation hands it. */
export interface FetchedFile {
  filename: string;
  content_type: string;
  content_base64: string;
}

export interface Opener {
  open: (url: string, target: string) => { location: { href: string }; close: () => void } | null;
}

/** What a browser shows by itself; an SVG may carry script, so it is saved instead. */
export function viewable(type: string): boolean {
  const kind = type.toLowerCase();
  return kind === 'application/pdf' || kind === 'text/plain' || (kind.startsWith('image/') && kind !== 'image/svg+xml');
}

export function saveInBrowser(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** Brings `file` and opens or saves it; a failure to bring it rejects, with the tab it opened closed. */
export async function openInBrowser(
  file: { name: string; content_type: string },
  fetchIt: () => Promise<FetchedFile>,
  win: Opener = window,
): Promise<void> {
  const tab = viewable(file.content_type) ? win.open('', '_blank') : null;
  let fetched: FetchedFile;
  try {
    fetched = await fetchIt();
  } catch (error) {
    tab?.close();
    throw error;
  }
  const blob = base64ToBlob(fetched.content_base64, fetched.content_type || file.content_type);
  if (tab) tab.location.href = URL.createObjectURL(blob);
  else saveInBrowser(fetched.filename || file.name, blob);
}

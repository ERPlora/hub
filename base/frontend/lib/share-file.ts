// A file the page holds, handed to the device's share menu (WhatsApp, email…) where the browser shares files, and
// otherwise saved like any download (`saveFile`). The installed app's webview never gets the menu: Android's has no
// `navigator.share` at all, and Windows' has one that does nothing before Windows 11 22H2; the app saves it in
// Downloads and says where. Closing the menu without choosing is the person's choice, not a failure; a menu the
// browser will not open (the tap's moment passed while the file was being made) saves the file instead.
import { nativeBridge, tapStartedAnAction } from '@erplora/ui/shell';

import { saveFile } from './download';

type Translate = (key: string, values?: Record<string, unknown>) => string;

/** The browser's share menu, when it can take `file`. */
function shareMenuFor(file: File, win: object): ((data: { files: File[] }) => Promise<void>) | null {
  if (nativeBridge(win)) return null;
  const nav = navigator as Navigator & { canShare?: (data: { files: File[] }) => boolean };
  if (typeof nav.share !== 'function' || !nav.canShare?.({ files: [file] })) return null;
  return (data) => nav.share(data);
}

/**
 * Shares `blob` as `filename` through the device's menu, or saves it where it cannot. Resolves `false` only when the
 * installed app could not save it (a toast says why), like `saveFile`.
 */
export async function shareFile(filename: string, blob: Blob, t: Translate, win: object = window): Promise<boolean> {
  const file = new File([blob], filename, { type: blob.type });
  const share = shareMenuFor(file, win);
  if (!share) return saveFile(filename, blob, t, win);
  tapStartedAnAction();
  try {
    await share({ files: [file] });
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return true;
    return saveFile(filename, blob, t, win);
  }
}

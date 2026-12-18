// A file the page holds, handed to the device's share menu (WhatsApp, email…): the browser's where it shares files,
// and inside the installed app the system's, through the app's `share_file` (ERPlora/app, HUB_APP-F38), because its
// webview never opens one (Android's has no `navigator.share`, Windows' does nothing before Windows 11 22H2).
// Elsewhere it is saved like any download (`saveFile`): a browser without the menu, a menu the browser will not open
// (the tap's moment passed while the file was being made), an app older than the command or on a system without a
// menu. Closing the menu without choosing is the person's choice, not a failure.
import { nativeBridge, type NativeBridge, tapStartedAnAction } from '@erplora/ui/shell';

import { bytesToBase64 } from './data';
import { saveFile } from './download';

/** The app's command that opens the system's share menu with a file (ERPlora/app `src-tauri/src/share.rs`). */
export const SHARE_FILE_COMMAND = 'share_file';

type Translate = (key: string, values?: Record<string, unknown>) => string;

/** The browser's share menu, when it can take `file`. */
function shareMenuFor(file: File): ((data: { files: File[] }) => Promise<void>) | null {
  const nav = navigator as Navigator & { canShare?: (data: { files: File[] }) => boolean };
  if (typeof nav.share !== 'function' || !nav.canShare?.({ files: [file] })) return null;
  return (data) => nav.share(data);
}

/** Any answer is a menu that opened, whether the person chose or not; only `share_failed` is a menu that did not. */
async function shareInTheApp(bridge: NativeBridge, filename: string, blob: Blob, t: Translate): Promise<boolean> {
  tapStartedAnAction();
  try {
    const dataBase64 = bytesToBase64(new Uint8Array(await blob.arrayBuffer()));
    await bridge.invoke(SHARE_FILE_COMMAND, { name: filename, dataBase64 });
    return true;
  } catch (error) {
    const said = error instanceof Error ? error.message : String(error);
    if (!said.startsWith('share_failed')) return saveFile(filename, blob, t);
    console.error('hub: share_file failed', error);
    throw new Error(t('base.share.menuNotOpened'));
  }
}

/**
 * Shares `blob` as `filename` through the device's menu, or saves it where it cannot. Resolves `false` only when the
 * installed app could not save it (a toast says why), like `saveFile`, and rejects, with why in the person's words,
 * when the app could not open its menu.
 */
export async function shareFile(filename: string, blob: Blob, t: Translate): Promise<boolean> {
  const bridge = nativeBridge();
  if (bridge) return shareInTheApp(bridge, filename, blob, t);
  const file = new File([blob], filename, { type: blob.type });
  const share = shareMenuFor(file);
  if (!share) return saveFile(filename, blob, t);
  tapStartedAnAction();
  try {
    await share({ files: [file] });
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return true;
    return saveFile(filename, blob, t);
  }
}

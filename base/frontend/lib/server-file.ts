// A file the server makes and hands over in base64 (an invoice's or a quote's PDF, a list in Excel, the tables' QR
// cards), saved under its own name (inside the installed app, in Downloads), or shared through the device's menu
// (`useFileShare`, a sale's receipt). While it is made `preparing` is on and a second press waits; a failure says why
// in a toast, in the caller's words (`failed`, with `{reason}`), and the button can be pressed again.
import { ApiError } from '@erplora/ui/sdk';
import { toastError } from '@erplora/ui/shell';
import { type Ref, shallowRef } from 'vue';

import { base64ToBlob } from './data';
import { saveFile } from './download';
import { useBaseI18n } from './i18n';
import { shareFile } from './share-file';

/** A file as the server hands it over. */
export interface ServerFile {
  filename: string;
  content_type: string;
  content_base64: string;
}

export function downloadable(file: ServerFile): { filename: string; blob: Blob } {
  return { filename: file.filename, blob: base64ToBlob(file.content_base64, file.content_type) };
}

export interface FileDownload {
  /** Asks `load` for the file and saves it; nothing while another is being made. */
  download(load: () => Promise<ServerFile>): Promise<void>;
  /** The file is being made. */
  preparing: Ref<boolean>;
}

type HandOver = typeof saveFile;

function useServerFile(failed: string, handOver: HandOver): FileDownload {
  const { t } = useBaseI18n();
  const preparing = shallowRef(false);

  async function download(load: () => Promise<ServerFile>): Promise<void> {
    if (preparing.value) return;
    preparing.value = true;
    try {
      const file = downloadable(await load());
      await handOver(file.filename, file.blob, t);
    } catch (error) {
      const reason = error instanceof ApiError || error instanceof Error ? error.message : String(error);
      toastError(t(failed, { reason }));
    } finally {
      preparing.value = false;
    }
  }

  return { download, preparing };
}

export function useFileDownload(failed: string): FileDownload {
  return useServerFile(failed, saveFile);
}

/** Like `useFileDownload`, but the file goes to the device's share menu where it can (`shareFile`). */
export function useFileShare(failed: string): FileDownload {
  return useServerFile(failed, shareFile);
}

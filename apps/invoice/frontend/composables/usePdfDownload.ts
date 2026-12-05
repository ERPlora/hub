// «Download PDF», the same on an invoice and a quote: the file the server prints, saved under its own name (inside the
// installed app, in Downloads). While it is made the button says «Preparing…» and a second press waits; a failure says
// why in a toast (in `failed`'s words, with the reason; the PDF's by default), and the button can be pressed again.
import { ApiError } from '@erplora/ui/sdk';
import { toastError } from '@erplora/ui/shell';
import { type Ref, shallowRef } from 'vue';

import { saveFile } from '../../../../base/frontend/lib/download';
import { downloadable, type ServerFile } from '../lib/files';
import { useT } from './useT';

export interface PdfDownload {
  /** Asks `load` for the file and saves it; nothing while another is being made. */
  download(load: () => Promise<ServerFile>): Promise<void>;
  /** The file is being made. */
  preparing: Ref<boolean>;
}

export function usePdfDownload(failed = 'invoice.detail.pdf.failed'): PdfDownload {
  const t = useT();
  const preparing = shallowRef(false);

  async function download(load: () => Promise<ServerFile>): Promise<void> {
    if (preparing.value) return;
    preparing.value = true;
    try {
      const file = downloadable(await load());
      await saveFile(file.filename, file.blob, t);
    } catch (error) {
      const reason = error instanceof ApiError || error instanceof Error ? error.message : String(error);
      toastError(t(failed, { reason }));
    } finally {
      preparing.value = false;
    }
  }

  return { download, preparing };
}

// «Download» of a list (BASE-F138), the Hub's answer to the table's request (`createShell({ chrome: { exportList } })`):
// `base.list.export` writes the file of the whole list, with the list's params and the table's columns as JSON (a read,
// served by GET) and its filters as the list shows them, for the heading of a PDF; the Hub's `saveFile` hands it to
// the browser's downloads or to the installed app's Downloads. A table without a title of its own is named after its
// screen. A refusal reaches the table as it came: it says it.
import type { DataTableExportRequest } from '@erplora/ui/components';
import type { LiveClient } from '@erplora/ui/sdk';

import { base64ToBlob } from './data';
import { saveFile } from './download';
import { filterTexts } from './filter-texts';

/** The most filters a PDF's heading says. */
const SHOWN_MAX = 12;

type Translate = (key: string, values?: Record<string, unknown>) => string;

export interface ExportListOptions {
  t: Translate;
  /** The person's language now. */
  locale: () => string;
  /** The name of the screen the list is on (`screen-title.ts`). */
  screen: () => string;
}

export async function exportList(client: LiveClient, request: DataTableExportRequest, options: ExportListOptions): Promise<void> {
  const shown = filterTexts(request.filterColumns, request.filters, { locale: options.locale(), t: options.t, days: true });
  const file = await client.api.call('base.list.export', {
    operation: request.operation,
    format: request.format,
    title: request.title || options.screen(),
    params: JSON.stringify(request.params),
    columns: JSON.stringify(request.columns),
    shown: shown.slice(0, SHOWN_MAX),
  });
  await saveFile(file.filename, base64ToBlob(file.content_base64, file.content_type), options.t);
}

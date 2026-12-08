// «Download» of a list (BASE-F138), as the Hub answers the table's request: `base.list.export` writes the file of the
// whole list, with the list's params and the table's columns as JSON and its filters as the list shows them for the
// heading of a PDF; the Hub's `saveFile` hands it to the browser's downloads, or to the installed app's Downloads.
import type { DataTableColumn, DataTableExportRequest } from '@erplora/ui/components';
import type { LiveClient } from '@erplora/ui/sdk';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserDownloads, insideTheAppSaving, keyText, outOfTheApp } from '../__tests__/app-download';
import { exportList } from './export-list';

afterEach(() => {
  outOfTheApp();
  vi.restoreAllMocks();
});

const FILE = { filename: 'Ventas-2026-12-08.xlsx', content_type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', rows: 2, content_base64: btoa('PK-xlsx') };
const REQUEST: DataTableExportRequest = {
  operation: 'sale.sale.list',
  params: { status: 'completed', search: 'ana', sort: 'created_at', dir: 'desc' },
  format: 'xlsx',
  title: 'Ventas',
  columns: [{ key: 'number', label: 'Número' }, { key: 'status', label: 'Estado', options: { completed: 'Completada' } }],
  filterColumns: [
    { key: 'created_at', label: 'Fecha', filter: { type: 'daterange', keys: ['date_from', 'date_to'] } },
    { key: 'status', label: 'Estado', filter: { type: 'select', options: [{ value: 'completed', label: 'Completada' }] } },
  ] as DataTableColumn<never>[],
  filters: { status: 'completed', date_from: '2026-12-01', date_to: '2026-12-05' },
};

function client(answer: () => Promise<unknown> = async () => FILE) {
  const call = vi.fn(answer);
  return { client: { api: { call } } as unknown as LiveClient, call };
}

describe('exportList', () => {
  it('asks the server for the whole list as the table has it, its filters as the list shows them', async () => {
    const { client: live, call } = client();
    browserDownloads();
    await exportList(live, REQUEST, { t: keyText, locale: () => 'es', screen: () => 'Ventas del día' });
    expect(call).toHaveBeenCalledWith('base.list.export', {
      operation: 'sale.sale.list',
      format: 'xlsx',
      title: 'Ventas',
      params: JSON.stringify(REQUEST.params),
      columns: JSON.stringify(REQUEST.columns),
      shown: [expect.stringMatching(/^Fecha: 1.+5 dic 2026$/), 'Estado: Completada'],
    });
  });

  it('a table without a title of its own is named after its screen', async () => {
    const { client: live, call } = client();
    browserDownloads();
    await exportList(live, { ...REQUEST, title: '' }, { t: keyText, locale: () => 'es', screen: () => 'Categorías' });
    expect(call).toHaveBeenCalledWith('base.list.export', expect.objectContaining({ title: 'Categorías' }));
  });

  it('hands the browser the file the server wrote, by its name', async () => {
    const saved = browserDownloads();
    await exportList(client().client, REQUEST, { t: keyText, locale: () => 'es', screen: () => 'Ventas del día' });
    expect(saved.map((file) => file.name)).toEqual(['Ventas-2026-12-08.xlsx']);
    expect(saved[0].blob.type).toBe(FILE.content_type);
    expect(await saved[0].blob.text()).toBe('PK-xlsx');
  });

  it('inside the installed app the file goes to its Downloads', async () => {
    const invoke = insideTheAppSaving({ path: 'Download/Ventas-2026-12-08.xlsx' });
    await exportList(client().client, REQUEST, { t: keyText, locale: () => 'es', screen: () => 'Ventas del día' });
    expect(invoke).toHaveBeenCalledWith('save_download', { name: 'Ventas-2026-12-08.xlsx', dataBase64: FILE.content_base64 });
  });

  it('a refusal of the server reaches the table as it came, which says it', async () => {
    const refusal = new Error('Esta lista tiene más de 2.000 filas, el máximo de un PDF: filtra más o descárgala en Excel.');
    await expect(exportList(client(() => Promise.reject(refusal)).client, REQUEST, { t: keyText, locale: () => 'es', screen: () => 'Ventas del día' })).rejects.toBe(refusal);
  });
});

// «Download PDF», the same on an invoice and a quote: the file the server prints, saved under its own name; while it is
// made the button says «Preparing…» and a second press waits; a failure says why and can be pressed again.
import { toastError } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { mountComposable } from '../__tests__/mount-invoice';
import { browserDownloads, outOfTheApp } from '../../../../base/frontend/__tests__/app-download';
import type { ServerFile } from '../lib/files';
import { type PdfDownload, usePdfDownload } from './usePdfDownload';

const FILE: ServerFile = { filename: 'FACT-2026-000001.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF-1.7 x') };

afterEach(() => {
  outOfTheApp();
  vi.restoreAllMocks();
});

async function setup(locale: 'en' | 'es' = 'en', failed?: string) {
  let captured!: PdfDownload;
  await mountComposable(() => {
    captured = usePdfDownload(failed);
  }, { locale });
  return () => captured;
}

describe('usePdfDownload', () => {
  it('saves the file the server made under its own name', async () => {
    const pdf = await setup();
    const saved = browserDownloads();

    await pdf().download(async () => FILE);

    expect(saved.map((file) => [file.name, file.blob.type])).toEqual([['FACT-2026-000001.pdf', 'application/pdf']]);
    expect(await saved[0].blob.text()).toBe('%PDF-1.7 x');
  });

  it('says it is being prepared meanwhile and takes no second press', async () => {
    const pdf = await setup();
    browserDownloads();
    let made: (file: ServerFile) => void = () => {};
    const load = vi.fn(() => new Promise<ServerFile>((resolve) => (made = resolve)));

    const first = pdf().download(load);
    expect(pdf().preparing.value).toBe(true);
    await pdf().download(load);
    made(FILE);
    await first;

    expect(load).toHaveBeenCalledOnce();
    expect(pdf().preparing.value).toBe(false);
  });

  it('says why when there is no file, and can be pressed again', async () => {
    const pdf = await setup('es');

    await pdf().download(async () => Promise.reject(new Error('El PDF no se puede hacer ahora mismo.')));

    expect(toastError).toHaveBeenCalledExactlyOnceWith('No se ha podido descargar el PDF: El PDF no se puede hacer ahora mismo.');
    expect(pdf().preparing.value).toBe(false);
  });

  it('says another file’s failure in its own words (the revenue report’s Excel)', async () => {
    const excel = await setup('es', 'invoice.revenue.report.exportFailed');

    await excel().download(async () => Promise.reject(new Error('Sin conexión.')));

    expect(toastError).toHaveBeenCalledExactlyOnceWith('No se pudo descargar el Excel: Sin conexión.');
  });
});

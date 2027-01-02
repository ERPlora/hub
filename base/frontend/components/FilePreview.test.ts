import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { fetchFile } from '@erplora/ui/sdk';
import { DOMWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { iconOnly, iconOnlyNamed } from '../__tests__/icon-only';
import { lostFile, serverAnswers, serverSilent, stubReload } from '../__tests__/lost-file';
import { accessibleName, flush, mountBase } from '../__tests__/mount-base';
import { OFFICE_PREVIEW_MAX_BYTES } from '../lib/files';
import type { FileItemOut } from '../../../frontend/generated/operation-types/base';
import FilePreview from './FilePreview.vue';

const mocks = vi.hoisted(() => ({ renderPdf: vi.fn() }));
vi.mock('@erplora/ui/sdk', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/sdk')>()),
  fetchFile: vi.fn(),
}));
vi.mock('../lib/pdf', () => ({ renderPdf: mocks.renderPdf }));

function item(name: string, preview: FileItemOut['preview'], content_type = 'text/plain'): FileItemOut {
  return { path: `Facturas/${name}`, name, size: 10, modified: null, content_type, preview, opens: '', read: null };
}

/** `file`, heavier than the preview reads. */
const heavy = (file: FileItemOut): FileItemOut => ({ ...file, size: OFFICE_PREVIEW_MAX_BYTES + 1 });

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const sample = (name: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '__tests__', 'files', name));
const arrives = (bytes: BlobPart, name: string) => vi.mocked(fetchFile).mockResolvedValue({ blob: new Blob([bytes]), name });

async function show(file: FileItemOut, locale: 'en' | 'es' = 'en') {
  const m = await mountBase(FilePreview, { props: { file, open: true }, locale });
  await flush();
  return m;
}

const inDoc = (testid: string) => document.querySelector<HTMLElement>(`[data-testid="${testid}"]`);

/** Resolves once `done()` holds, watched in the document (its nodes and their classes) with no clock of its own: however
 *  long the machine takes, the test then checks what the page shows. A wait that never ends is cut by the test's
 *  budget, as any. */
function until(done: () => boolean): Promise<void> {
  return new Promise((resolve) => {
    if (done()) {
      resolve();
      return;
    }
    const watcher = new MutationObserver(() => {
      if (!done()) return;
      watcher.disconnect();
      resolve();
    });
    watcher.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  });
}

/** Resolves once the preview no longer says «Opening the file»: it shows the file, or says why it cannot (hub#1293),
 *  however long the machine takes to bring a library and read the file. At once when it does not say it. */
const settled = (): Promise<void> => until(() => !inDoc('file-preview-loading'));

/** Resolves once Ionic drew every element of the part `testid` (Stencil marks each one `hydrated`): a sheet's tab reads
 *  its name only then, a moment after the table, in Ionic's own time (hub#1300). At once when there is no such part. */
const drawn = (testid: string): Promise<void> =>
  until(() => {
    const part = inDoc(testid);
    return !part || [part, ...part.querySelectorAll('*')].every((el) => !el.localName.startsWith('ion-') || el.classList.contains('hydrated'));
  });

beforeEach(() => {
  vi.mocked(fetchFile).mockReset();
  mocks.renderPdf.mockReset();
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('FilePreview', () => {
  it('shows a picture the page already holds from the address it gives, not from Files', async () => {
    const photo = { path: '', name: 'color.jpg', size: 1200, content_type: 'image/jpeg', preview: 'image' } as const;
    await mountBase(FilePreview, { props: { file: photo, url: 'blob:hub/1', open: true } });
    await flush();
    expect(inDoc('file-preview-title')?.textContent).toBe('color.jpg');
    expect(inDoc('file-preview-image')?.getAttribute('src')).toBe('blob:hub/1');
    expect(fetchFile).not.toHaveBeenCalled();
  });

  describe('a file the page already holds (a message’s file)', () => {
    const held = (name: string, preview: 'pdf' | 'image', content_type: string) =>
      ({ path: '', name, size: 86016, content_type, preview }) as const;

    it('draws a PDF from its bytes, never fetching it, under its name', async () => {
      mocks.renderPdf.mockResolvedValue({ pages: [document.createElement('canvas')], total: 1 });
      const file = held('justificante-cita.pdf', 'pdf', 'application/pdf');
      await mountBase(FilePreview, { props: { file, blob: new Blob([new Uint8Array([37, 80, 68, 70])]), open: true } });
      await settled();
      expect(fetchFile).not.toHaveBeenCalled();
      expect(Array.from(mocks.renderPdf.mock.calls[0][0] as Uint8Array)).toEqual([37, 80, 68, 70]);
      expect(inDoc('file-preview-title')?.textContent?.trim()).toBe('justificante-cita.pdf');
      expect(inDoc('file-preview-pdf')?.querySelectorAll('canvas')).toHaveLength(1);
    });

    it('shows a picture at an address of its own, let go once the page holds another', async () => {
      const made = vi.spyOn(URL, 'createObjectURL').mockReturnValueOnce('blob:hub/7').mockReturnValueOnce('blob:hub/8');
      const revoked = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
      const file = held('color.jpg', 'image', 'image/jpeg');
      const m = await mountBase(FilePreview, { props: { file, blob: new Blob(['a']), open: true } });
      await flush();
      expect(inDoc('file-preview-image')?.getAttribute('src')).toBe('blob:hub/7');
      await m.wrapper.setProps({ blob: new Blob(['b']) });
      await flush();
      expect(inDoc('file-preview-image')?.getAttribute('src')).toBe('blob:hub/8');
      expect(revoked).toHaveBeenCalledWith('blob:hub/7');
      expect(fetchFile).not.toHaveBeenCalled();
      made.mockRestore();
      revoked.mockRestore();
    });
  });

  it('reads the document of an app where that app gives it, a PDF as a photo', async () => {
    const read = { operation: 'expense.expense.file', params: { id: 'e1' } };
    mocks.renderPdf.mockResolvedValue({ pages: [document.createElement('canvas')], total: 1 });
    arrives('pdf', 'e1.pdf');
    const m = await show({ ...item('e1.pdf', 'pdf', 'application/pdf'), read });
    await settled();
    expect(fetchFile).toHaveBeenCalledWith('/api/expense/expenses/file?id=e1&inline=true', 'application/pdf');
    expect(inDoc('file-preview-pdf')?.querySelectorAll('canvas')).toHaveLength(1);
    await m.wrapper.setProps({ file: { ...item('e1.jpg', 'image', 'image/jpeg'), read } });
    expect(inDoc('file-preview-image')?.getAttribute('src')).toBe('/api/expense/expenses/file?id=e1&inline=true');
  });

  it('titles the viewer with the file’s name, with «Download» and «Close»', async () => {
    const m = await show(item('foto.png', 'image', 'image/png'));
    expect(inDoc('file-preview-title')?.textContent).toBe('foto.png');
    const download = inDoc('file-preview-download')!;
    // The download icon alone: «Download» is its name and its tooltip.
    expect([download.textContent?.trim(), accessibleName(download), download.getAttribute('title')]).toEqual(['', 'Download', 'Download']);
    inDoc('file-preview-download')?.click();
    inDoc('file-preview-close')?.click();
    expect(m.wrapper.emitted('download')).toHaveLength(1);
    expect(m.wrapper.emitted('close')).toHaveLength(1);
  });

  it('shows an image from the hub’s own address, and zooms it', async () => {
    await show(item('foto.png', 'image', 'image/png'));
    const image = inDoc('file-preview-image') as HTMLImageElement;
    expect(image.getAttribute('src')).toBe('/api/files/raw?path=Facturas%2Ffoto.png&inline=true');
    expect(image.getAttribute('alt')).toBe('foto.png');
    // Fitted, like Drive's viewer: never larger than the file itself, nor than the viewer's width or height (the
    // stage pads 16 px a side); the zoom multiplies that. Here a 40×80 picture: its width is half its height.
    Object.defineProperty(image, 'naturalWidth', { value: 40 });
    Object.defineProperty(image, 'naturalHeight', { value: 80 });
    image.dispatchEvent(new Event('load'));
    await flush();
    const fit = 'min(40px, 100cqw - 32px, (100cqh - 32px) * 0.5)';
    expect(image.style.width).toBe(`calc(${fit} * 1)`);
    inDoc('file-preview-zoom-in')?.click();
    await flush();
    expect(image.style.width).toBe(`calc(${fit} * 1.25)`);
    inDoc('file-preview-zoom-out')?.click();
    inDoc('file-preview-zoom-out')?.click();
    await flush();
    expect(image.style.width).toBe(`calc(${fit} * 0.75)`);
    expect(fetchFile).not.toHaveBeenCalled();
  });

  it.each([
    ['en', 'Zoom out', 'Zoom in'],
    ['es', 'Reducir', 'Ampliar'],
  ] as const)('zooms with its − and + icons alone, named and titled in the person’s language (%s)', async (locale, out, into) => {
    await show(item('foto.png', 'image', 'image/png'), locale);
    const button = (testid: string) => iconOnly(new DOMWrapper(inDoc(testid)!));
    expect([button('file-preview-zoom-out'), button('file-preview-zoom-in')]).toEqual([iconOnlyNamed(out), iconOnlyNamed(into)]);
  });

  it('plays audio and video from the hub’s own address, without zoom', async () => {
    await show(item('cancion.mp3', 'audio', 'audio/mpeg'));
    expect(inDoc('file-preview-audio')?.getAttribute('src')).toBe('/api/files/raw?path=Facturas%2Fcancion.mp3&inline=true');
    // Not offered: hidden (`v-show`; Ionic's slotted buttons are never added and removed in place).
    expect(inDoc('file-preview-zoom-in')?.style.display).toBe('none');
    document.body.innerHTML = '';
    await show(item('video.mp4', 'video', 'video/mp4'));
    expect(inDoc('file-preview-video')?.getAttribute('src')).toContain('video.mp4');
  });

  it('draws a PDF from the bytes the SDK fetched, and says when it shows only the first pages', async () => {
    vi.mocked(fetchFile).mockResolvedValue({ blob: new Blob([new Uint8Array([37, 80])]), name: 'informe.pdf' });
    const canvases = [document.createElement('canvas'), document.createElement('canvas')];
    mocks.renderPdf.mockResolvedValue({ pages: canvases, total: 42 });
    await show(item('informe.pdf', 'pdf', 'application/pdf'));
    await flush();
    expect(fetchFile).toHaveBeenCalledWith('/api/files/raw?path=Facturas%2Finforme.pdf&inline=true', 'application/pdf');
    expect(inDoc('file-preview-pdf')?.querySelectorAll('canvas')).toHaveLength(2);
    expect(inDoc('file-preview-cut')?.textContent).toContain('Showing the first 30 of 42 pages');
  });

  it('shows a text as it is, never as markup', async () => {
    vi.mocked(fetchFile).mockResolvedValue({ blob: new Blob(['<b>hola</b>']), name: 'pagina.html' });
    await show(item('pagina.html', 'text'));
    await flush();
    const text = inDoc('file-preview-text');
    expect(text?.textContent).toBe('<b>hola</b>');
    expect(text?.querySelector('b')).toBeNull();
  });

  it('shows a CSV as a table', async () => {
    vi.mocked(fetchFile).mockResolvedValue({ blob: new Blob(['producto,precio\n"Café, solo",1.20']), name: 'v.csv' });
    await show(item('ventas.csv', 'table'));
    await flush();
    const cells = [...(inDoc('file-preview-table')?.querySelectorAll('th, td') ?? [])].map((cell) => cell.textContent);
    expect(cells).toEqual(['producto', 'precio', 'Café, solo', '1.20']);
  });

  it('shows a CSV separated by semicolons in its own columns, a decimal comma in one cell', async () => {
    const csv = 'proveedor;concepto;importe\nQA Proveedor;Harina 25 kg;18,50\nQA Proveedor;Aceite 5 l;27,90\n';
    vi.mocked(fetchFile).mockResolvedValue({ blob: new Blob([csv]), name: 'compras.csv' });
    await show(item('compras.csv', 'table'));
    await flush();
    const cells = [...(inDoc('file-preview-table')?.querySelectorAll('th, td') ?? [])].map((cell) => cell.textContent);
    expect(cells).toEqual([
      'proveedor', 'concepto', 'importe',
      'QA Proveedor', 'Harina 25 kg', '18,50',
      'QA Proveedor', 'Aceite 5 l', '27,90',
    ]);
  });

  it('reads a CSV and a text saved by Excel or Notepad on Windows (Windows-1252) with their ñ, accents and €', async () => {
    const windows1252 = (text: string) =>
      new Uint8Array([...text].map((char) => (char === '€' ? 0x80 : char.charCodeAt(0))));
    arrives(windows1252('cliente;importe\nMuñoz e Íñigo;12,50 €\n'), 'clientes.csv');
    await show(item('clientes.csv', 'table'));
    const cells = [...(inDoc('file-preview-table')?.querySelectorAll('th, td') ?? [])].map((cell) => cell.textContent);
    expect(cells).toEqual(['cliente', 'importe', 'Muñoz e Íñigo', '12,50 €']);
    document.body.innerHTML = '';
    arrives(windows1252('Cádiz · 12,50 €'), 'notas.txt');
    await show(item('notas.txt', 'text'));
    expect(inDoc('file-preview-text')?.textContent).toBe('Cádiz · 12,50 €');
  });

  it('splits a TSV by its tabs even when a cell holds a comma', async () => {
    vi.mocked(fetchFile).mockResolvedValue({ blob: new Blob(['nombre\tnotas, varias\nAna\tsí, claro']), name: 'n.tsv' });
    await show(item('notas.tsv', 'table'));
    await flush();
    const cells = [...(inDoc('file-preview-table')?.querySelectorAll('th, td') ?? [])].map((cell) => cell.textContent);
    expect(cells).toEqual(['nombre', 'notas, varias', 'Ana', 'sí, claro']);
  });

  // hub#578: a JSON folds by parts, a spreadsheet is a table per sheet and a Word document its formatted text.
  it('shows a JSON as a tree that folds; a broken one as it is, saying so', async () => {
    arrives('{"a":[1,2]}', 'datos.json');
    await show(item('datos.json', 'json'));
    await flush();
    expect(inDoc('file-preview-json')?.querySelectorAll('details')).toHaveLength(2);
    expect(inDoc('file-preview-json')?.textContent?.replace(/\s+/g, ' ')).toContain('a: [ ] 2 items');
    expect(inDoc('file-preview-json-broken')).toBeNull();
    document.body.innerHTML = '';
    arrives('{"a":', 'roto.json');
    await show(item('roto.json', 'json'), 'es');
    await flush();
    expect(inDoc('file-preview-text')?.textContent).toBe('{"a":');
    expect(inDoc('file-preview-json-broken')?.textContent).toContain('no es un JSON válido');
  });

  it('shows a real .xlsx as a table per sheet, its cells as the sheet shows them', async () => {
    arrives(sample('sample.xlsx'), 'ventas.xlsx');
    await show(item('ventas.xlsx', '', XLSX), 'es');
    // Its library loads cold and reads the file in its own time, as the .docx's does (hub#1300).
    await settled();
    expect(inDoc('file-preview-table')).not.toBeNull();
    const cells = [...(inDoc('file-preview-table')?.querySelectorAll('th, td') ?? [])].map((cell) => cell.textContent);
    expect(cells.slice(0, 8)).toEqual(['Producto', 'Precio', 'Fecha', 'Pagado', 'Café solo', '1,2', '03/11/2026', '1']);
    await drawn('file-preview-sheet-tabs');
    expect([...document.querySelectorAll('[data-testid="file-preview-sheet-tab"]')].map((tab) => tab.textContent?.trim())).toEqual(['Ventas', 'Notas']);
    expect(inDoc('file-preview-none')).toBeNull();
  });

  it('shows a percentage, a time and a duration of a sheet as its cells’ formats do, in the person’s language', async () => {
    // One row: 1500 as euros, 0.1 and 0.21 as «0%», 9:30 as «hh:mm», 25:30 as «[h]:mm» and 7.5 as «0.0" h"».
    arrives(sample('formats.xlsx'), 'horario.xlsx');
    await show(item('horario.xlsx', '', XLSX), 'es');
    await settled();
    const cells = [...(inDoc('file-preview-table')?.querySelectorAll('td') ?? [])].map((cell) => cell.textContent?.replace(/\s/g, ' '));
    expect(cells).toEqual(['1500', '10 %', '21 %', '9:30', '25:30', '7,5']);
  });

  it('shows a date with its time to the second when its cell’s format shows the seconds, and without them when not', async () => {
    // 25/12/2026 8:59:45 as «dd/mm/yyyy h:mm:ss» and 25/12/2026 23:59:40 as «dd/mm/yyyy h:mm».
    arrives(sample('date-times.xlsx'), 'fichajes.xlsx');
    await show(item('fichajes.xlsx', '', XLSX), 'es');
    await settled();
    const cells = [...(inDoc('file-preview-table')?.querySelectorAll('td') ?? [])].map((cell) => cell.textContent);
    expect(cells).toEqual(['25/12/2026, 8:59:45', '25/12/2026, 23:59']);
  });

  it('shows a real .docx as its formatted text, and nothing of it runs', async () => {
    arrives(sample('sample.docx'), 'informe.docx');
    await show(item('informe.docx', '', DOCX));
    // Its library loads cold and reads the file in its own time: on a busy machine, longer than any clock (hub#1293).
    await settled();
    expect(inDoc('file-preview-document')?.querySelector('h1')?.textContent).toBe('Informe de noviembre');
    expect(document.querySelector('[data-testid="file-preview"] script, [data-testid="file-preview"] [onerror]')).toBeNull();
    expect(inDoc('file-preview-document')?.textContent).toContain('<script>alert(1)</script>');
  });

  it('a spreadsheet or a document that cannot be read says so (damaged), with the download', async () => {
    arrives(new Uint8Array([80, 75, 3, 4, 9, 9, 9]), 'roto.xlsx');
    await show(item('roto.xlsx', '', XLSX), 'es');
    // Each library is brought cold and refuses the file in its own time (hub#1300): each wait goes right after the
    // `show()` of a file the preview is still opening.
    await settled();
    expect(inDoc('file-preview-damaged')).not.toBeNull();
    expect(inDoc('file-preview-damaged')?.textContent).toContain('No se pudo leer el archivo');
    expect(inDoc('file-preview-damaged')?.textContent).toContain('Descárgalo');
    expect(inDoc('file-preview-error')).toBeNull();
    expect(inDoc('file-preview-download')).not.toBeNull();
    document.body.innerHTML = '';
    arrives(sample('sample.xlsx'), 'informe.docx');
    await show(item('informe.docx', '', DOCX));
    await settled();
    expect(inDoc('file-preview-damaged')?.textContent).toContain('The file could not be read');
  });

  it('one heavier than the preview reads is not even fetched: «too large», with the download', async () => {
    await show(heavy(item('enorme.xlsx', '', XLSX)), 'es');
    await flush();
    expect(fetchFile).not.toHaveBeenCalled();
    expect(inDoc('file-preview-too-large')?.textContent).toContain('Demasiado grande para la vista previa');
    expect(inDoc('file-preview-too-large')?.textContent).toContain('10 MB');
    document.body.innerHTML = '';
    await show(heavy(item('enorme.docx', '', DOCX)));
    await flush();
    expect(inDoc('file-preview-too-large')?.textContent).toContain('up to 10 MB');
  });

  it('a type it cannot show says so and offers the download, in the person’s language', async () => {
    await show(item('hoja.xls', '', 'application/vnd.ms-excel'), 'es');
    expect(inDoc('file-preview-none')?.textContent).toContain('Sin vista previa');
    expect(inDoc('file-preview-none')?.textContent).toContain('Descárgalo para abrirlo');
    expect(fetchFile).not.toHaveBeenCalled();
  });

  it('a file that does not arrive reads as that, never a blank viewer', async () => {
    vi.mocked(fetchFile).mockRejectedValue(Object.assign(new Error('lost'), { code: 'network_error' }));
    await show(item('informe.pdf', 'pdf', 'application/pdf'));
    await flush();
    expect(inDoc('file-preview-error')?.textContent).toContain('The file could not be opened');
    expect(inDoc('file-preview-error')?.textContent).toContain('did not arrive');
    expect(inDoc('file-preview-pdf')).toBeNull();
  });

  // After a deploy the page still asks for the old reader of PDF, and the server no longer has it (a 404): a piece of the
  // page that did not arrive, never the file being damaged.
  describe('its reader of the file did not arrive after a deploy', () => {
    const lostReader = () => lostFile('http://localhost/static/spa/assets/pdf.worker-D37C4zgs.js');

    afterEach(() => vi.unstubAllGlobals());

    it('loads the page again, with the new version, once the server answers for it: never «damaged»', async () => {
      arrives(new Uint8Array([37, 80, 68, 70]), 'factura.pdf');
      mocks.renderPdf.mockRejectedValue(lostReader());
      serverAnswers(404);
      const reload = stubReload();
      await show(item('factura.pdf', 'pdf', 'application/pdf'), 'es');
      await flush();
      expect(reload).toHaveBeenCalledOnce();
      expect(inDoc('file-preview-damaged')).toBeNull();
    });

    it('without an answer from the server it says the file did not arrive, with the connection to check', async () => {
      arrives(new Uint8Array([37, 80, 68, 70]), 'factura.pdf');
      mocks.renderPdf.mockRejectedValue(lostReader());
      serverSilent();
      const reload = stubReload();
      await show(item('factura.pdf', 'pdf', 'application/pdf'), 'es');
      await settled();
      expect(reload).not.toHaveBeenCalled();
      expect(inDoc('file-preview-damaged')).toBeNull();
      expect(inDoc('file-preview-error')?.textContent).toContain('No se pudo abrir el archivo');
      expect(inDoc('file-preview-error')?.textContent).toContain('Revisa la conexión');
    });
  });

  it('an image that does not load reads as that too', async () => {
    await show(item('foto.png', 'image', 'image/png'));
    inDoc('file-preview-image')?.dispatchEvent(new Event('error'));
    await flush();
    expect(inDoc('file-preview-error')).not.toBeNull();
  });

  it('shows a loading line while the file comes', async () => {
    vi.mocked(fetchFile).mockReturnValue(new Promise(() => undefined));
    await show(item('notas.txt', 'text'));
    expect(inDoc('file-preview-loading')?.textContent).toContain('Opening the file');
  });

  // In Chrome on a tablet or a phone, `vh` also counts the screen under the address bar: a viewer sized by it was taller
  // than the page, with «Download» and «Close» cut off (measured in base-files-preview-fits-low-screen.spec.ts).
  it('is never sized by the screen under the address bar', () => {
    const sfc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'FilePreview.vue'), 'utf8');
    const style = /<style[^>]*>([\s\S]*)<\/style>/.exec(sfc)?.[1] ?? '';
    expect(style).toMatch(/\.file-preview\s*\{[^}]*--height:\s*min\(860px,\s*92%\);/);
    expect(style).not.toMatch(/\d+[dls]?vh/);
  });
});

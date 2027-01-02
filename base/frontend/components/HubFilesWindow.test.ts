// «Hub files»: the window the file picker of any field opens on Android to take a file already uploaded to Files. It
// opens on the folders and the newest files of every folder (`base.file.list`, `base.file.recent`), opens a folder with
// its crumbs, searches every folder by name, shows what the field does not take but does not let it be chosen, and hands
// the field the file chosen, read from where Files serves it, as a `File` like one of the device.
import { fetchFile } from '@erplora/ui/sdk';
import { toastError } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { flush, mountBase } from '../__tests__/mount-base';
import type { FileItemOut, FileListOut } from '../../../frontend/generated/operation-types/base';
import HubFilesWindow from './HubFilesWindow.vue';

vi.mock('@erplora/ui/sdk', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/sdk')>()),
  fetchFile: vi.fn(),
}));

const TID = 'hub-files';

function item(path: string, content_type: string, modified = '2026-12-12T10:00:00Z', size = 2048): FileItemOut {
  return { path, name: path.split('/').at(-1) ?? path, size, modified, content_type, preview: content_type === 'application/pdf' ? 'pdf' : '', opens: '', read: null };
}

const MAKRO = item('Facturas/Factura Makro.pdf', 'application/pdf');
const PRICES = item('Precios.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '2026-12-10T10:00:00Z');
const PHOTO = item('Fotos/Bravas.jpg', 'image/jpeg', '2026-12-09T10:00:00Z');

function listing(folder = '', files: FileItemOut[] = []): FileListOut {
  return {
    folder,
    crumbs: folder ? folder.split('/').map((name, at, parts) => ({ path: parts.slice(0, at + 1).join('/'), name })) : [],
    folders: [
      { path: 'Facturas', name: 'Facturas', children: [{ path: 'Facturas/2026', name: '2026', children: [] }] },
      { path: 'Fotos', name: 'Fotos', children: [] },
    ],
    files,
    space: { used_bytes: 0, limit_bytes: null },
    can: { upload: true, delete: true },
    app: '',
    app_folders: [],
  };
}

type Reply = (params: URLSearchParams) => Response | Promise<Response>;
/** `base.file.recent` answers no preview code: the window draws each icon from the file's type. */
const recentOf = (files: FileItemOut[]) => files.map((file) => Object.fromEntries(Object.entries(file).filter(([key]) => key !== 'preview')));
const RECENT: Reply = (params) => Response.json({ files: params.get('search') === 'zzz' ? [] : recentOf([MAKRO, PRICES, PHOTO]) });
const LIST: Reply = (params) => Response.json(listing(params.get('folder') ?? '', params.get('folder') ? [MAKRO] : [PRICES]));

async function setup(props: Record<string, unknown> = {}, replies: { recent?: Reply; list?: Reply } = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountBase(HubFilesWindow, {
    locale,
    props: { open: true, accept: 'application/pdf,image/*', multiple: false, ...props },
    onApi: ({ url }) => {
      const at = new URL(url, 'http://a.localhost');
      return at.pathname === '/api/files/recent' ? (replies.recent ?? RECENT)(at.searchParams) : (replies.list ?? LIST)(at.searchParams);
    },
  });
  await flush();
  const el = (part: string) => document.querySelector<HTMLElement & { disabled?: boolean; value?: unknown }>(`[data-testid="${TID}-${part}"]`);
  const all = (part: string) => [...document.querySelectorAll<HTMLElement>(`[data-testid^="${TID}-${part}"]`)];
  const asked = (path: string) =>
    m.net.api.filter((call) => call.url.split('?')[0] === path).map((call) => Object.fromEntries(new URL(call.url, 'http://a.localhost').searchParams));
  async function type(value: string) {
    const box = el('search')!;
    box.value = value;
    box.dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
    await flush();
  }
  return { ...m, el, all, asked, type };
}

/** Hydrated Ionic moves a button's `aria-label` from its host to the native button it draws. */
const ariaLabel = (element: Element) => element.shadowRoot?.querySelector('button')?.getAttribute('aria-label') ?? element.getAttribute('aria-label');
const text = (element: Element | null) => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
const names = (elements: Element[]) => elements.map((element) => text(element.querySelector('.hub-files__name')));

beforeEach(() => {
  vi.mocked(fetchFile).mockReset();
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('HubFilesWindow', () => {
  it('opens on the folders and the newest files of every folder', async () => {
    const s = await setup();
    expect(text(s.el('title'))).toBe('Hub files');
    expect(s.asked('/api/files/recent')).toEqual([{}]);
    expect(s.all('folder-').map(text)).toEqual(['Facturas', 'Fotos']);
    expect(names(s.all('file-'))).toEqual(['Factura Makro.pdf', 'Precios.xlsx', 'Bravas.jpg']);
    expect(text(s.el('recent-label'))).toBe('Recent');
    const icons = s.all('file-').map((row) => {
      const icon = row.querySelector('ion-icon') as (HTMLElement & { icon?: string }) | null;
      return icon?.icon ?? icon?.getAttribute('name');
    });
    expect(icons.every(Boolean) && new Set(icons).size).toBe(3);
  });

  it('shows what the field does not take, but does not let it be chosen', async () => {
    const s = await setup();
    expect(s.all('file-').map((row) => (row as HTMLButtonElement).disabled)).toEqual([false, true, false]);
  });

  it('hands the field the file chosen, as a file of the device, and closes', async () => {
    vi.mocked(fetchFile).mockResolvedValue({ blob: new Blob(['%PDF']), name: 'Factura Makro.pdf' });
    const s = await setup();
    s.el('file-0')!.click();
    await flush();
    expect(vi.mocked(fetchFile)).toHaveBeenCalledWith('/api/files/raw?path=Facturas%2FFactura+Makro.pdf', 'application/pdf');
    const [[files]] = s.wrapper.emitted('files') as [[File[]]];
    expect(files.map((file) => [file.name, file.type, file.size])).toEqual([['Factura Makro.pdf', 'application/pdf', 4]]);
    expect(s.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('says so when the file cannot be brought, and stays open', async () => {
    vi.mocked(fetchFile).mockRejectedValue(new Error('The connection was lost.'));
    const s = await setup();
    s.el('file-0')!.click();
    await flush();
    expect(toastError).toHaveBeenCalledWith('“Factura Makro.pdf” could not be opened: The connection was lost.');
    expect(s.wrapper.emitted('files')).toBeUndefined();
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });

  it('opens a folder with its crumbs, its folders and its files, and goes back up from the crumbs', async () => {
    const s = await setup();
    s.all('folder-')[0].click();
    await flush();
    expect(s.asked('/api/files').at(-1)).toEqual({ folder: 'Facturas' });
    expect(s.all('crumb').map(text)).toEqual(['Files', 'Facturas']);
    expect(s.all('folder-').map(text)).toEqual(['2026']);
    expect(names(s.all('file-'))).toEqual(['Factura Makro.pdf']);
    expect(s.el('recent-label')).toBeNull();
    s.el('crumb-root')!.click();
    await flush();
    expect(s.all('folder-').map(text)).toEqual(['Facturas', 'Fotos']);
  });

  it('searches every folder by name, and says when nothing matches', async () => {
    const s = await setup();
    await s.type('makro');
    expect(s.asked('/api/files/recent').at(-1)).toEqual({ search: 'makro' });
    expect(s.all('folder-')).toEqual([]);
    await s.type('zzz');
    expect(text(s.el('no-match'))).toBe('No file matches “zzz”.');
  });

  it('says when the business has no files yet', async () => {
    const s = await setup({}, { recent: () => Response.json({ files: [] }), list: () => Response.json({ ...listing(), folders: [] }) });
    expect(text(s.el('empty'))).toContain('No files');
  });

  it('says when the files could not be loaded, and loads them again with «Retry»', async () => {
    let fail = true;
    const s = await setup({}, { recent: (params) => (fail ? new Response(null, { status: 503 }) : RECENT(params)) });
    expect(text(s.el('error'))).toContain('The files could not be loaded');
    fail = false;
    s.el('retry')!.click();
    await flush();
    expect(names(s.all('file-'))).toEqual(['Factura Makro.pdf', 'Precios.xlsx', 'Bravas.jpg']);
  });

  it('closes with its icon-only button, named «Close»', async () => {
    const s = await setup();
    const close = s.el('close')!;
    expect([text(close), ariaLabel(close), close.getAttribute('title')]).toEqual(['', 'Close', 'Close']);
    close.click();
    await flush();
    expect(s.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('speaks Spanish', async () => {
    const s = await setup({}, {}, 'es');
    expect([text(s.el('title')), text(s.el('recent-label')), text(s.el('folders-label'))]).toEqual(['Archivos del Hub', 'Recientes', 'Carpetas']);
    expect(ariaLabel(s.el('close')!)).toBe('Cerrar');
  });
});

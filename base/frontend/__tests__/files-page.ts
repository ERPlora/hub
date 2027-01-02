// What the tests of «Files» share: a folder's listing, the screen opened on it, and how a test types, picks from a
// menu and reads what was sent. The test file mocks the confirmation, the download and Ionic's windows
// (`files-page-spies.ts`).
import { fetchFile } from '@erplora/ui/sdk';
import { afterEach, beforeEach, vi } from 'vitest';

import { mocks } from './files-page-spies';
import { flush, mountBase, OWNER } from './mount-base';
import type { FileItemOut, FileListOut } from '../../../frontend/generated/operation-types/base';
import FilesPage from '../pages/FilesPage.vue';

export const OP = 'base.file.list';
const ADMIN = { ...OWNER, permissions: [...OWNER.permissions, 'base.view_files', 'base.upload_files', 'base.delete_files'] };

export function file(path: string, over: Partial<FileItemOut> = {}): FileItemOut {
  const name = path.slice(path.lastIndexOf('/') + 1);
  return {
    path,
    name,
    size: 2048,
    modified: '2026-10-24T08:00:00Z',
    content_type: 'application/pdf',
    preview: 'pdf',
    opens: '',
    read: null,
    ...over,
  };
}

export function listing(over: Partial<FileListOut> = {}): FileListOut {
  return {
    folder: '',
    crumbs: [],
    folders: [
      { path: 'Contratos', name: 'Contratos', children: [] },
      { path: 'Facturas', name: 'Facturas', children: [{ path: 'Facturas/2026', name: '2026', children: [] }] },
    ],
    files: [file('marzo.pdf'), file('foto.png', { content_type: 'image/png', preview: 'image', size: 300 })],
    space: { used_bytes: 1536 * 1024, limit_bytes: null },
    can: { upload: true, delete: true },
    app: '',
    app_folders: [],
    ...over,
  };
}

export async function open(options: Parameters<typeof mountBase>[1] = {}, data: FileListOut | null = listing()) {
  const m = await mountBase(FilesPage, {
    path: '/files',
    routes: ['/files'],
    session: ADMIN,
    stubs: { FilePreview: true },
    ...options,
  });
  const call = await m.live();
  if (data) await m.result(call, OP, data);
  return { ...m, call };
}

/** What the fake API answers: the body with its status. */
export const reply = (status: number, body: unknown) => Response.json(body, { status });

const inDoc = (selector: string) => document.querySelector<HTMLElement>(selector);
export const byTestid = (testid: string) => inDoc(`[data-testid="${testid}"]`);
export const posted = (m: Awaited<ReturnType<typeof open>>) =>
  m.net.api.map((c) => [c.url, JSON.parse(String(c.init.body ?? '{}')) as Record<string, unknown>]);

export async function input(testid: string, value: string) {
  const field = byTestid(testid) as HTMLElement & { value?: string };
  field.dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
  await flush();
}

export async function menu(m: Awaited<ReturnType<typeof open>>, path: string | null, action: string) {
  // `null`: the open folder's own menu, beside its path.
  const button = path === null ? '[data-testid="files-folder-actions"]' : `[data-item="${path}"] [data-testid="files-item-actions"]`;
  await m.wrapper.find(button).trigger('click');
  await flush();
  byTestid(`files-action-${action}`)?.click();
  await flush();
}

/** Each test starts with the confirmation, the download and the file fetch new, and leaves the page empty. */
export function freshEachTest(): void {
  beforeEach(() => {
    mocks.confirm.mockReset();
    mocks.saveFile.mockReset();
    vi.mocked(fetchFile).mockReset();
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });
}

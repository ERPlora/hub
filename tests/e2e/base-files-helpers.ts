// What the specs of Files (base-files.spec.ts and base-files.documents.spec.ts) share: the files they upload, the
// business's files emptied and the space they take, and the parts of the screen they work with.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';

import { type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { api } from './hub-api';
import { shown, testid } from './page-on-view';

/** The real files of the preview's unit tests (hub#578): a JSON, an .xlsx of two sheets and a .docx written by an
 *  office suite, whose text carries `<script>` and `onerror` as words. */
export const SAMPLE = (name: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'base', 'frontend', '__tests__', 'files', name));
export const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export const VIEWPORTS = {
  390: { width: 390, height: 844 },
  834: { width: 834, height: 1112 },
  1440: { width: 1440, height: 900 },
} as const;

/** A 1×1 PNG. */
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);
/** A grey PNG of `width`×`height` (8-bit greyscale, no filter). */
export function png(width: number, height: number): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 0, 0, 0, 0], 8);
  const rows = Buffer.alloc((width + 1) * height, 0x99);
  for (let y = 0; y < height; y++) rows[y * (width + 1)] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
export const NOTE = 'Pay the supplier on Friday.\nAsk for the March invoice.\n';

export interface Listing {
  folders: { path: string }[];
  files: { path: string; name: string }[];
  space: { used_bytes: number };
}

/** Empties the business's files at `origin` with the owner's session, through `base.file.delete`. */
export async function wipe(context: BrowserContext, origin: string): Promise<void> {
  const { status, data } = await api<Listing>(context, origin, 'GET', '/files');
  expect(status, `the listing of ${origin}`).toBe(200);
  for (const path of [...data.folders.map((f) => f.path), ...data.files.map((f) => f.path)]) {
    const gone = await api(context, origin, 'POST', '/files/delete', { path });
    expect(gone.status, `deleting ${path} at ${origin}`).toBe(200);
  }
}

/** What the hub file store of `origin` takes now, the files its apps keep too: what «Space» says is used. */
export async function usedBytes(context: BrowserContext, origin: string): Promise<number> {
  const { status, data } = await api<Listing>(context, origin, 'GET', '/files');
  expect(status, `the listing of ${origin}`).toBe(200);
  return data.space.used_bytes;
}

export const item = (page: Page, path: string) => shown(page).locator(`[data-item="${path}"]`);
export const dialog = (page: Page, id: string) => page.locator(`ion-modal[data-testid="${id}"]`);

/** Opens the actions of `path` and picks `action` (`open`, `download`, `rename`, `move`, `delete`). */
export async function act(page: Page, path: string, action: string): Promise<void> {
  await item(page, path).locator('[data-testid="files-item-actions"]').click();
  const choice = page.locator(`ion-popover [data-testid="files-action-${action}"]`);
  await expect(choice).toBeVisible();
  await choice.click();
  await expect(page.locator('ion-popover[data-testid="files-actions-menu"]')).toBeHidden();
}

/** WCAG contrast of `locator`'s text against its own background (both opaque). */
export async function contrast(locator: Locator): Promise<number> {
  return locator.evaluate((el) => {
    // `color-mix()` computes to `color(srgb r g b)` in 0…1; the rest to `rgb(r, g, b)` in 0…255.
    const channels = (css: string) => {
      const values = (css.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
      return css.startsWith('color(') ? values : values.map((v) => v / 255);
    };
    const luminance = (css: string) => {
      const [r, g, b] = channels(css).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const style = getComputedStyle(el);
    const [fg, bg] = [luminance(style.color), luminance(style.backgroundColor)];
    return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
  });
}

export async function upload(page: Page, files: { name: string; mimeType: string; buffer: Buffer }[]): Promise<void> {
  await testid(page, 'files-upload-input').setInputFiles(files);
}

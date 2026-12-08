// Files dragged from the computer onto a page, as Chrome gets them from the desktop: the pointer at a point of the
// screen and the files read from disk, through the DevTools protocol (Playwright's mouse cannot carry files).
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';

export interface DraggedFile {
  name: string;
  buffer: Buffer;
}

export interface Point {
  x: number;
  y: number;
}

export interface FileDrag {
  moveTo: (point: Point) => Promise<void>;
  drop: () => Promise<void>;
  cancel: () => Promise<void>;
}

/** What a drag from the desktop offers: a copy. */
const COPY = 1;

function onDisk(files: DraggedFile[]): string[] {
  const folder = mkdtempSync(join(tmpdir(), 'e2e-drop-'));
  return files.map(({ name, buffer }) => {
    const path = join(folder, name);
    writeFileSync(path, buffer);
    return path;
  });
}

/** The middle of what `target` finds on screen. */
export async function middleOf(target: Locator): Promise<Point> {
  const box = await target.boundingBox();
  if (!box) throw new Error(`middleOf: ${target.toString()} is not on screen`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** A drag of `files` that came into the page and is over `point`, until the spec drops it or lets it go. */
export async function dragFiles(page: Page, files: DraggedFile[], point: Point): Promise<FileDrag> {
  const session = await page.context().newCDPSession(page);
  const data = { items: [], files: onDisk(files), dragOperationsMask: COPY };
  let at = point;
  const send = (type: 'dragEnter' | 'dragOver' | 'drop' | 'dragCancel') => session.send('Input.dispatchDragEvent', { type, x: at.x, y: at.y, data });
  await send('dragEnter');
  await send('dragOver');
  return {
    moveTo: async (next) => {
      at = next;
      await send('dragOver');
    },
    drop: async () => {
      await send('drop');
      await session.detach();
    },
    cancel: async () => {
      await send('dragCancel');
      await session.detach();
    },
  };
}

/**
 * From now on, whether the page took each drag over it and each drop (`preventDefault`): Chrome opens a file dropped
 * where the page did not take it, and the screen is lost. Headless Chromium does not open it, so a spec reads this.
 */
export async function watchDrops(page: Page): Promise<() => Promise<{ type: string; taken: boolean }[]>> {
  await page.evaluate(() => {
    const seen: { type: string; taken: boolean }[] = [];
    (window as unknown as { e2eDrops: typeof seen }).e2eDrops = seen;
    for (const type of ['dragover', 'drop']) {
      window.addEventListener(type, (event) => seen.push({ type, taken: event.defaultPrevented }));
    }
  });
  return () => page.evaluate(() => (window as unknown as { e2eDrops: { type: string; taken: boolean }[] }).e2eDrops);
}

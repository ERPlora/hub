import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Page } from '@playwright/test';

import { capture } from './captures';
import { horizontalOverflow } from './page-on-view';
import { painted } from './still';

const SHOTS = '/tmp/reports-ui-shots';

/** The three sizes every screen of Reports is checked at: a phone, a tablet and a desk. */
export const REPORT_SIZES = [
  { width: 390, height: 844 },
  { width: 820, height: 1112 },
  { width: 1280, height: 900 },
] as const;

export function prepareReportShots(): void {
  mkdirSync(SHOTS, { recursive: true });
}

export async function captureReports(page: Page, name: string, scheme: 'light' | 'dark'): Promise<void> {
  await page.emulateMedia({ colorScheme: scheme });
  // A switched scheme repaints through colour transitions (an ion-item's background among them) that start on the next
  // frame, too late for `capture` to see them moving: let them start first.
  await painted(page);
  expect(await horizontalOverflow(page), `${name}: no horizontal overflow`).toBeLessThanOrEqual(0);
  const png = await capture(page, `REPORTS-${name}-${scheme}`);
  writeFileSync(join(SHOTS, `${name}-${scheme}.png`), png);
}

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Page } from '@playwright/test';

import { capture, horizontalOverflow } from './helpers';

const SHOTS = '/tmp/reports-ui-shots';

export function prepareReportShots(): void {
  mkdirSync(SHOTS, { recursive: true });
}

export async function captureReports(page: Page, name: string, scheme: 'light' | 'dark'): Promise<void> {
  await page.emulateMedia({ colorScheme: scheme });
  expect(await horizontalOverflow(page), `${name}: no horizontal overflow`).toBeLessThanOrEqual(0);
  const png = await capture(page, `REPORTS-${name}-${scheme}`);
  writeFileSync(join(SHOTS, `${name}-${scheme}.png`), png);
}

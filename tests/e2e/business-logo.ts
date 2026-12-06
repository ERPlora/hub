// The business's logo (BASE-F134) for the specs that need one: the image they upload, through Settings › Business or
// its route, and the removal that leaves the business as a spec found it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { type BrowserContext, expect, type Page } from '@playwright/test';

import { api } from './hub-api';
import { HUB_DIR } from './paths';
import { A } from './stack';
import { post } from './service-helpers';

export const LOGO_FILE = {
  filename: 'logo.png',
  content_type: 'image/png',
  data_base64: readFileSync(join(HUB_DIR, 'base', 'static', 'base', 'img', 'logo.png')).toString('base64'),
};

export interface KeptLogo {
  id: string;
  url: string;
  print_url: string;
}

/** Chooses the logo in Settings › Business (open on `page`) and waits for both pictures. */
export async function chooseBusinessLogo(page: Page): Promise<KeptLogo> {
  const uploaded = page.waitForResponse((response) => response.url().endsWith('/api/business/logo') && response.status() === 200);
  await page.locator('[data-testid=business-logo-file]').setInputFiles({
    name: LOGO_FILE.filename,
    mimeType: LOGO_FILE.content_type,
    buffer: Buffer.from(LOGO_FILE.data_base64, 'base64'),
  });
  const kept = (await (await uploaded).json()) as KeptLogo;
  await expect(page.locator('[data-testid=business-logo-image]')).toHaveAttribute('src', kept.url);
  await expect(page.locator('[data-testid=business-logo-print-image]')).toHaveAttribute('src', kept.print_url);
  return kept;
}

/** The business's logo, uploaded by its route as the owner of `context`. */
export function setBusinessLogo(context: BrowserContext): Promise<KeptLogo> {
  return post<KeptLogo>(context, '/business/logo', LOGO_FILE, 200);
}

export async function removeBusinessLogo(context: BrowserContext): Promise<void> {
  await post(context, '/business/logo/remove', {}, 200);
}

/** Whether the business has a logo now. */
export async function hasBusinessLogo(context: BrowserContext): Promise<boolean> {
  const business = await api<{ logo_url: string }>(context, A, 'GET', '/business');
  expect(business.status).toBe(200);
  return business.data.logo_url !== '';
}

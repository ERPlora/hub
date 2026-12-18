// A signed-in page of hub `a` in English, at the three widths the screens are checked in, and its API for the setup
// of a spec (never the check itself).
import { type Browser, type BrowserContext, expect, type Page } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import { type Credentials } from './saas-sign-in';
import { A } from './stack';

export const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 834, height: 1112 },
  phone: { width: 390, height: 844 },
} as const;

export async function signedIn(
  browser: Browser,
  next: string,
  viewport: { width: number; height: number } = VIEWPORTS.desktop,
  credentials?: Credentials,
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: A, viewport, locale: 'en-US' });
  const page = await context.newPage();
  await login(page, A, next, credentials);
  return { context, page };
}

/** POST to the hub's API with the page's session; fails the test on anything but `status`. */
export async function post<T>(context: BrowserContext, path: string, body: unknown, status = 200): Promise<T> {
  const res = await api<T>(context, A, 'POST', path, body);
  expect(res.status, `${path} ${JSON.stringify(res.data)}`).toBe(status);
  return res.data;
}

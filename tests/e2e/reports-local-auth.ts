// A local owner session for the isolated Reports stack; no SaaS process is needed by this spec.
import { execFileSync } from 'node:child_process';

import { type Browser, type BrowserContext, type BrowserContextOptions, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { A, STACK } from './stack';

interface Cookies {
  session: string;
  csrf: string;
}

function ownerCookies(): Cookies {
  const python = [
    'import json',
    'from django.contrib.auth import get_user_model',
    'from django.test import Client',
    'from base.models import Membership',
    'user, _ = get_user_model().objects.get_or_create(username="reports-e2e-owner", defaults={"email": "reports@example.com", "first_name": "Reports"})',
    'Membership.objects.update_or_create(user=user, host="a", defaults={"role": Membership.Role.OWNER})',
    'client = Client(HTTP_HOST="a.localhost")',
    'client.force_login(user)',
    'client.get("/", HTTP_HOST="a.localhost")',
    'print(json.dumps({"session": client.cookies.get("sessionid").value, "csrf": client.cookies.get("csrftoken").value}))',
  ].join('; ');
  return inBusinessA<Cookies>(python);
}

/** The JSON the last line of `python` prints, run by `manage.py shell` in business `a` of this stack. */
export function inBusinessA<T>(python: string): T {
  const output = execFileSync('uv', ['run', 'python', 'manage.py', 'shell', '--hub', 'a', '-c', python], {
    env: { ...process.env, DB_NAME: STACK.database },
    encoding: 'utf8',
  });
  return JSON.parse(output.trim().split('\n').at(-1)!) as T;
}

/** The owner of `a`, signed in on Reports; in `language` (its cookie, as the language picker leaves it) when asked. */
export async function localOwner(
  browser: Browser,
  viewport: { width: number; height: number },
  options: Pick<BrowserContextOptions, 'hasTouch'> & { language?: 'es' } = {},
): Promise<{ context: BrowserContext; page: Page }> {
  const { language, ...contextOptions } = options;
  const context = await browser.newContext({ ...contextOptions, baseURL: A, viewport, ...(language ? { locale: 'es-ES' } : {}) });
  const cookies = ownerCookies();
  await context.addCookies([
    { name: 'sessionid', value: cookies.session, domain: 'a.localhost', path: '/' },
    { name: 'csrftoken', value: cookies.csrf, domain: 'a.localhost', path: '/' },
    ...(language ? [{ name: 'django_language', value: language, domain: 'a.localhost', path: '/' }] : []),
  ]);
  const page = await context.newPage();
  await page.goto(`${A}/reports/reports`);
  return { context, page };
}

/** For the whole spec: turns on in `a`, as its local owner, each app of `needed` that is off, and turns those off again
 *  once the spec ends. */
export function appsOnForTheSpec(needed: readonly string[]): void {
  const turnedOn: string[] = [];
  const desk = { width: 1280, height: 900 };
  test.beforeAll(async ({ browser }) => {
    const { context } = await localOwner(browser, desk);
    await turnOnMissing(context, A, needed, turnedOn);
    await context.close();
  });
  test.afterAll(async ({ browser }) => {
    const { context } = await localOwner(browser, desk);
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  });
}

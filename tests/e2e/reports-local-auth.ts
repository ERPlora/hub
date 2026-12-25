// A local owner session for the isolated Reports stack; no SaaS process is needed by this spec.
import { execFileSync } from 'node:child_process';

import type { Browser, BrowserContext, BrowserContextOptions, Page } from '@playwright/test';

import { A, STACK } from './stack';

/** Who signs in: a role of `Membership.Role`. */
type LocalRole = 'OWNER' | 'ACCOUNTANT';

interface Cookies {
  session: string;
  csrf: string;
}

// The owner's person in the business is made as every real entry makes it: without it the session names the owner by
// its account until its first write, and what a screen keeps for «this person» (an assistant's conversation) is dropped.
function cookiesOf(role: LocalRole): Cookies {
  const [username, name] = role === 'OWNER' ? ['reports-e2e-owner', 'Reports'] : [`local-e2e-${role.toLowerCase()}`, 'Local'];
  const python = [
    'import json',
    'from django.contrib.auth import get_user_model',
    'from django.test import Client',
    'from base.models import Membership',
    'from base.services.sessions import ensure_hub_user',
    `user, _ = get_user_model().objects.get_or_create(username="${username}", defaults={"email": "${name.toLowerCase()}@example.com", "first_name": "${name}"})`,
    `Membership.objects.update_or_create(user=user, host="a", defaults={"role": Membership.Role.${role}})`,
    'ensure_hub_user(user)',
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

/** Signs `context` in as the owner of `a` (or as its `role`); in `language` (its cookie, as the language picker leaves
 *  it) when asked. */
export async function signInOwner(context: BrowserContext, language?: 'es', role: LocalRole = 'OWNER'): Promise<void> {
  const cookies = cookiesOf(role);
  await context.addCookies([
    { name: 'sessionid', value: cookies.session, domain: 'a.localhost', path: '/' },
    { name: 'csrftoken', value: cookies.csrf, domain: 'a.localhost', path: '/' },
    ...(language ? [{ name: 'django_language', value: language, domain: 'a.localhost', path: '/' }] : []),
  ]);
}

/** The owner of `a` (or its `role`), signed in on Reports; in `language` (its cookie, as the language picker leaves it) when asked. */
export async function localOwner(
  browser: Browser,
  viewport: { width: number; height: number },
  options: Pick<BrowserContextOptions, 'hasTouch'> & { language?: 'es'; role?: LocalRole } = {},
): Promise<{ context: BrowserContext; page: Page }> {
  const { language, role, ...contextOptions } = options;
  const context = await browser.newContext({ ...contextOptions, baseURL: A, viewport, ...(language ? { locale: 'es-ES' } : {}) });
  await signInOwner(context, language, role);
  const page = await context.newPage();
  await page.goto(`${A}/reports/reports`);
  return { context, page };
}

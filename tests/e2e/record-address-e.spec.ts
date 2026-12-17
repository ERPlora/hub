// A record of Reports, Automations, the platform and WhatsApp opens at an address of its own. A saved report, an
// automation, a person's page and what a role allows are their own pages, which copy their link from the top bar and
// open from it in a new tab. A WhatsApp template opens in a window over Settings (`open=<id>&modal=record`), which comes
// back after a reload, opens from its link, closes with its own button and with Back, and copies its link. A WhatsApp
// conversation keeps its own parameter (`?conversation=<id>`): opening it adds an entry that Back closes, «Copy link»
// in its panel copies it, and opened from its link with no list behind, closing it puts the list in its place. At 390,
// 834 and 1440.
// flow: REPORTS-F08
// flow: FLOW-F02
// flow: BASE-F81, BASE-F82
// flow: WHATSAPP_INBOX-F05, WHATSAPP_INBOX-F30
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { login } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { allowsTheClipboard, copiesItsLink, entries, modal, newTab, opensInItsWindow, rowOf } from './record-address-helpers';
import { A } from './stack';
import { cleanUp as cleanWhatsApp, e2ePhone, pushChannel, receive, template } from './whatsapp-helpers';

const TAG = 'E2E RecE';
const stamp = (): string => Date.now().toString(36).toUpperCase();

allowsTheClipboard();

test.afterAll(() => {
  cleanWhatsApp();
});

/** A record that is its own page: opened from its row, it copies its link, which opens it in a new tab. */
interface InItsPage {
  list: string;
  row: (tab: Page) => Locator;
  path: RegExp;
  /** Waits until the page shows the record. */
  shows: (tab: Page) => Promise<void>;
  copy: string;
  shot: string;
}

async function copiesThePageLink(page: Page, context: BrowserContext, record: InItsPage): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await page.goto(record.list);
    await record.row(page).click();
    await expect(page).toHaveURL(record.path);
    await record.shows(page);
    await capture(page, `RECORD-ADDRESS-${record.shot}-${size.label}`);
    await copiesItsLink(page, record.copy);

    const shared = await newTab(context, page.url(), size);
    await expect(shared).toHaveURL(record.path);
    await record.shows(shared);
    await shared.close();
  }
}

const inputHolds = (testid: string, value: string) => (tab: Page) => expect(shown(tab).locator(`[data-testid=${testid}] input`)).toHaveValue(value);

test('REPORTS-F08: a saved report copies its own link from its top bar, and the link opens it in a new tab', async ({ page, context }) => {
  await login(page, A, '/reports/reports');
  const title = `${TAG} ${stamp()}`;
  const created = await api<{ id: string }>(context, A, 'POST', '/reports/reports', { sources: [{ key: 'sales', params: {} }] });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
  const { id } = created.data;
  try {
    expect((await api(context, A, 'POST', '/reports/reports/save', { id, title })).status).toBe(200);
    await copiesThePageLink(page, context, {
      list: `${A}/reports/reports?search=${encodeURIComponent(title)}`,
      row: rowOf('reports-list', id),
      path: new RegExp(`/reports/reports/${id}$`),
      shows: inputHolds('notebook-title', title),
      copy: 'notebook-copy-link',
      shot: 'report',
    });
  } finally {
    await api(context, A, 'POST', '/reports/reports/delete', { id });
  }
});

test('FLOW-F02: an automation copies its own link from its top bar, and the link opens it in a new tab', async ({ page, context }) => {
  await login(page, A, '/flow/automations');
  const name = `${TAG} ${stamp()}`;
  const created = await api<{ id: string }>(context, A, 'POST', '/flow/flows', { name, trigger: { kind: 'manual' }, steps: [] });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
  const { id } = created.data;
  try {
    await copiesThePageLink(page, context, {
      list: `${A}/flow/automations?search=${encodeURIComponent(name)}`,
      row: rowOf('flow-list', id),
      path: new RegExp(`/flow/automations/${id}$`),
      shows: inputHolds('flow-editor-name', name),
      copy: 'flow-editor-copy-link',
      shot: 'automation',
    });
  } finally {
    await api(context, A, 'POST', '/flow/flows/delete', { id });
  }
});

test('BASE-F81: a person’s page copies its own link from its top bar, and the link opens it in a new tab', async ({ page, context }) => {
  await login(page, A, '/employees');
  const staff = await api<{ people: { id: string; name: string; me: boolean }[] }>(context, A, 'GET', '/people');
  const person = staff.data.people.find((one) => !one.me) ?? staff.data.people[0];
  await copiesThePageLink(page, context, {
    list: `${A}/employees`,
    row: rowOf('people', person.id),
    path: new RegExp(`/employees/${person.id.replace(':', '(:|%3A)')}$`),
    shows: async (tab) => expect(shown(tab).locator('[data-testid=person-data]')).toBeVisible(),
    copy: 'person-copy-link',
    shot: 'person',
  });
});

test('BASE-F82: what a role allows copies its own link from its top bar, and the link opens it in a new tab', async ({ page, context }) => {
  await login(page, A, '/employees#roles');
  await copiesThePageLink(page, context, {
    list: `${A}/employees#roles`,
    row: (tab) => shown(tab).locator('[data-testid=roles-row]').filter({ hasText: /Employee|Empleado/ }).first(),
    path: /\/employees\/roles\/hub_employee$/,
    shows: async (tab) => expect(shown(tab).locator('[data-testid=role-members]')).toBeVisible(),
    copy: 'role-copy-link',
    shot: 'role',
  });
});

test('WHATSAPP_INBOX-F30: a template opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  const name = `e2e_rec_${stamp().toLowerCase()}`;
  pushChannel({ status: 'connected', templates: [template(name)] });
  const id = psql(`select id from whatsapp_inbox_template where name = '${name}' and deleted_at is null`);
  await login(page, A, '/whatsapp_inbox/settings');
  const window = modal('whatsapp-inbox-template-editor');
  await opensInItsWindow(page, context, {
    list: `${A}/whatsapp_inbox/settings?search=${name}`,
    id,
    row: rowOf('whatsapp-inbox-templates', id),
    window,
    // Its name is not changed once made: the sheet says it in its title.
    shows: (tab) => expect(window(tab).getByText(`Edit template — ${name}`)).toBeVisible(),
    copy: 'whatsapp-inbox-template-editor-copy-link',
    close: 'whatsapp-inbox-template-editor-close',
    shot: 'template',
  });
});

test('WHATSAPP_INBOX-F05: an open conversation keeps its address, copies its link, and Back or its own button closes it', async ({ page, context }) => {
  const contact = `${TAG} ${stamp()}`;
  const { conversation_id: id } = receive(e2ePhone(), 'Hola', contact);
  await login(page, A, '/whatsapp_inbox/inbox');
  const panel = (tab: Page) => shown(tab).locator('[data-testid=whatsapp-inbox-detail]');
  const opened = (tab: Page) => expect(panel(tab).locator('[data-testid=whatsapp-inbox-detail-name]')).toHaveText(contact);
  const close = (tab: Page) => panel(tab).locator('[data-testid=whatsapp-inbox-detail-close]').click();
  const row = rowOf('whatsapp-inbox', id);
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await page.goto(`${A}/whatsapp_inbox/inbox?search=${encodeURIComponent(contact)}`);
    await row(page).click();
    await opened(page);
    await expect(page).toHaveURL(new RegExp(`[?&]conversation=${id}$`));
    await capture(page, `RECORD-ADDRESS-conversation-${size.label}`);
    await copiesItsLink(page, 'whatsapp-inbox-detail-copy-link');
    const link = page.url();

    // Opening it added a step in front of the searched list: Back lands on that list, which a replaced entry would not.
    await page.goBack();
    await expect(panel(page)).toBeHidden();
    await expect(page).not.toHaveURL(/conversation=/);
    await expect(page).toHaveURL(/[?&]search=/);
    await page.goForward();
    await opened(page);
    await close(page);
    await expect(panel(page)).toBeHidden();
    await expect(page).not.toHaveURL(/conversation=/);

    const shared = await newTab(context, link, size);
    await opened(shared);
    const behind = await entries(shared);
    await close(shared);
    await expect(panel(shared)).toBeHidden();
    await expect(shared).not.toHaveURL(/conversation=/);
    await expect(row(shared)).toBeVisible();
    expect(await entries(shared)).toBe(behind);
    await shared.close();
  }
});

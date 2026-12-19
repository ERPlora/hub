// A record of Reports, Automations, the platform and WhatsApp opens at an address of its own. A saved report, an
// automation, a person's page and what a role allows are their own pages, which come back after a reload, copy their
// link from the top bar, open from it in a new tab and leave for their list with the bar's back arrow and with Back. A WhatsApp template opens in a window over Settings (`open=<id>&modal=record`), which comes
// back after a reload, opens from its link, closes with its own button and with Back, and copies its link. A WhatsApp
// conversation keeps its own parameter (`?conversation=<id>`): opening it adds an entry that Back closes, «Copy link»
// in its panel copies it, and opened from its link with no list behind, closing it puts the list in its place. At 390,
// 834 and 1440.
// flow: REPORTS-F08
// flow: FLOW-F02
// flow: BASE-F81, BASE-F82
// flow: WHATSAPP_INBOX-F05, WHATSAPP_INBOX-F30
import { expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { allowsTheClipboard, modal, opensAsItsPage, opensInItsWindow, opensUnderItsParameter, rowOf } from './record-address-helpers';
import { A } from './stack';
import { cleanUp as cleanWhatsApp, e2ePhone, keepPhoto, pushChannel, receive, restorePhoto, template } from './whatsapp-helpers';

const TAG = 'E2E RecE';
const stamp = (): string => Date.now().toString(36).toUpperCase();

allowsTheClipboard();

// What WhatsApp's tests make the Hub ask erplora.com may bring its photo of `a` back: kept first, put back last.
test.beforeAll(() => {
  keepPhoto();
});

test.afterAll(() => {
  cleanWhatsApp();
  restorePhoto();
});

test('REPORTS-F08: a saved report is its own page: it comes back on a reload and from its link, and Back leaves it for the list', async ({ page, context }) => {
  await login(page, A, '/reports/reports');
  const title = `${TAG} ${stamp()}`;
  const created = await api<{ id: string }>(context, A, 'POST', '/reports/reports', { sources: [{ key: 'sales', params: {} }] });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
  const { id } = created.data;
  try {
    expect((await api(context, A, 'POST', '/reports/reports/save', { id, title })).status).toBe(200);
    await opensAsItsPage(page, context, {
      list: `${A}/reports/reports?search=${encodeURIComponent(title)}`,
      listPath: /\/reports\/reports(\?|$)/,
      recordPath: new RegExp(`/reports/reports/${id}$`),
      row: rowOf('reports-list', id),
      shows: (tab) => shown(tab).locator('[data-testid=notebook-title]'),
      listedAfterBack: true,
      copy: 'notebook-copy-link',
      shot: 'report',
    });
  } finally {
    await api(context, A, 'POST', '/reports/reports/delete', { id });
  }
});

test('FLOW-F02: an automation is its own page: it comes back on a reload and from its link, and Back leaves it for the list', async ({ page, context }) => {
  await login(page, A, '/flow/automations');
  const name = `${TAG} ${stamp()}`;
  const created = await api<{ id: string }>(context, A, 'POST', '/flow/flows', { name, trigger: { kind: 'manual' }, steps: [] });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
  const { id } = created.data;
  try {
    await opensAsItsPage(page, context, {
      list: `${A}/flow/automations?search=${encodeURIComponent(name)}`,
      listPath: /\/flow\/automations(\?|$)/,
      recordPath: new RegExp(`/flow/automations/${id}$`),
      row: rowOf('flow-list', id),
      shows: (tab) => shown(tab).locator('[data-testid=flow-editor-name]'),
      listedAfterBack: true,
      copy: 'flow-editor-copy-link',
      shot: 'automation',
    });
  } finally {
    await api(context, A, 'POST', '/flow/flows/delete', { id });
  }
});

test('BASE-F81: a person is their own page: it comes back on a reload and from its link, and Back leaves it for the list', async ({ page, context }) => {
  await login(page, A, '/employees');
  const staff = await api<{ people: { id: string; name: string; me: boolean }[] }>(context, A, 'GET', '/people');
  const person = staff.data.people.find((one) => !one.me) ?? staff.data.people[0];
  await opensAsItsPage(page, context, {
    list: `${A}/employees`,
    listPath: /\/employees$/,
    recordPath: new RegExp(`/employees/${person.id.replace(':', '(:|%3A)')}$`),
    row: rowOf('people', person.id),
    shows: (tab) => shown(tab).locator('[data-testid=person-data]'),
    listedAfterBack: true,
    copy: 'person-copy-link',
    shot: 'person',
  });
});

test('BASE-F82: what a role allows is its own page: it comes back on a reload and from its link, and Back leaves it for the list', async ({ page, context }) => {
  await login(page, A, '/employees#roles');
  await opensAsItsPage(page, context, {
    list: `${A}/employees#roles`,
    listPath: /\/employees#roles$/,
    recordPath: /\/employees\/roles\/hub_employee$/,
    row: (tab) => shown(tab).locator('[data-testid=roles-row]').filter({ hasText: /Employee|Empleado/ }).first(),
    shows: (tab) => shown(tab).locator('[data-testid=role-members]'),
    listedAfterBack: true,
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
  const pane = (tab: Page) => shown(tab).locator('[data-testid=whatsapp-inbox-detail]');
  await opensUnderItsParameter(page, context, {
    list: `${A}/whatsapp_inbox/inbox?search=${encodeURIComponent(contact)}`,
    param: 'conversation',
    id,
    row: rowOf('whatsapp-inbox', id),
    pane,
    shows: (tab) => expect(pane(tab).locator('[data-testid=whatsapp-inbox-detail-name]')).toHaveText(contact),
    copy: 'whatsapp-inbox-detail-copy-link',
    close: 'whatsapp-inbox-detail-close',
    shot: 'conversation',
  });
});

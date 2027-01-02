// The sheets of a record, the till with a check and its windows (text-fits-till.ts), the faces of «Switch user»
// (text-fits-faces.ts), the window that delivers a sales order, the email inbox with its «Drafts», its «Scheduled»
// and a scheduled answer in its thread, and the notice of an upload, with the steps of text-fits-steps.ts, for
// screens-text-fits.spec.ts: what opens with a press on a row, only with an account connected or only after
// something is done, filled through each app's own API with names as long as real ones, and how the seed takes them
// away. A sheet's title is the record's name, and often the only place of the sheet that says it, as the notice is
// the only one that says why a file was refused.
import { randomUUID } from 'node:crypto';

import { type BrowserContext, expect, type Page } from '@playwright/test';

import { upload } from './base-files-helpers';
import { cardDeletes } from './customer-helpers';
import { api } from './hub-api';
import { connectAccount, customerWrites, fakeMailUp, forgetAccounts } from './email-inbox-helpers';
import { cleanInventory, createProduct } from './inventory-helpers';
import { shown } from './page-on-view';
import { psql } from './psql';
import { post, rowAction } from './service-helpers';
import { A } from './stack';
import { cutTexts } from './text-cut';
import { forgetFaces, seedFaces } from './text-fits-faces';
import { forgetSteps, stepScreens } from './text-fits-steps';
import { PROFESSIONAL, tillScreens } from './text-fits-till';
import { toastSaying } from './toast-helpers';
import { openApps } from './topbar';

/** A screen of one record: its address, what to press there to have the record on view, and what must read whole.
 *  `says`: words of the record there (in what must read whole, or on the screen) once it has loaded. A sheet opens
 *  before its record arrives, and measured then it would pass on «Loading…». */
export interface RecordScreen {
  screen: string;
  address: string;
  open?: (page: Page) => Promise<void>;
  whole?: string;
  says?: string | RegExp;
  /** What of the screen is measured, if not all of it. */
  within?: string;
  /** What to open again at each size: the check of the till is beside the products, and on a phone behind a button. */
  atEach?: (page: Page) => Promise<void>;
}

const APPS_SHEET = '[data-testid=apps-launcher]';

/** The bar's «My apps», opened afresh at each size: a phone opens it from another button. The syllables a long name
 *  breaks at load with the first opening, so its names are given a moment to read whole. */
export const MY_APPS: RecordScreen = {
  screen: 'my apps',
  address: '/',
  within: APPS_SHEET,
  atEach: async (page) => {
    const open = page.locator(`${APPS_SHEET}:not(.overlay-hidden)`);
    if (await open.isVisible()) await open.locator('[data-testid=apps-launcher-close]').click();
    await expect(open).toBeHidden();
    const sheet = await openApps(page);
    await expect(sheet.locator('[data-testid=apps-launcher-app][title^=Automa]'), 'the longest name, among every app’s').toBeVisible();
    await expect.poll(() => cutTexts(page, '', APPS_SHEET), { message: 'names cut in «My apps»' }).toEqual([]);
  },
};

/** The apps these records need on. */
export const RECORD_APPS = ['email_inbox', 'modifier', 'sales_order', 'service', 'staff', 'task'];

const PROJECT = 'Reforma de la terraza cubierta, fase de toldos e iluminación';
const TASK = 'Pedir presupuesto de toldos y sombrillas para la terraza del patio';
const GROUP = 'Salsas y acompañamientos para las raciones de compartir';
const SERVICE = 'Corte, color y peinado para bodas y celebraciones';
const PACKAGE = 'Bono de cinco cortes con lavado, peinado y tratamiento';
/** Who a pending sales order is for: it is delivered from its row. */
const BUYER = 'Restaurante Asador Los Arcos de la Plaza Mayor';
/** One of the mailboxes of the run's fake mail servers. */
const MAILBOX = 'citas@salon.example';
/** Who the inbox's draft and scheduled email go to, and what they say, as long as real ones: in «Drafts» and
 *  «Scheduled» their subject is what tells one from another. */
const ADVISER = 'administracion@asesoria-fiscal-castellana.example';
const DRAFT = {
  subject: 'Presupuesto de la auditoría del segundo semestre',
  text: 'Te adjunto el presupuesto de la auditoría de este año, con el desglose por trimestres y las fechas de cada visita.',
};
const SCHEDULED = {
  subject: 'Presupuesto de la auditoría de las cuentas anuales',
  text: 'Como hablamos por teléfono, te mando la propuesta revisada con las horas de cada parte del trabajo.',
};
const ANSWER = 'Sí, os esperamos el viernes en la terraza.';
const DRAFT_SUBJECT = '[data-testid=email-inbox-draft-subject]';

/** The zone of the seed's tables (text-fits-seed.ts). */
export const ZONE = 'Terraza cubierta del patio interior';
/** Whose reservation of today the seed (text-fits-seed.ts) puts at a table: a phone as Customers writes it. */
export const GUEST = { name: 'Concepción Arrieta Benavente', phone: '+34611100210' };
/** Whose reservation is the next one of a table whose check is open. */
export const LATER = 'Maximiliana Fernández de la Concepción';

/** What the till's check holds. */
const DISH = { name: 'E2E Ración de croquetas caseras de jamón', sku: 'E2E-TEXT-FITS-DISH', price: 1250, tax_category_key: 'restaurant.food' };

/** A folder of Files with one file in it: uploaded again with a program beside it, one is renamed and one refused. */
const FOLDER = 'Albaranes del proveedor de toldos';
const NOTE = { name: 'albaran-de-la-terraza-cubierta.txt', mimeType: 'text/plain', buffer: Buffer.from('12 toldos') };
const PROGRAM = { name: 'programa-del-proveedor.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ') };

const SHEET_TITLE = 'ion-modal ion-title';
const press = (selector: string) => (page: Page) => shown(page).locator(selector).click();
/** Opens the row `id` of `table` by its name: on a phone, the middle of the row is the arrow that opens the row below. */
const openRow = (table: string, id: string) => press(`[data-testid=${table}-row][data-id="${id}"] > th`);

/** Uploads to the open folder the file it has and the program, and keeps the one notice of both on screen: with the focus
 *  on it, its time does not run. */
async function uploadWithARefusal(page: Page): Promise<void> {
  await upload(page, [NOTE]);
  await toastSaying(page, 'Archivos subidos').waitFor();
  await upload(page, [NOTE, PROGRAM]);
  await toastSaying(page, PROGRAM.name).focus();
}

const saveDraft = (context: BrowserContext, mail: object) =>
  post<{ id: string; version: number }>(context, '/email_inbox/drafts/save', { send_key: randomUUID(), version: 0, to: [{ address: ADVISER }], ...mail }, 200);

async function scheduleDraft(context: BrowserContext, mail: object): Promise<void> {
  const { id, version } = await saveDraft(context, mail);
  await post(context, '/email_inbox/drafts/schedule', { id, version, send_at: new Date(Date.now() + 3 * 86_400_000).toISOString() }, 200);
}

/** A draft of the inbox's account and a scheduled email, three days ahead. Disconnecting the account takes both. */
async function writeDrafts(context: BrowserContext, account: string): Promise<void> {
  await saveDraft(context, { account_id: account, ...DRAFT });
  await scheduleDraft(context, { account_id: account, ...SCHEDULED });
}

/** Opens a customer's email whose answer is scheduled: at the end of its thread, its head shares a phone's width with
 *  its time and its three icons. The email arrives only now: the list of the inbox shortens the start of each. */
async function openScheduledAnswer(page: Page): Promise<void> {
  const context = page.context();
  const subject = 'Cena de empresa en la terraza';
  await customerWrites(MAILBOX, { from: `Concepción Arrieta <${ADVISER}>`, subject, messageId: `${randomUUID()}@asesoria.example`, text: '¿Tenéis sitio?' });
  const { data } = await api<{ rows: { id: string }[] }>(context, A, 'GET', `/email_inbox/conversations?search=${encodeURIComponent(subject)}`);
  await scheduleDraft(context, { conversation_id: data.rows[0].id, text: ANSWER });
  await page.goto(`${A}/email_inbox/inbox?conversation=${data.rows[0].id}`);
}

/** Takes away what `seedRecords` puts, also what a run that fell left behind. */
export async function removeRecords(context: BrowserContext): Promise<void> {
  const packages = `select id from service_package where name = '${PACKAGE}'`;
  psql(
    [
      `delete from task_task where title = '${TASK}'`,
      `delete from task_project where name = '${PROJECT}'`,
      `delete from modifier_modifiergroup where name = '${GROUP}'`,
      `delete from service_packageitem where package_id in (${packages})`,
      `delete from service_package where id in (${packages})`,
      `delete from service_service where name = '${SERVICE}'`,
      `delete from sales_order_salesorderline where order_id in (select id from sales_order_salesorder where customer_name = '${BUYER}')`,
      `delete from sales_order_salesorder where customer_name = '${BUYER}'`,
      ...cardDeletes(`select id from customer_customer where name = '${BUYER}'`),
      // Only the till's check: `cleanSales` would take the seed's invoice too, which the walks after this one measure.
      `create temp table text_fits_checks as select distinct order_id as id from sale_orderline where sku = '${DISH.sku}'`,
      'delete from sale_orderline where order_id in (select id from text_fits_checks)',
      'delete from sale_order where id in (select id from text_fits_checks)',
      `delete from staff_member where first_name = '${PROFESSIONAL.first_name}' and last_name = '${PROFESSIONAL.last_name}'`,
    ].join('; '),
  );
  forgetFaces();
  forgetSteps();
  cleanInventory();
  await forgetAccounts(context);
  await api(context, A, 'POST', '/files/delete', { path: FOLDER });
}

/** Puts a task with its project, a group of extras, a voucher, a pending sales order and an email account with a draft and
 *  a scheduled email in the business at `A`, its apps on: the sheet of each, the window that delivers the order, the
 *  inbox, its «Drafts», its «Scheduled» and a scheduled answer in its thread. */
export async function seedRecords(context: BrowserContext): Promise<RecordScreen[]> {
  fakeMailUp();
  await removeRecords(context);
  const project = await post<{ id: string }>(context, '/task/projects', { name: PROJECT, code: 'TERRAZA-27' });
  const task = await post<{ id: string }>(context, '/task/tasks', { title: TASK, project_id: project.id });
  const group = await post<{ id: string }>(context, '/modifier/groups', { name: GROUP });
  const service = await post<{ id: string }>(context, '/service/services', { name: SERVICE, price: 9500, tax_category_key: 'service.generic' });
  const voucher = await post<{ id: string }>(context, '/service/packages', { name: PACKAGE, max_uses: 5, items: [{ service_id: service.id }] });
  const dish = await createProduct(context, DISH);
  const buyer = await post<{ id: string }>(context, '/customer/customers', { name: BUYER });
  const order = await post<{ id: string }>(context, '/sales_order/orders', { customer_id: buyer.id, lines: [{ product_id: dish.id, boxes: 2 }] });
  await writeDrafts(context, await connectAccount(context, MAILBOX));
  await post(context, '/files/folder', { parent: '', name: FOLDER }, 200);
  const sheet = (of: string, address: string, says: string, open: RecordScreen['open']): RecordScreen => ({
    screen: `sheet of ${of}`,
    address,
    open,
    whole: SHEET_TITLE,
    says,
  });
  return [
    sheet('a task', '/task/tasks', TASK, openRow('task-tasks', task.id)),
    sheet('a project', '/task/projects', PROJECT, openRow('task-projects', project.id)),
    sheet('a group of extras', '/modifier/groups', GROUP, openRow('modifier-groups', group.id)),
    sheet('the sales of a voucher', '/service/packages', PACKAGE, (page) => rowAction(page, 'service-packages', voucher.id, 'grants')),
    sheet('the delivery of a sales order', '/sales_order/orders', 'Entregar y facturar', (page) => rowAction(page, 'sales-order-orders', order.id, 'deliver')),
    ...(await tillScreens(context, dish, { zone: ZONE, reserved: GUEST.name, later: LATER })),
    await seedFaces(context),
    ...(await stepScreens(context, BUYER)),
    { screen: 'email inbox', address: '/email_inbox/inbox', whole: '[data-testid=email-inbox-search]' },
    { screen: 'email inbox · drafts', address: '/email_inbox/inbox?folder=drafts', whole: DRAFT_SUBJECT, says: DRAFT.subject },
    { screen: 'email inbox · scheduled', address: '/email_inbox/inbox?folder=scheduled', whole: DRAFT_SUBJECT, says: SCHEDULED.subject },
    {
      screen: 'email inbox · a scheduled answer in its thread',
      address: '/email_inbox/inbox',
      open: openScheduledAnswer,
      whole: '[data-testid=email-inbox-scheduled]',
      says: ANSWER,
      within: '[data-testid=email-inbox-conversation]',
    },
    {
      screen: 'notice of an upload',
      address: `/files?folder=${encodeURIComponent(FOLDER)}`,
      open: uploadWithARefusal,
      whole: '[data-testid=toast][data-tone=error]',
      says: 'podrían dañar a quien los abra',
    },
  ];
}

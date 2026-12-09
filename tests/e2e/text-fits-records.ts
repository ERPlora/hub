// The sheets of a record and the email inbox, for screens-text-fits.spec.ts: screens that open with a press on a row, or
// only with an account connected, filled through each app's own API with names as long as real ones, and how the seed
// takes them away. A sheet's title is the record's name, and often the only place of the sheet that says it.
import { type BrowserContext, type Page } from '@playwright/test';

import { connectAccount, fakeMailUp, forgetAccounts } from './email-inbox-helpers';
import { shown } from './page-on-view';
import { psql } from './psql';
import { post, rowAction } from './service-helpers';

/** A screen of one record: its address, what to press there to have the record on view, and what must read whole.
 *  `says`: words of the record there once it has loaded. A sheet opens before its record arrives, and measured then it
 *  would pass on «Loading…». */
export interface RecordScreen {
  screen: string;
  address: string;
  open?: (page: Page) => Promise<void>;
  whole?: string;
  says?: string;
}

/** The apps these records need on. */
export const RECORD_APPS = ['email_inbox', 'modifier', 'service', 'task'];

const PROJECT = 'Reforma de la terraza cubierta, fase de toldos e iluminación';
const TASK = 'Pedir presupuesto de toldos y sombrillas para la terraza del patio';
const GROUP = 'Salsas y acompañamientos para las raciones de compartir';
const SERVICE = 'Corte, color y peinado para bodas y celebraciones';
const PACKAGE = 'Bono de cinco cortes con lavado, peinado y tratamiento';
/** One of the mailboxes of the run's fake mail servers. */
const MAILBOX = 'citas@salon.example';

const SHEET_TITLE = 'ion-modal ion-title';
const press = (selector: string) => (page: Page) => shown(page).locator(selector).click();
/** Opens the row `id` of `table` by its name: on a phone, the middle of the row is the arrow that opens the row below. */
const openRow = (table: string, id: string) => press(`[data-testid=${table}-row][data-id="${id}"] > th`);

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
    ].join('; '),
  );
  await forgetAccounts(context);
}

/** Puts a task with its project, a group of extras, a voucher and an email account in the business at `A`, its apps on:
 *  the sheet of each, and the inbox. */
export async function seedRecords(context: BrowserContext): Promise<RecordScreen[]> {
  fakeMailUp();
  await removeRecords(context);
  const project = await post<{ id: string }>(context, '/task/projects', { name: PROJECT, code: 'TERRAZA-27' });
  const task = await post<{ id: string }>(context, '/task/tasks', { title: TASK, project_id: project.id });
  const group = await post<{ id: string }>(context, '/modifier/groups', { name: GROUP });
  const service = await post<{ id: string }>(context, '/service/services', { name: SERVICE, price: 9500, tax_category_key: 'service.generic' });
  const voucher = await post<{ id: string }>(context, '/service/packages', { name: PACKAGE, max_uses: 5, items: [{ service_id: service.id }] });
  await connectAccount(context, MAILBOX);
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
    { screen: 'email inbox', address: '/email_inbox/inbox', whole: '[data-testid=email-inbox-search]' },
  ];
}

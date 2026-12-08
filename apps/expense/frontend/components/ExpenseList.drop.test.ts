// ExpenseList (EXPENSE-F01): invoices dragged from the computer are taken anywhere on the page, the whole page says so
// while they are over it, and they upload as the upload button does.
import { afterEach, describe, expect, it } from 'vitest';

import { expenseDetail } from '../__tests__/fixtures';
import { ACCOUNTANT, flush, mountExpense } from '../__tests__/mount-expense';
import ExpenseList from './ExpenseList.vue';

const UPLOAD = '/api/expense/expenses/upload';

/** The list in the content of its page, as `AppPage` lays it, with the app's menu beside the page. */
async function onPage(session?: typeof ACCOUNTANT) {
  const menu = document.createElement('ion-menu');
  const page = document.createElement('div');
  page.className = 'ion-page';
  const content = document.createElement('ion-content');
  const anchor = document.createElement('div');
  content.append(anchor);
  page.append(content);
  document.body.append(menu, page);
  const mounted = await mountExpense(ExpenseList, {
    path: '/expense/expenses?status=confirmed',
    session,
    attachTo: anchor,
    answers: { [UPLOAD]: [200, { expense: expenseDetail({ status: 'reading', issue_date: null }), existing: false }] },
  });
  await mounted.live();
  return { ...mounted, menu, page };
}

function drag(target: Element, type: 'dragenter' | 'dragover' | 'drop', files: File[]): Event {
  const event = new Event(type, { bubbles: true, cancelable: true, composed: true });
  Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], files, dropEffect: 'none' } });
  target.dispatchEvent(event);
  return event;
}

const zone = (page: Element) => page.querySelector(':scope > [data-testid="expense-drop-zone"]');

afterEach(() => {
  document.body.innerHTML = '';
});

describe('ExpenseList, files dropped on it', () => {
  it('says over the whole page that it takes them, and uploads every file dropped anywhere on it', async () => {
    const s = await onPage();
    const files = [new File(['%PDF-1.4'], 'bill.pdf', { type: 'application/pdf' }), new File(['%PDF-1.4'], 'ticket.pdf', { type: 'application/pdf' })];
    const content = s.page.querySelector('ion-content') as Element;
    drag(content, 'dragenter', files);
    drag(content, 'dragover', files);
    await flush();
    expect(zone(s.page)?.textContent).toContain('Drop your invoices and receipts here');
    expect(zone(s.page)?.textContent).toContain('PDF or images, up to 25 MB each');
    expect(drag(content, 'drop', files).defaultPrevented).toBe(true);
    await flush();
    await flush();
    expect(zone(s.page)).toBeNull();
    expect(s.router.currentRoute.value.query).toEqual({ period: 'all' });
    const uploads = s.sent().filter((call) => call.path === UPLOAD).map((call) => (call.body as { name: string }).name);
    expect(uploads).toEqual(['bill.pdf', 'ticket.pdf']);
  });

  it('takes nothing dropped on the app’s menu, yet keeps the browser from opening it', async () => {
    const s = await onPage();
    const files = [new File(['%PDF-1.4'], 'bill.pdf', { type: 'application/pdf' })];
    drag(s.menu, 'dragenter', files);
    await flush();
    expect(zone(s.page)).toBeNull();
    expect(drag(s.menu, 'drop', files).defaultPrevented).toBe(true);
    await flush();
    expect(s.sent().filter((call) => call.path === UPLOAD)).toEqual([]);
  });

  it('leaves the drag alone for a person who may not upload', async () => {
    const s = await onPage(ACCOUNTANT);
    const files = [new File(['%PDF-1.4'], 'bill.pdf', { type: 'application/pdf' })];
    drag(s.page, 'dragenter', files);
    await flush();
    expect(zone(s.page)).toBeNull();
    expect(drag(s.page, 'drop', files).defaultPrevented).toBe(false);
  });
});

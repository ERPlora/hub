import { DataTable, FilePicker } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { BANK_OWNER, flush, ionValue, mountExpense, OWNER } from '../__tests__/mount-expense';
import BankPage from './BankPage.vue';

const STATEMENT = {
  id: 's1', file_name: 'october.xlsx', status: 'read', reading_failure: '', charges_read: 2, period_from: '2026-10-01', period_to: '2026-10-31',
  created_at: '2026-11-02T09:00:00Z',
};
const page = <T>(rows: T[]) => ({ rows, total: rows.length, limit: 50, offset: 0 });

async function setup(session = BANK_OWNER, path = '/expense/bank') {
  const mounted = await mountExpense(BankPage, { session, path });
  await mounted.live();
  return mounted;
}

describe('BankPage', () => {
  it('opens on the charges without invoice, with an icon button to upload a statement', async () => {
    const s = await setup();
    expect(s.params('expense.charge.list')).toEqual([{ status: 'missing', sort: 'date', dir: 'desc', limit: 50, offset: 0 }]);
    const upload = s.wrapper.get('[data-testid="bank-upload"]');
    expect(upload.attributes('aria-label')).toBe('Upload a statement');
    expect(upload.attributes('title')).toBe('Upload a statement');
    expect(upload.text()).toBe('');
  });

  it('switches to the statements and opens the charges of one', async () => {
    const s = await setup();
    await ionValue(s.inDoc('bank-view'), 'statements');
    await s.reopen();
    await s.result('expense.statement.list', page([STATEMENT]), { sort: 'created_at' });
    const statements = s.wrapper.findAllComponents(DataTable as unknown as Component).at(-1);
    statements?.vm.$emit('rowClick', STATEMENT);
    await flush();
    expect(s.params('expense.charge.list')).toContainEqual({ statement_id: 's1', sort: 'date', dir: 'desc', limit: 50, offset: 0 });
    expect(s.router.currentRoute.value.query).toEqual({ statement_id: 's1', status: '' });
  });

  it('leaves the search, filters and page of the charges behind when switching to the statements', async () => {
    const s = await setup(BANK_OWNER, '/expense/bank?q=cafe&status=all&page=2');
    await ionValue(s.inDoc('bank-view'), 'statements');
    expect(s.router.currentRoute.value.query).toEqual({ view: 'statements' });
  });

  it('leaves the search of the statements behind when switching back to the charges', async () => {
    const s = await setup(BANK_OWNER, '/expense/bank?view=statements&statements.q=october');
    await ionValue(s.inDoc('bank-view'), 'charges');
    expect(s.router.currentRoute.value.query).toEqual({});
  });

  it('labels each view with its own test id', async () => {
    const s = await setup();
    // Stencil's slot patch hides the `textContent` of an ion-label under happy-dom: its markup is the label.
    const label = (testid: string) => s.inDoc(testid)?.querySelector('ion-label')?.innerHTML;
    expect(label('bank-view-charges')).toBe('Charges');
    expect(label('bank-view-statements')).toBe('Statements');
  });

  it('takes the statement through a file picker named by the upload button, as a spreadsheet, a PDF or a photo', async () => {
    const s = await setup();
    const picker = s.wrapper.findAllComponents(FilePicker).find((one) => one.props('testid') === 'bank-statement-input');
    expect([picker?.props('title'), picker?.props('accept'), picker?.props('multiple')]).toEqual([
      'Upload a statement',
      '.csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/pdf,image/*',
      false,
    ]);
  });

  it('opens the statement picker from the upload button', async () => {
    const s = await setup();
    let opened = false;
    s.wrapper.get('[data-testid="bank-statement-input"]').element.addEventListener('click', () => { opened = true; });
    await s.wrapper.get('[data-testid="bank-upload"]').trigger('click');
    expect(opened).toBe(true);
  });

  it('reads a statement picked and asks to check its columns', async () => {
    const s = await setup();
    const input = s.wrapper.get('[data-testid="bank-statement-input"]').element as HTMLInputElement;
    const csv = 'Fecha;Concepto;Importe\n01/10/2026;CAFE;-1,50\n';
    Object.defineProperty(input, 'files', { value: [new File([csv], 'october.csv', { type: 'text/csv' })] });
    input.dispatchEvent(new Event('change'));
    await flush();
    await flush();
    expect(s.inDoc('bank-import-summary')?.textContent).toContain('1 charge');
  });

  it('sends a PDF to be read and shows the statements', async () => {
    const s = await setup();
    s.answer(200, { statement: { ...STATEMENT, file_name: 'october.pdf', status: 'reading' }, existing: false });
    const input = s.wrapper.get('[data-testid="bank-statement-input"]').element as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [new File(['%PDF-1.4'], 'october.pdf', { type: 'application/pdf' })] });
    input.dispatchEvent(new Event('change'));
    await flush();
    await flush();
    expect(s.sent().map((call) => call.path)).toContain('/api/expense/bank/statements/upload');
    expect(s.wrapper.find('[data-testid="expense-bank-statements"]').exists()).toBe(true);
    expect(s.router.currentRoute.value.query).toEqual({ view: 'statements' });
  });

  it('offers no upload to whoever only sees the bank', async () => {
    const s = await setup({ ...OWNER, permissions: ['expense.view_bank'] });
    expect(s.wrapper.find('[data-testid="bank-upload"]').exists()).toBe(false);
  });

  describe.each(['charges', 'statements'])('a statement dropped with the list of %s open', (view) => {
    const tableOf = (s: Awaited<ReturnType<typeof setup>>) => s.wrapper.findComponent(DataTable as unknown as Component);
    const prop = (s: Awaited<ReturnType<typeof setup>>, name: string): unknown => (tableOf(s).props() as Record<string, unknown>)[name];
    const path = `/expense/bank?view=${view}`;

    it('is taken by the page, which says what it takes', async () => {
      const s = await setup(BANK_OWNER, path);
      expect(s.wrapper.find(`[data-testid="expense-bank-${view}"]`).exists()).toBe(true);
      expect(prop(s, 'fileDrop')).toBe(true);
      expect(prop(s, 'labels')).toMatchObject({
        fileDrop: 'Drop your bank statement here to import it',
        fileDropHint: 'Excel (.xlsx), CSV, PDF or a photo',
      });
    });

    it('is imported when it is a spreadsheet', async () => {
      const s = await setup(BANK_OWNER, path);
      const csv = 'Fecha;Concepto;Importe\n01/10/2026;CAFE;-1,50\n';
      tableOf(s).vm.$emit('filesDrop', [new File([csv], 'october.csv', { type: 'text/csv' })]);
      await flush();
      await flush();
      expect(s.inDoc('bank-import-summary')?.textContent).toContain('1 charge');
    });

    it('is sent to be read when it is a PDF', async () => {
      const s = await setup(BANK_OWNER, path);
      s.answer(200, { statement: { ...STATEMENT, file_name: 'october.pdf', status: 'reading' }, existing: false });
      tableOf(s).vm.$emit('filesDrop', [new File(['%PDF-1.4'], 'october.pdf', { type: 'application/pdf' })]);
      await flush();
      await flush();
      expect(s.sent().map((call) => call.path)).toEqual(['/api/expense/bank/statements/upload']);
      expect(s.wrapper.find('[data-testid="expense-bank-statements"]').exists()).toBe(true);
    });

    it('is not taken from whoever only sees the bank', async () => {
      const s = await setup({ ...OWNER, permissions: ['expense.view_bank'] }, path);
      expect(prop(s, 'fileDrop')).toBe(false);
    });
  });
});

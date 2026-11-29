// Customers → Customers: what each role may do from the list, deleting a customer (CUSTOMER-F07) and importing a CSV
// file (CUSTOMER-F08).
import { EmptyState } from '@erplora/ui/components';
import { toastSuccess } from '@erplora/ui/shell';
import { afterEach, describe, expect, it } from 'vitest';

import { EMPTY, PAGE, setup } from '../__tests__/customer-list';
import { EMPLOYEE, flush, json, MANAGER, sent, VIEWER } from '../__tests__/mount-customer';
import CustomerCreateModal from '../components/CustomerCreateModal.vue';
import ImportReport from '../components/ImportReport.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('CustomerListPage: actions by permission', () => {
  it('the owner gets «Add», «Import CSV», «Export CSV» and «Delete» on each row', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect([s.testid('customer-list-add').text(), s.testid('customer-list-add').attributes('title'), s.testid('customer-list-add').element.shadowRoot?.querySelector('button')?.getAttribute('aria-label')]).toEqual(['', 'Add', 'Add']);
    expect(s.testid('customer-import').exists()).toBe(true);
    expect(s.testid('customer-export').exists()).toBe(true);
    expect([s.prop<{ id: string }[]>('actions').map((a) => a.id), ['c1', 'c2'].map((id) => s.wrapper.find(`[data-testid="customer-list-row-${id}-open"]`).element.shadowRoot?.querySelector('button')?.getAttribute('aria-label'))]).toEqual([['open', 'delete'], ['View: Ana García', 'View: Luis']]);
  });

  it('the employee views, adds and imports, but neither exports nor deletes (role_permissions)', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show(PAGE);
    expect(s.testid('customer-list-add').exists()).toBe(true);
    expect(s.testid('customer-import').exists()).toBe(true);
    expect(s.testid('customer-export').exists()).toBe(false);
    expect(s.prop<{ id: string }[]>('actions').map((a) => a.id)).toEqual(['open']);
  });

  it('the manager exports but does not delete', async () => {
    const s = await setup({ session: MANAGER });
    await s.show(PAGE);
    expect(s.testid('customer-export').exists()).toBe(true);
    expect(s.prop<{ id: string }[]>('actions').map((a) => a.id)).toEqual(['open']);
  });

  it('who only views gets no «Add» nor «Import CSV», and no invitation to add', async () => {
    const s = await setup({ session: VIEWER });
    await s.show(EMPTY);
    expect(s.testid('customer-list-add').exists()).toBe(false);
    expect(s.testid('customer-import').exists()).toBe(false);
    expect(s.wrapper.findComponent(EmptyState).props('message')).toBeUndefined();
  });

  it('«Add» opens «New customer»', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.wrapper.findComponent(CustomerCreateModal).props('open')).toBe(false);
    await s.testid('customer-list-add').trigger('click');
    expect(s.wrapper.findComponent(CustomerCreateModal).props('open')).toBe(true);
  });

  it('«Delete» on a row asks first, then deletes and says so (F07)', async () => {
    const s = await setup();
    await s.show(PAGE);
    s.net.onApi(() => json({ id: 'c1' }));
    s.table().vm.$emit('action', { actionId: 'delete', row: PAGE.rows[0] });
    await flush();
    const dialog = document.querySelector('[data-testid="customer-delete-confirm"]');
    expect(dialog?.textContent).toContain(
      'Delete Ana García? They no longer show in the list, at the till or in the search by phone. Their sales are kept.',
    );
    expect(s.net.api).toHaveLength(0);
    document.querySelector<HTMLElement>('[data-testid="customer-delete-confirm-submit"]')!.click();
    await flush();
    expect(sent(s.net.api[0])).toMatchObject({ path: '/api/customer/customers/delete', body: { id: 'c1' } });
    expect(toastSuccess).toHaveBeenCalledWith('Customer Ana García deleted');
  });

  it('«View» on a row opens the card', async () => {
    const s = await setup();
    await s.show(PAGE);
    s.table().vm.$emit('action', { actionId: 'open', row: PAGE.rows[0] });
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/customer/customers/c1');
  });
});

describe('CustomerListPage: import (F08)', () => {
  it('a picked file is imported, says «Importing…» meanwhile and leaves its report above the table', async () => {
    const s = await setup();
    await s.show(PAGE);
    let release!: (r: Response) => void;
    s.net.onApi(() => new Promise<Response>((r) => (release = r)));
    s.wrapper.findComponent({ name: 'CustomerImportButton' }).vm.$emit('pick', new File(['name\nAna\n'], 'c.csv'));
    await flush();
    expect(s.testid('customer-list-importing').text()).toBe('Importing…');
    release(json({ created: 1, skipped: 0, rows: [{ index: 0, id: 'n1', errors: {}, warnings: {} }] }));
    await flush();
    expect(s.testid('customer-list-importing').exists()).toBe(false);
    const report = s.wrapper.findComponent(ImportReport);
    expect(report.props('report')).toMatchObject({ total: 1, created: 1 });
    report.vm.$emit('close');
    await flush();
    expect(s.wrapper.findComponent(ImportReport).exists()).toBe(false);
  });

  it('a file without customers is told so', async () => {
    const s = await setup();
    await s.show(PAGE);
    s.wrapper.findComponent({ name: 'CustomerImportButton' }).vm.$emit('pick', new File(['foo\n1\n'], 'c.csv'));
    await flush();
    await flush();
    expect(s.testid('customer-list-import-problem').text()).toContain('The file has no customers');
  });
});

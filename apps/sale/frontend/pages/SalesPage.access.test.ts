// Sales & POS → Sales, what is said before «Void» and «Refund» begin (SALE-F30, SALE-F31, BASE-F84): whoever does them
// reads nothing, whoever needs a manager's approval reads so inside the window, for as long as it is open, and whoever
// their role says no to is told and no window opens. The actions look the same to everybody.
import { toastError, toastInfo } from '@erplora/ui/shell';
import { offeredRowActions, pressRowAction } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';
import { ref } from 'vue';

import { EMPLOYEE, flush, MANAGER, mountSale, type MountOptions, type SaleSession } from '../__tests__/mount-sale';
import { REFUND_OPTIONS } from '../__tests__/refund-options';
import { saleRow } from '../__tests__/sale-row';
import RefundModal from '../components/sales/RefundModal.vue';
import VoidSaleModal from '../components/sales/VoidSaleModal.vue';
import SalesPage from './SalesPage.vue';

const SALE = saleRow('s1');

const WITHOUT_VOIDS: SaleSession = { ...EMPLOYEE, approvable: ['sale.refund_sale'] };
const WITHOUT_REFUNDS: SaleSession = { ...EMPLOYEE, approvable: ['sale.void_sale'] };

async function setup(options: MountOptions) {
  const m = await mountSale(SalesPage, { path: '/sale/sales', ...options });
  await m.live();
  await m.result('sale.sale.list', { rows: [SALE], total: 1, limit: 50, offset: 0 }, { offset: 0 });
  const press = async (action: string) => {
    await pressRowAction(m.wrapper, 's1', action);
    await flush();
  };
  const opened = () => [VoidSaleModal, RefundModal].map((modal) => m.wrapper.findComponent(modal).props('open'));
  /** What the window of `action` says about a manager's approval, with what can go back already read; `null`: nothing. */
  const approval = async (action: string) => {
    if (action === 'refund') await m.result('sale.refund.options', REFUND_OPTIONS);
    return m.inDoc(`${action}-approval`)?.textContent?.trim() ?? null;
  };
  return { ...m, press, opened, approval };
}

describe('SalesPage: before a void or a refund begins', () => {
  it('whoever does them reads nothing', async () => {
    const s = await setup({ session: MANAGER });
    await s.press('void');
    expect(await s.approval('void')).toBeNull();
    await s.press('refund');
    expect(await s.approval('refund')).toBeNull();
    expect(s.opened()).toEqual([true, true]);
    expect(toastInfo).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
  });

  it.each([
    ['void', [true, false], 'A manager will have to approve this void.'],
    ['refund', [false, true], 'A manager will have to approve this refund.'],
  ])('«%s» with approval opens its window, which says a manager will have to approve it', async (action, opened, said) => {
    const s = await setup({ session: EMPLOYEE });
    await s.press(action);
    expect(s.opened()).toEqual(opened);
    expect(await s.approval(action)).toBe(said);
    // Never a toast: it would be gone while the window is still open.
    expect(toastInfo).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
  });

  it.each([
    ['void', WITHOUT_VOIDS, 'Your role does not let you void a sale. Ask a manager to do it.'],
    ['refund', WITHOUT_REFUNDS, 'Your role does not let you refund a sale. Ask a manager to do it.'],
  ])('«%s» the role says no to opens nothing, sends nothing and says why', async (action, session, said) => {
    const s = await setup({ session });
    await s.press(action);
    expect(s.opened()).toEqual([false, false]);
    expect(toastError).toHaveBeenCalledExactlyOnceWith(said);
    expect(toastInfo).not.toHaveBeenCalled();
    expect(s.sent().filter((call) => call.method === 'POST')).toEqual([]);
  });

  it.each([
    ['refund', WITHOUT_VOIDS, [false, true], 'A manager will have to approve this refund.'],
    ['void', WITHOUT_REFUNDS, [true, false], 'A manager will have to approve this void.'],
  ])('a no to the other leaves «%s» as the role says', async (action, session, opened, said) => {
    const s = await setup({ session });
    await s.press(action);
    expect(s.opened()).toEqual(opened);
    expect(await s.approval(action)).toBe(said);
  });

  it.each([
    ['void', WITHOUT_VOIDS, 'Tu rol no permite anular una venta. Pídeselo a un encargado.'],
    ['refund', WITHOUT_REFUNDS, 'Tu rol no permite devolver una venta. Pídeselo a un encargado.'],
  ])('«%s» is refused in the person’s language', async (action, session, said) => {
    const s = await setup({ session, locale: 'es' });
    await s.press(action);
    expect(toastError).toHaveBeenCalledExactlyOnceWith(said);
  });

  it.each([
    ['void', 'Un encargado tendrá que aprobar esta anulación.'],
    ['refund', 'Un encargado tendrá que aprobar esta devolución.'],
  ])('«%s» with approval is said in the person’s language', async (action, said) => {
    const s = await setup({ session: EMPLOYEE, locale: 'es' });
    await s.press(action);
    expect(await s.approval(action)).toBe(said);
  });

  it('the actions are the same for everybody', async () => {
    for (const session of [MANAGER, EMPLOYEE, WITHOUT_VOIDS, WITHOUT_REFUNDS]) {
      const s = await setup({ session });
      expect(offeredRowActions(s.wrapper, 's1')).toEqual(['document', 'reprint', 'void', 'refund']);
      s.wrapper.unmount();
    }
  });

  it('follows the role as it changes with the screen open', async () => {
    const session = ref<SaleSession>(EMPLOYEE);
    const s = await setup({ session });
    session.value = WITHOUT_VOIDS;
    await flush();
    await s.press('void');
    expect(s.opened()).toEqual([false, false]);
    session.value = { ...EMPLOYEE, permissions: [...EMPLOYEE.permissions, 'sale.void_sale'] };
    await flush();
    await s.press('void');
    expect(s.opened()).toEqual([true, false]);
    expect(await s.approval('void')).toBeNull();
    session.value = EMPLOYEE;
    await flush();
    expect(await s.approval('void')).toBe('A manager will have to approve this void.');
  });

  it.each([
    ['void', WITHOUT_VOIDS, 'A manager will have to approve this void.'],
    ['refund', WITHOUT_REFUNDS, 'A manager will have to approve this refund.'],
  ])('the open window of «%s» stops saying so once the role says no, and says so again with approval', async (action, without, said) => {
    const session = ref<SaleSession>(EMPLOYEE);
    const s = await setup({ session });
    await s.press(action);
    expect(await s.approval(action)).toBe(said);
    session.value = without;
    await flush();
    expect(await s.approval(action)).toBeNull();
    session.value = EMPLOYEE;
    await flush();
    expect(await s.approval(action)).toBe(said);
  });
});

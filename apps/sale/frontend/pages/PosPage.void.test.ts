// Sell, ⊗ «Void this item» on a line already sent to the kitchen (SALE-F20, BASE-F84), told before it begins as Sales
// tells «Void»: whoever voids reads nothing about a manager, whoever needs a manager's approval reads so in the sheet for
// as long as it is open, and whoever their role says no to is told at once, with no sheet and nothing sent.
import { type SessionMe, toastError } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Ref, ref } from 'vue';

import { EMPLOYEE, MANAGER, type SaleSession, settle } from '../__tests__/mount-sale';
import { posWithCheck } from '../__tests__/pos-with-check';
import PosCart from '../components/pos/PosCart.vue';
import VoidLineSheet from '../components/pos/VoidLineSheet.vue';
import { line, memoryStorage, order } from '../components/pos/__tests__/fixtures';

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));

const SENT = line({ id: 'l1', name: 'Soup', round_no: 1, fired_at: '2026-10-20T12:00:00Z' });
const CHECK = order({ id: 'o1', lines: [SENT] });
const WITHOUT_VOIDS: SaleSession = { ...EMPLOYEE, approvable: EMPLOYEE.approvable.filter((p) => p !== 'sale.void_sale') };

async function pressVoid(session: SessionMe | Ref<SessionMe>, locale: 'en' | 'es' = 'en') {
  const m = await posWithCheck(CHECK, { session, locale });
  m.wrapper.findComponent(PosCart).vm.$emit('voidLine', SENT);
  await settle();
  const opened = () => m.wrapper.findComponent(VoidLineSheet).props('open');
  const approval = () => m.inDoc('pos-void-approval')?.textContent?.trim() ?? null;
  const voids = () => m.sent().filter((call) => call.path === '/api/sale/orders/void_line');
  return { ...m, opened, approval, voids };
}

describe('PosPage: before voiding an item already sent to the kitchen', () => {
  it('whoever voids opens the sheet and reads nothing about a manager', async () => {
    const s = await pressVoid(MANAGER);
    expect(s.opened()).toBe(true);
    expect(s.approval()).toBeNull();
    expect(toastError).not.toHaveBeenCalled();
  });

  it('whoever voids with approval reads so in the sheet, in their language', async () => {
    const s = await pressVoid(EMPLOYEE);
    expect(s.opened()).toBe(true);
    expect(s.approval()).toBe('A manager will have to approve this void.');
    expect(toastError).not.toHaveBeenCalled();
    const es = await pressVoid(EMPLOYEE, 'es');
    expect(es.approval()).toBe('Un encargado tendrá que aprobar esta anulación.');
  });

  it('whoever their role says no to is told at once: no sheet, nothing sent', async () => {
    const s = await pressVoid(WITHOUT_VOIDS);
    expect(s.opened()).toBe(false);
    expect(toastError).toHaveBeenCalledExactlyOnceWith('Your role does not let you void an item already sent. Ask a manager to do it.');
    expect(s.voids()).toEqual([]);
  });

  it('the refusal is said in the person’s language', async () => {
    await pressVoid(WITHOUT_VOIDS, 'es');
    expect(toastError).toHaveBeenCalledExactlyOnceWith('Tu rol no permite anular un artículo ya enviado. Pídeselo a un encargado.');
  });

  it('a role that turns to no with the sheet open takes the approval notice away', async () => {
    const session = ref<SessionMe>(EMPLOYEE);
    const s = await pressVoid(session);
    expect(s.approval()).toBe('A manager will have to approve this void.');
    session.value = WITHOUT_VOIDS;
    await settle();
    expect(s.opened()).toBe(true);
    expect(s.approval()).toBeNull();
  });
});

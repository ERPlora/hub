// Voiding an item already sent to the kitchen from the till (SALE-F20, BASE-F84): the sheet opens only for whoever their
// role lets void it, by themselves or with a manager's approval; whoever it says no to is told at once. Confirming runs
// the void through the page's sheet and closes it when it went.
import { toastError } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { EMPLOYEE, MANAGER, mountComposable, type SaleSession, settle } from '../../__tests__/mount-sale';
import { line } from '../../components/pos/__tests__/fixtures';
import type { WriteResult } from './useTill';
import { useVoidLine } from './useVoidLine';

const SENT = line({ id: 'l1', round_no: 1, fired_at: '2026-10-20T12:00:00Z' });
const WITHOUT_VOIDS: SaleSession = { ...EMPLOYEE, approvable: EMPLOYEE.approvable.filter((p) => p !== 'sale.void_sale') };

async function setup(session: SaleSession | typeof MANAGER) {
  const openSheet = vi.fn((open: () => void) => open());
  const fromSheet = vi.fn(async (write: () => Promise<WriteResult>, close: () => void) => {
    const done = await write();
    if (done.ok) close();
    return done.ok;
  });
  const voidLine = vi.fn(async (): Promise<WriteResult> => ({ ok: true }));
  let voids!: ReturnType<typeof useVoidLine>;
  await mountComposable(() => (voids = useVoidLine({ openSheet, fromSheet, voidLine })), { session });
  await settle();
  return { voids, openSheet, voidLine };
}

describe('useVoidLine', () => {
  it.each([
    ['whoever voids', MANAGER],
    ['whoever voids with approval', EMPLOYEE],
  ])('%s opens the sheet for the line, and confirming voids it and closes the sheet', async (_, session) => {
    const s = await setup(session);
    s.voids.begin(SENT);
    expect(s.voids.voiding.value).toEqual(SENT);
    expect(s.openSheet).toHaveBeenCalledOnce();
    await s.voids.confirm('Sold out');
    expect(s.voidLine).toHaveBeenCalledExactlyOnceWith(SENT, 'Sold out');
    expect(s.voids.voiding.value).toBeNull();
    expect(toastError).not.toHaveBeenCalled();
  });

  it('whoever their role says no to is told, and no sheet opens', async () => {
    const s = await setup(WITHOUT_VOIDS);
    s.voids.begin(SENT);
    expect(s.voids.voiding.value).toBeNull();
    expect(s.openSheet).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledExactlyOnceWith('Your role does not let you void an item already sent. Ask a manager to do it.');
  });

  it('confirming with no sheet open voids nothing', async () => {
    const s = await setup(MANAGER);
    await s.voids.confirm('Sold out');
    expect(s.voidLine).not.toHaveBeenCalled();
  });
});

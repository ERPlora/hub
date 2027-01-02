import { FilePicker } from '@erplora/ui/components';
import { pressRowAction } from '@erplora/ui/testing/data-table';
import { expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock('@erplora/ui/shell', async (original) => ({
  ...await original<typeof import('@erplora/ui/shell')>(),
  toastError: mocks.error,
}));

import { fileOfSize } from '../__tests__/fixtures';
import { BANK_OWNER, flush, mountExpense } from '../__tests__/mount-expense';
import type { ChargeOut } from '../../../../frontend/generated/operation-types/expense';
import BankChargeList from './BankChargeList.vue';

const CHARGE: ChargeOut = {
  id: 'c1', date: '2026-10-03', description: 'RECIBO IBERDROLA', details: '', amount: 12100, status: 'missing', expense: null,
  difference: null, statement_id: 's1', statement_name: 'october.xlsx',
};

it('refuses the invoice of a charge over 25 MB without sending it', async () => {
  const s = await mountExpense(BankChargeList, { session: BANK_OWNER, path: '/expense/bank' });
  await s.live();
  await s.result('expense.charge.list', { rows: [CHARGE], total: 1, limit: 50, offset: 0 });
  await pressRowAction(s.wrapper, 'c1', 'upload_invoice');
  s.wrapper.findComponent(FilePicker).vm.$emit('files', [fileOfSize('heavy.pdf', 26 * 1024 * 1024)]);
  await flush();
  expect(s.sent()).toEqual([]);
  expect(mocks.error).toHaveBeenCalledWith('That file weighs more than 25 MB');
});

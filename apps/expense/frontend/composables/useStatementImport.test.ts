import { defineComponent } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock('@erplora/ui/shell', async (original) => ({
  ...await original<typeof import('@erplora/ui/shell')>(),
  toastSuccess: mocks.success,
  toastWarning: mocks.warning,
  toastError: mocks.error,
}));

import { flush, mountExpense } from '../__tests__/mount-expense';
import { useStatementImport } from './useStatementImport';

const CSV = [
  'Movimientos de la cuenta;;',
  'Fecha;Concepto;Importe',
  '01/10/2026;RECIBO IBERDROLA;-121,00',
  '02/10/2026;TRANSFERENCIA RECIBIDA;500,00',
  '20/10/2026;COMISION;-9,00',
].join('\n');

let state: ReturnType<typeof useStatementImport>;

async function setup() {
  const Host = defineComponent({
    setup() {
      state = useStatementImport();
      return {};
    },
    template: '<div />',
  });
  return mountExpense(Host);
}

const file = (text: string, name = 'october.csv') => new File([text], name, { type: 'text/csv' });

describe('useStatementImport', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reads the statement, guesses its columns and sums up its charges', async () => {
    await setup();
    await state.open(file(CSV));
    expect(state.opened.value).toBe(true);
    expect(state.headers.value).toEqual(['Fecha', 'Concepto', 'Importe']);
    expect(state.mapping.value).toEqual({ date: 0, description: 1, amount: 2 });
    expect(state.summary.value).toEqual({ count: 2, from: '2026-10-01', to: '2026-10-20' });
  });

  it('adds the columns the person chooses as details of each charge', async () => {
    const mounted = await setup();
    mounted.answer(200, { statement: { id: 's1' }, added: 2, already: 0 });
    await state.open(file(CSV.replace('Fecha;Concepto;Importe', 'Fecha;Concepto;Importe')));
    state.chooseDetails([1]);
    expect(state.mapping.value.details).toEqual([1]);
    await state.submit();
    const [call] = mounted.sent();
    expect((call.body as { rows: { details: string }[] }).rows.map((row) => row.details)).toEqual(['RECIBO IBERDROLA', 'COMISION']);
  });

  it('follows a column the person changes', async () => {
    await setup();
    await state.open(file(CSV));
    state.choose('amount', undefined);
    expect(state.summary.value.count).toBe(0);
  });

  it('imports the charges and says how many were added and how many were there', async () => {
    const mounted = await setup();
    mounted.answer(200, { statement: { id: 's1' }, added: 1, already: 1 });
    await state.open(file(CSV));
    await state.submit();
    await flush();
    const [call] = mounted.sent();
    expect(call.path).toBe('/api/expense/bank/statements/import');
    expect(call.body).toEqual({
      name: 'october.csv',
      rows: [
        { date: '2026-10-01', description: 'RECIBO IBERDROLA', details: '', amount: 12100 },
        { date: '2026-10-20', description: 'COMISION', details: '', amount: 900 },
      ],
    });
    expect(mocks.success).toHaveBeenCalledWith('1 charge added; 1 was there already.');
    expect(state.opened.value).toBe(false);
  });

  it('says so when every charge was there already', async () => {
    const mounted = await setup();
    mounted.answer(200, { statement: null, added: 0, already: 2 });
    await state.open(file(CSV));
    await state.submit();
    expect(mocks.warning).toHaveBeenCalledWith('Every charge of this statement was there already.');
  });

  it('keeps the dialog open with the reason when the import is refused', async () => {
    const mounted = await setup();
    mounted.answer(403, { error: { code: 'permission_denied', message: 'No permission' } });
    await state.open(file(CSV));
    await state.submit();
    expect(state.opened.value).toBe(true);
    expect(state.error.value?.message).toBe('No permission');
  });

  it('asks for a modern Excel or a CSV for an old .xls', async () => {
    await setup();
    await state.open(new File(['ÐÏ'], 'october.xls'));
    expect(state.opened.value).toBe(false);
    expect(mocks.error).toHaveBeenCalledWith(
      'This Excel is in the old format (.xls): open it and save it as .xlsx or download the statement in CSV.',
    );
  });

  it('says a damaged Excel could not be read', async () => {
    await setup();
    await state.open(new File(['not a zip'], 'october.xlsx'));
    expect(state.opened.value).toBe(false);
    expect(mocks.error).toHaveBeenCalledWith('The statement could not be read.');
  });
});

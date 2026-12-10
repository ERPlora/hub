import { defineComponent, h } from 'vue';
import { describe, expect, it } from 'vitest';

import { flush, ionValue, mountExpense } from '../__tests__/mount-expense';
import { useStatementImport } from '../composables/useStatementImport';
import StatementImportModal from './StatementImportModal.vue';

const CSV = 'Fecha;Concepto;Importe;Columna 4\n01/10/2026;RECIBO IBERDROLA;-121,00;121,00\n20/10/2026;COMISION;-9,00;9,00\n';

let importer: ReturnType<typeof useStatementImport>;

async function setup() {
  const Host = defineComponent({
    setup() {
      importer = useStatementImport();
      return () => h(StatementImportModal, { importer });
    },
  });
  const mounted = await mountExpense(Host);
  await importer.open(new File([CSV], 'october.csv', { type: 'text/csv' }));
  await flush();
  return mounted;
}

describe('StatementImportModal', () => {
  it('shows the columns recognised and how many charges come out, of which days', async () => {
    const s = await setup();
    const choice = (field: string) => s.inDoc(`bank-import-${field}`) as HTMLIonSelectElement;
    expect(choice('date').value).toBe(0);
    expect(choice('description').value).toBe(1);
    expect(choice('amount').value).toBe(2);
    expect(s.inDoc('bank-import-summary')?.textContent).toContain('2 charges, from 10/1/2026 to 10/20/2026');
  });

  it('follows a column the person changes, and says when no charge comes out', async () => {
    const s = await setup();
    await ionValue(s.inDoc('bank-import-date'), -1);
    expect(s.inDoc('bank-import-summary')?.textContent).toContain('No charges with these columns');
    const submit = s.inDoc('bank-import-submit') as HTMLElement & { disabled?: boolean };
    expect(submit.disabled === true || submit.hasAttribute('disabled')).toBe(true);
  });

  it('imports with the columns chosen', async () => {
    const s = await setup();
    s.answer(200, { statement: { id: 's1' }, added: 2, already: 0 });
    await ionValue(s.inDoc('bank-import-amount'), -1);
    await ionValue(s.inDoc('bank-import-debit'), 3);
    (s.inDoc('bank-import-submit') as HTMLElement).click();
    await flush();
    const [call] = s.sent();
    expect((call.body as { rows: { amount: number }[] }).rows.map((row) => row.amount)).toEqual([12100, 900]);
    expect(importer.opened.value).toBe(false);
  });

  it('offers the other columns as details of each charge, none chosen when no column says who was paid', async () => {
    const s = await setup();
    const details = s.inDoc('bank-import-details') as HTMLIonSelectElement;
    expect(details.multiple).toBe(true);
    expect(details.value).toEqual([]);
    await ionValue(details, [1]);
    expect(importer.mapping.value.details).toEqual([1]);
  });

  it('cancelling closes it and imports nothing', async () => {
    const s = await setup();
    (s.inDoc('bank-import-cancel') as HTMLElement).click();
    await flush();
    expect(importer.opened.value).toBe(false);
    expect(s.sent()).toEqual([]);
  });
});

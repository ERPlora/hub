// The customers of a file picked in «Import» (CUSTOMER-F08), a CSV or an Excel read in the browser to its table
// (base's `table-file`): its headers matched to the card's fields (the export's own columns plus the Spanish names a
// spreadsheet gives them) and sent in blocks of 50 rows; the server checks every row and says why it skips one.
import { describe, expect, it } from 'vitest';

import en from '../locale/en.json';
import es from '../locale/es.json';
import { IMPORT_BLOCK, importBlocks, rowsFromTable } from './csvImport';
import { parseDelimited } from '../../../../base/frontend/lib/table-file';

/** The rows of the customers' file `text`, read as the table's «Import» reads a CSV. */
const rowsOf = (text: string) => rowsFromTable(parseDelimited(text));

describe('rowsFromTable', () => {
  it('maps the export columns to the card fields, line by line (line 1 is the header)', () => {
    const csv = 'name,email,phone,tax_id,company_name,lifecycle_stage,total_spent\nAna,ana@x.es,600111222,X1,ACME,vip,12.00\n';
    expect(rowsOf(csv)).toEqual([
      {
        line: 2,
        row: { name: 'Ana', email: 'ana@x.es', phone: '600111222', tax_id: 'X1', company_name: 'ACME', lifecycle_stage: 'vip' },
      },
    ]);
  });

  it('understands the Spanish headers of a spreadsheet, without caring about case or accents', () => {
    const csv =
      'Nombre;Correo;Tel;NIF;Empresa;Dirección;Ciudad;CP;País;Etapa;Notas\nAna;a@x.es;600;X;ACME;Calle 1;Madrid;28001;España;active;VIP\n';
    expect(rowsOf(csv)[0].row).toEqual({
      name: 'Ana',
      email: 'a@x.es',
      phone: '600',
      tax_id: 'X',
      company_name: 'ACME',
      address: 'Calle 1',
      city: 'Madrid',
      postal_code: '28001',
      country: 'ES',
      lifecycle_stage: 'active',
      notes: 'VIP',
    });
    expect(rowsOf('Teléfono,Código postal,CIF\n1,2,3\n')[0].row).toEqual({ phone: '1', postal_code: '2', tax_id: '3' });
  });

  it.each([
    ['English', en],
    ['Spanish', es],
  ])('understands the headers of the Excel the list downloads in %s', (_language, { customer }) => {
    const { name, email, phone, stage, spent } = customer.list.columns;
    const file = [[name, email, phone, stage, spent].join(';'), 'Ana;a@x.es;600;Activo;12'].join('\n');
    expect(rowsOf(file)[0].row).toEqual({ name: 'Ana', email: 'a@x.es', phone: '600', lifecycle_stage: 'Activo' });
  });

  it('also reads source, preferred channel, birthday and anniversary; a photo column is left out, as no screen shows it', () => {
    const csv = 'name,source,preferred_channel,birthday,anniversary,avatar,foto\nAna,referral,email,1990-01-02,2010-05-06,https://x/a.png,https://x/b.png\n';
    expect(rowsOf(csv)[0].row).toEqual({
      name: 'Ana',
      source: 'referral',
      preferred_channel: 'email',
      birthday: '1990-01-02',
      anniversary: '2010-05-06',
    });
  });

  it('turns a country name into its code; a text that names no country goes as written (the server warns)', () => {
    const rows = rowsOf('name,country\nAna,Francia\nLuis,fr\nEva,Narnia\n');
    expect(rows.map((r) => r.row.country)).toEqual(['FR', 'FR', 'Narnia']);
  });

  it('keeps a row without a name (the server skips it with its reason) and drops a line with nothing', () => {
    const rows = rowsOf('name,email\n,a@x.es\n,\nLuis,\n');
    expect(rows).toEqual([
      { line: 2, row: { name: '', email: 'a@x.es' } },
      { line: 4, row: { name: 'Luis', email: '' } },
    ]);
  });

  it('a file with no known column gives no rows', () => {
    expect(rowsOf('foo,bar\n1,2\n')).toEqual([]);
    expect(rowsOf('')).toEqual([]);
  });
});

describe('importBlocks', () => {
  it('cuts the rows in blocks of at most 50, the most the server takes at once', () => {
    expect(IMPORT_BLOCK).toBe(50);
    const rows = Array.from({ length: 120 }, (_, i) => ({ line: i + 2, row: { name: `C${i}` } }));
    expect(importBlocks(rows).map((b) => b.length)).toEqual([50, 50, 20]);
    expect(importBlocks([])).toEqual([]);
  });
});

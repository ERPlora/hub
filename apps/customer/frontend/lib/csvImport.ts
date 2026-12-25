// «Import» of the customers (CUSTOMER-F08): the file, a CSV or an Excel read by base's `table-file`, has its headers
// matched to the card's fields and its rows sent in blocks of 50 (`customer.customer.import` takes one to fifty). Every
// rule about a row (name required, email, phone, stage…) is the server's: a row it skips comes back with its reason.
import type { ImportRowIn } from '../operations/importing';
import { countryCode } from './countries';
import type { FileTable } from '../../../../base/frontend/lib/table-file';

/** The most rows `customer.customer.import` takes in one call. */
export const IMPORT_BLOCK = 50;

/** A row of the file, with its line number (the header is line 1) to name it in the report. */
export interface CsvRow {
  line: number;
  row: ImportRowIn;
}

type Field = keyof ImportRowIn;

/** Header (lower case, without accents) → field: the columns of the list's downloads and a spreadsheet's names. */
const HEADERS: Record<string, Field> = {
  name: 'name',
  nombre: 'name',
  email: 'email',
  'e-mail': 'email',
  correo: 'email',
  phone: 'phone',
  telefono: 'phone',
  tel: 'phone',
  movil: 'phone',
  tax_id: 'tax_id',
  nif: 'tax_id',
  cif: 'tax_id',
  'nif/cif': 'tax_id',
  company_name: 'company_name',
  empresa: 'company_name',
  address: 'address',
  direccion: 'address',
  city: 'city',
  ciudad: 'city',
  postal_code: 'postal_code',
  cp: 'postal_code',
  'codigo postal': 'postal_code',
  country: 'country',
  pais: 'country',
  lifecycle_stage: 'lifecycle_stage',
  stage: 'lifecycle_stage',
  etapa: 'lifecycle_stage',
  notes: 'notes',
  notas: 'notes',
  source: 'source',
  origen: 'source',
  preferred_channel: 'preferred_channel',
  'canal preferido': 'preferred_channel',
  birthday: 'birthday',
  cumpleanos: 'birthday',
  anniversary: 'anniversary',
  aniversario: 'anniversary',
  avatar: 'avatar',
  foto: 'avatar',
};

function normalize(header: string): string {
  return header.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** The rows of a customers file as the import's input; nothing when no column is known. */
export function rowsFromTable(table: FileTable): CsvRow[] {
  const columns = table.headers.map((name) => HEADERS[normalize(name)]);
  if (!columns.some(Boolean)) return [];
  const out: CsvRow[] = [];
  for (const { line, values } of table.rows) {
    const row: ImportRowIn = {};
    let hasData = false;
    columns.forEach((field, column) => {
      if (!field || row[field] !== undefined) return;
      const value = (values[column] ?? '').trim();
      if (value) hasData = true;
      row[field] = field === 'country' && value ? countryCode(value) || value : value;
    });
    if (hasData) out.push({ line, row });
  }
  return out;
}

/** `rows` in blocks of `IMPORT_BLOCK`. */
export function importBlocks<T>(rows: T[]): T[][] {
  const blocks: T[][] = [];
  for (let i = 0; i < rows.length; i += IMPORT_BLOCK) blocks.push(rows.slice(i, i + IMPORT_BLOCK));
  return blocks;
}

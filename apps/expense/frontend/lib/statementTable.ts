// A bank statement as the bank's Excel or CSV brings it (`readTableFile`): the header row found under whatever the
// bank writes above it (the holder, the account), its columns recognised by their usual names in Spanish or English,
// and the charges read exactly, in positive cents. Only what went out is kept: a signed amount below zero, or a value
// in the charges column of a bank that splits charges and credits.
import type { FileTable } from '../../../../base/frontend/lib/table-file';

export type StatementField = 'date' | 'description' | 'amount' | 'debit';
/** Each field's column; `details`, the columns that say who was paid and the bank's remarks. */
export type StatementMapping = Partial<Record<StatementField, number>> & { details?: number[] };

export interface StatementCharge {
  date: string;
  description: string;
  details: string;
  amount: number;
}

export interface Statement {
  headers: string[];
  rows: string[][];
  mapping: StatementMapping;
}

/** Each field's header names, normalised, the preferred first: the operation date before the value date. */
const ALIASES: Record<StatementField, string[]> = {
  date: [
    'fecha operacion', 'f operacion', 'fecha de operacion', 'fecha operativa', 'f operativa', 'fecha', 'fecha contable',
    'f contable', 'date', 'transaction date', 'booking date', 'posting date', 'fecha valor', 'f valor', 'value date',
  ],
  description: [
    'concepto', 'descripcion', 'description', 'concepto comun', 'movimiento', 'detalle', 'details', 'concept',
    'mas datos', 'observaciones', 'reference', 'referencia',
  ],
  amount: ['importe', 'amount', 'cantidad', 'importe eur', 'value'],
  debit: ['cargo', 'cargos', 'debe', 'debit', 'debito', 'salida', 'salidas', 'withdrawal', 'withdrawals', 'money out', 'paid out'],
};
/** The names of the columns that tell apart charges of one kind: who was paid and the bank's remarks. */
const DETAIL_ALIASES = [
  'beneficiario ordenante', 'beneficiario', 'ordenante', 'beneficiary', 'payee', 'observaciones', 'mas datos',
  'referencia', 'reference', 'detalle', 'details', 'memo', 'narrative',
];
/** How far down a bank's own lines may push the header. */
const HEADER_SEARCH_ROWS = 30;
const CURRENCY_WORDS = /\b(eur|euros|euro)\b/g;
const DAY_FIRST = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/;
const YEAR_FIRST = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:[ T].*)?$/;

function normalised(header: string): string {
  return header
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(CURRENCY_WORDS, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/** The column of each field the headers name, the preferred name winning; what none names is left out. */
export function guessMapping(headers: readonly string[]): StatementMapping {
  const names = headers.map(normalised);
  const mapping: StatementMapping = {};
  for (const field of Object.keys(ALIASES) as StatementField[]) {
    const index = ALIASES[field].map((alias) => names.indexOf(alias)).find((found) => found >= 0);
    if (index !== undefined) mapping[field] = index;
  }
  if (mapping.debit !== undefined) delete mapping.amount;
  const details = names.flatMap((name, index) => (DETAIL_ALIASES.includes(name) && index !== mapping.description ? [index] : []));
  if (details.length) mapping.details = details;
  return mapping;
}

function isHeader(row: readonly string[]): boolean {
  const mapping = guessMapping(row);
  return mapping.date !== undefined && (mapping.amount !== undefined || mapping.debit !== undefined);
}

/** The row of the grid that is the statement's header, or -1. */
export function findHeader(grid: readonly (readonly string[])[]): number {
  return grid.slice(0, HEADER_SEARCH_ROWS).findIndex(isHeader);
}

function isoDay(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}

/** The day `text` writes (`31/12/2026`, `31-12-26`, `2026-12-31`, Excel's day with its time), or null. */
export function parseDay(text: string): string | null {
  const value = text.trim();
  const dayFirst = DAY_FIRST.exec(value);
  if (dayFirst) {
    const year = Number(dayFirst[3]) + (dayFirst[3].length === 2 ? 2000 : 0);
    return isoDay(year, Number(dayFirst[2]), Number(dayFirst[1]));
  }
  const yearFirst = YEAR_FIRST.exec(value);
  return yearFirst ? isoDay(Number(yearFirst[1]), Number(yearFirst[2]), Number(yearFirst[3])) : null;
}

/** A number written with one kind of mark: two or more group thousands (`1.234.567`); a single one followed by exactly
 *  three digits does too (`12.500`), unless it follows a lone zero; else it is the decimal mark. */
function oneMark(digits: string, mark: string): string | null {
  const parts = digits.split(mark);
  if (parts.length > 2) return parts.slice(1).every((part) => part.length === 3) ? parts.join('') : null;
  const [whole, fraction] = parts;
  return fraction.length === 3 && whole !== '0' ? whole + fraction : `${whole}.${fraction}`;
}

/** The digits of an amount with its decimal mark as a dot: with two kinds of marks, the last is the decimal one. */
function plainNumber(digits: string): string | null {
  const marks = digits.replace(/\d/g, '');
  if (!marks) return digits;
  if (new Set(marks).size === 1) return oneMark(digits, marks[0]);
  const decimal = marks.at(-1) as string;
  const grouping = decimal === ',' ? '.' : ',';
  if (digits.indexOf(decimal) !== digits.lastIndexOf(decimal) || digits.lastIndexOf(grouping) > digits.indexOf(decimal)) {
    return null;
  }
  return digits.replaceAll(grouping, '').replace(decimal, '.');
}

function centsOf(number: string): number {
  const [whole, fraction = ''] = number.split('.');
  const padded = `${fraction}000`;
  const cents = Number(whole || '0') * 100 + Number(padded.slice(0, 2));
  return padded[2] >= '5' ? cents + 1 : cents;
}

const CURRENCY = /€|\$|£|\b(?:eur|usd|gbp)\b/gi;
const AMOUNT = /^(\()?([-+])?(\d[\d.,]*)(-)?(\))?$/;

/** The amount `text` writes, in signed cents (`-1.234,56`, `1,234.56`, `(45.00)`, `45,00-`, `EUR -9,99`), or null. */
export function parseCents(text: string): number | null {
  const match = AMOUNT.exec(text.replace(CURRENCY, '').replace(/\s+/g, ''));
  if (!match || Boolean(match[1]) !== Boolean(match[5]) || /[.,]$/.test(match[3])) return null;
  const number = plainNumber(match[3]);
  if (number === null) return null;
  const cents = centsOf(number);
  const negative = Boolean(match[1]) || match[2] === '-' || Boolean(match[4]);
  return negative && cents ? -cents : cents;
}

function chargeAmount(row: readonly string[], mapping: StatementMapping): number | null {
  if (mapping.debit !== undefined) {
    const debit = parseCents(row[mapping.debit] ?? '');
    return debit ? Math.abs(debit) : null;
  }
  if (mapping.amount === undefined) return null;
  const amount = parseCents(row[mapping.amount] ?? '');
  return amount !== null && amount < 0 ? -amount : null;
}

function detailsOf(row: readonly string[], columns: readonly number[] = []): string {
  return columns.map((column) => (row[column] ?? '').trim()).filter(Boolean).join(' · ');
}

/** The charges of `rows` read with `mapping`: each with its day, its description and what went out, in cents. */
export function chargesOf(rows: readonly (readonly string[])[], mapping: StatementMapping): StatementCharge[] {
  if (mapping.date === undefined) return [];
  const charges: StatementCharge[] = [];
  for (const row of rows) {
    const date = parseDay(row[mapping.date] ?? '');
    const amount = chargeAmount(row, mapping);
    if (!date || !amount) continue;
    const description = mapping.description === undefined ? '' : (row[mapping.description] ?? '').trim();
    charges.push({ date, description, details: detailsOf(row, mapping.details), amount });
  }
  return charges;
}

export function summaryOf(charges: readonly StatementCharge[]): { count: number; from: string | null; to: string | null } {
  const days = charges.map((charge) => charge.date).sort();
  return { count: charges.length, from: days[0] ?? null, to: days.at(-1) ?? null };
}

/** The statement of a file's table: its header (the first row when none is recognised), the rows under it and the
 *  columns guessed. */
export function readStatement(table: FileTable): Statement {
  const grid = [table.headers, ...table.rows.map((row) => row.values)];
  const header = Math.max(findHeader(grid), 0);
  const headers = grid[header];
  return { headers, rows: grid.slice(header + 1), mapping: guessMapping(headers) };
}

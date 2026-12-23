// The file a person imports into a list (the «Import» of its table), read here to the same table whether it is a CSV
// or an Excel: the header line and then each row with the line of the file it starts on, for the import's report. A
// CSV as RFC 4180 reads it, with the separator its lines agree on (a comma, the semicolon of Excel in Spanish, or a
// tab), in UTF-8 with or without BOM or in Excel's Windows-1252; an Excel by its first sheet (`office.ts`, the reading
// of Files' preview), each cell written as the CSV of that sheet brings it. Blank lines are no rows.
import { delimiterOf, type SheetCell } from './files';
import { readSheets } from './office';

export interface FileRow {
  /** The line of the file the row starts on (the header is line 1). */
  line: number;
  /** One cell per header, `''` where the row is short. */
  values: string[];
  /** Which of its cells an Excel holds as numbers; a CSV holds only text. */
  numbers?: boolean[];
}

export interface FileTable {
  headers: string[];
  rows: FileRow[];
}

/** Windows-1252's 0x80–0x9F, where it parts from Latin-1 (the rest is the byte itself). */
const WINDOWS_1252_C1 = [
  0x20ac, 0x81, 0x201a, 0x192, 0x201e, 0x2026, 0x2020, 0x2021, 0x2c6, 0x2030, 0x160, 0x2039, 0x152, 0x8d, 0x17d, 0x8f,
  0x90, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x2dc, 0x2122, 0x161, 0x203a, 0x153, 0x9d, 0x17e, 0x178,
];
const SPREADSHEET = /\.xls[xm]$/i;

/** The file's bytes as text: strict UTF-8 first, else Excel's Windows-1252; never a BOM. */
export function decodeText(buffer: ArrayBuffer): string {
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    text = Array.from(new Uint8Array(buffer), (byte) =>
      String.fromCharCode(byte >= 0x80 && byte <= 0x9f ? WINDOWS_1252_C1[byte - 0x80] : byte),
    ).join('');
  }
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** Reads `text` record by record, as RFC 4180 does, keeping the line each record starts on. */
class RecordReader {
  readonly out: FileRow[] = [];
  private values: string[] = [];
  private cell = '';
  private quoted = false;
  private line = 1;
  private start = 1;

  constructor(private readonly separator: string) {}

  /** Takes the character at `i` of `text`; how many more it took with it (a doubled quote, a CRLF). */
  take(text: string, i: number): number {
    const char = text[i];
    if (this.quoted) return this.inQuotes(char, text[i + 1]);
    if (char === '"' && this.cell === '') this.quoted = true;
    else if (char === this.separator) this.endCell();
    else if (char === '\n' || char === '\r') return this.endLine(char, text[i + 1]);
    else this.cell += char;
    return 0;
  }

  finish(): FileRow[] {
    if (this.cell !== '' || this.values.length > 0) this.endRecord();
    return this.out;
  }

  private inQuotes(char: string, next: string | undefined): number {
    if (char === '"' && next === '"') {
      this.cell += '"';
      return 1;
    }
    if (char === '"') this.quoted = false;
    else {
      if (char === '\n') this.line++;
      this.cell += char;
    }
    return 0;
  }

  private endLine(char: string, next: string | undefined): number {
    this.endRecord();
    this.line++;
    this.start = this.line;
    return char === '\r' && next === '\n' ? 1 : 0;
  }

  private endCell(): void {
    this.values.push(this.cell);
    this.cell = '';
  }

  private endRecord(): void {
    this.endCell();
    this.out.push({ line: this.start, values: this.values });
    this.values = [];
  }
}

/** Every record of `text` with the line it starts on. */
function records(text: string, separator: string): FileRow[] {
  const reader = new RecordReader(separator);
  for (let i = 0; i < text.length; i++) i += reader.take(text, i);
  return reader.finish();
}

/** The header line and the rows of `rows`, all as wide as the widest line, as a sheet comes, so a bank's own line above
 *  the real header loses no cell under it; a row of blanks is none. */
function tableOf(rows: FileRow[]): FileTable {
  const filled = rows.filter((row) => row.values.some((value) => value.trim() !== ''));
  const [head, ...body] = filled;
  if (!head) return { headers: [], rows: [] };
  const width = filled.reduce((widest, row) => Math.max(widest, row.values.length), 0);
  const cells = (values: string[]): string[] => Array.from({ length: width }, (_, index) => values[index] ?? '');
  const headers = cells(head.values).map((value) => value.trim());
  return {
    headers,
    rows: body.map(({ line, values, numbers }) => ({
      line,
      values: cells(values),
      ...(numbers && { numbers: headers.map((_, index) => numbers[index] ?? false) }),
    })),
  };
}

/** A CSV (`,`, `;` or a tab) as its table. */
export function parseDelimited(text: string): FileTable {
  return tableOf(records(text, delimiterOf(text)));
}

const twoDigits = (value: number): string => String(value).padStart(2, '0');

/** A cell of a sheet as the CSV of that sheet brings it: a number as JavaScript writes it, rounded as Excel rounds its
 *  floats (15 digits); a day as `2026-11-03`, with its time when it has one, in UTC as the sheet stores it. */
export function excelText(value: SheetCell): string {
  if (value === null) return '';
  if (typeof value === 'number') return String(Number(value.toPrecision(15)));
  if (value instanceof Date) {
    const day = value.toISOString().slice(0, 10);
    const timed = value.getUTCHours() || value.getUTCMinutes();
    return timed ? `${day} ${twoDigits(value.getUTCHours())}:${twoDigits(value.getUTCMinutes())}` : day;
  }
  return String(value);
}

/** The table of `file`: its first sheet if it is an Excel, else its text as a CSV. Rejects a damaged spreadsheet. */
export async function readTableFile(file: File): Promise<FileTable> {
  const bytes = await file.arrayBuffer();
  if (!SPREADSHEET.test(file.name)) return parseDelimited(decodeText(bytes));
  const [first] = await readSheets(new Uint8Array(bytes));
  const rows = (first?.rows ?? []).map((cells, index) => ({
    line: index + 1,
    values: cells.map(excelText),
    numbers: cells.map((cell) => typeof cell === 'number'),
  }));
  return tableOf(rows);
}

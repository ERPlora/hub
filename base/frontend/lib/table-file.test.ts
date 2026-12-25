// The file a person imports into a list, a CSV or an Excel, read the same way: a header line and then each row with the
// line of the file it starts on, for the import's report. A CSV the way it really arrives (commas, the semicolons of
// Excel in Spanish or tabs; quoted cells with separators, quotes and line breaks; UTF-8 with or without BOM, or Excel's
// Windows-1252), and an Excel by its first sheet, each cell written as the CSV would bring it.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it, vi } from 'vitest';

import { readSheets } from './office';
import { decodeText, excelText, parseDelimited, readTableFile } from './table-file';

// The real reader by default; one test hands over a sheet as a reader may give it, its rows of different widths.
vi.mock('./office', async (original) => {
  const office = await original<typeof import('./office')>();
  return { ...office, readSheets: vi.fn(office.readSheets) };
});

const FILES = join(dirname(fileURLToPath(import.meta.url)), '..', '__tests__', 'files');
const bytes = (...values: number[]): ArrayBuffer => new Uint8Array(values).buffer;

describe('parseDelimited', () => {
  it('reads a comma file: headers, then each row with its line', () => {
    expect(parseDelimited('name,sku,price\nCoffee,CAF-1,"2,20"\nTea,TEA-1,1.80\n')).toEqual({
      headers: ['name', 'sku', 'price'],
      rows: [
        { line: 2, values: ['Coffee', 'CAF-1', '2,20'] },
        { line: 3, values: ['Tea', 'TEA-1', '1.80'] },
      ],
    });
  });

  it('reads the semicolons of Excel in Spanish, CRLF included, and tabs', () => {
    expect(parseDelimited('Nombre;Código;Precio\r\nCafé;CAF-1;2,20\r\n')).toEqual({
      headers: ['Nombre', 'Código', 'Precio'],
      rows: [{ line: 2, values: ['Café', 'CAF-1', '2,20'] }],
    });
    expect(parseDelimited('name\tphone\nAna\t600\n').rows).toEqual([{ line: 2, values: ['Ana', '600'] }]);
  });

  it('keeps quotes, separators and line breaks inside a quoted cell; the next row keeps its own line', () => {
    const table = parseDelimited('name;description\n"Wine ""Rioja""";"Red; oak\naged"\nWater;Still\n');
    expect(table.rows).toEqual([
      { line: 2, values: ['Wine "Rioja"', 'Red; oak\naged'] },
      { line: 4, values: ['Water', 'Still'] },
    ]);
  });

  it('skips blank lines, a line of blanks too, and fills a short row with empty cells', () => {
    expect(parseDelimited('a,b\n\n1\n , \n2,3').rows).toEqual([
      { line: 3, values: ['1', ''] },
      { line: 5, values: ['2', '3'] },
    ]);
  });

  it('keeps every cell of a row wider than the first line, as a sheet does: the first line gets empty headers', () => {
    expect(parseDelimited('Cuenta;ES00 0000\nFecha;Concepto;Cargo\n04/11/2026;Luz;121,00\n')).toEqual({
      headers: ['Cuenta', 'ES00 0000', ''],
      rows: [
        { line: 2, values: ['Fecha', 'Concepto', 'Cargo'] },
        { line: 3, values: ['04/11/2026', 'Luz', '121,00'] },
      ],
    });
  });

  it('reads a semicolon file with short rows whose amounts carry a decimal comma', () => {
    expect(parseDelimited('nombre;precio;nota\nA;1,50\nB;2,50\nC;3,50;hola').rows).toEqual([
      { line: 2, values: ['A', '1,50', ''] },
      { line: 3, values: ['B', '2,50', ''] },
      { line: 4, values: ['C', '3,50', 'hola'] },
    ]);
  });

  it('an empty file has no headers and no rows', () => {
    expect(parseDelimited('')).toEqual({ headers: [], rows: [] });
  });
});

describe('decodeText', () => {
  it('reads UTF-8 and drops its BOM', () => {
    expect(decodeText(bytes(0xef, 0xbb, 0xbf, 0x43, 0x61, 0x66, 0xc3, 0xa9))).toBe('Café');
  });

  it("reads Excel's Windows-1252 when the bytes are not UTF-8 (the euro sign included)", () => {
    expect(decodeText(bytes(0x43, 0x61, 0x66, 0xe9, 0x20, 0x80))).toBe('Café €');
  });
});

describe('excelText', () => {
  it('writes each cell as the CSV of the same sheet brings it', () => {
    expect(excelText('Café')).toBe('Café');
    expect(excelText(2.2)).toBe('2.2');
    expect(excelText(0.1 + 0.2)).toBe('0.3');
    expect(excelText(4006381333931)).toBe('4006381333931');
    expect(excelText(new Date('2026-11-03T00:00:00Z'))).toBe('2026-11-03');
    expect(excelText(new Date('2026-11-03T09:05:00Z'))).toBe('2026-11-03 09:05');
    expect(excelText(true)).toBe('true');
    expect(excelText(null)).toBe('');
  });
});

describe('readTableFile', () => {
  it('reads a CSV file by its bytes', async () => {
    const file = new File([new Uint8Array([0xef, 0xbb, 0xbf]), 'name;price\nCafé;1,20\n'], 'carta.csv', { type: 'text/csv' });
    expect(await readTableFile(file)).toEqual({ headers: ['name', 'price'], rows: [{ line: 2, values: ['Café', '1,20'] }] });
  });

  it('reads an Excel by its first sheet, each row with its line', async () => {
    const file = new File([readFileSync(join(FILES, 'sample.xlsx'))], 'ventas.xlsx');
    expect(await readTableFile(file)).toEqual({
      headers: ['Producto', 'Precio', 'Fecha', 'Pagado'],
      rows: [
        { line: 2, values: ['Café solo', '1.2', '2026-11-03', '1'], numbers: [false, true, false, true] },
        { line: 3, values: ['Tostada', '2.5', '2026-11-04', '0'], numbers: [false, true, false, true] },
      ],
    });
  });

  it('says which cells are numbers across the whole table when the first row of the sheet or a later one is shorter', async () => {
    vi.mocked(readSheets).mockResolvedValueOnce([
      { name: 'Movimientos', rows: [['Cuenta'], ['Fecha', 'Concepto', 'Cargo'], ['04/11/2026', 'Luz', 121.5], [45, 'Agua']], formats: [] },
    ]);
    expect(await readTableFile(new File([''], 'extracto.xlsx'))).toEqual({
      headers: ['Cuenta', '', ''],
      rows: [
        { line: 2, values: ['Fecha', 'Concepto', 'Cargo'], numbers: [false, false, false] },
        { line: 3, values: ['04/11/2026', 'Luz', '121.5'], numbers: [false, false, true] },
        { line: 4, values: ['45', 'Agua', ''], numbers: [true, false, false] },
      ],
    });
  });

  it('refuses a file named .xlsx that is no spreadsheet', async () => {
    await expect(readTableFile(new File([new Uint8Array([1, 2, 3])], 'broken.xlsx'))).rejects.toThrow();
  });
});

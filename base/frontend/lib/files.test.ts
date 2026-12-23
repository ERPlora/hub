import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import en from '../locale/en.json';
import es from '../locale/es.json';
import type { FileItem } from '../operations/files';
import {
  afterDelete,
  afterMove,
  cellText,
  childrenOf,
  delimiterOf,
  type FolderNode,
  flatFolders,
  formatSize,
  iconFor,
  joinSentences,
  matches,
  MAX_UPLOAD_BYTES,
  nameOf,
  parentOf,
  parseTable,
  rawUrl,
  REFUSAL_KEYS,
  refusalKey,
  sheetRows,
  splitName,
  TABLE_PREVIEW_ROWS,
  tooLarge,
  viewerOf,
} from './files';

const TREE: FolderNode[] = [
  { path: 'Contratos', name: 'Contratos', children: [] },
  {
    path: 'Facturas',
    name: 'Facturas',
    children: [
      { path: 'Facturas/2025', name: '2025', children: [] },
      { path: 'Facturas/2026', name: '2026', children: [{ path: 'Facturas/2026/marzo', name: 'marzo', children: [] }] },
    ],
  },
];

describe('sizes', () => {
  it('reads bytes as people do, in their language', () => {
    expect(formatSize(0, 'en')).toBe('0 B');
    expect(formatSize(512, 'en')).toBe('512 B');
    expect(formatSize(1536, 'en')).toBe('2 KB');
    expect(formatSize(1.5 * 1024 * 1024, 'en')).toBe('1.5 MB');
    expect(formatSize(1.5 * 1024 * 1024, 'es')).toBe('1,5 MB');
    expect(formatSize(250 * 1024 * 1024, 'en')).toBe('250 MB');
    expect(formatSize(5 * 1024 ** 3, 'es')).toBe('5 GB');
  });

  it('the screen refuses what the server would, before sending it: 25 MB', () => {
    expect(MAX_UPLOAD_BYTES).toBe(25 * 1024 * 1024);
    expect(tooLarge(MAX_UPLOAD_BYTES)).toBe(false);
    expect(tooLarge(MAX_UPLOAD_BYTES + 1)).toBe(true);
  });
});

describe('folders', () => {
  it('flattens the tree in order, with its depth, for the selector and «Move to…»', () => {
    expect(flatFolders(TREE)).toEqual([
      { path: 'Contratos', name: 'Contratos', depth: 0 },
      { path: 'Facturas', name: 'Facturas', depth: 0 },
      { path: 'Facturas/2025', name: '2025', depth: 1 },
      { path: 'Facturas/2026', name: '2026', depth: 1 },
      { path: 'Facturas/2026/marzo', name: 'marzo', depth: 2 },
    ]);
  });

  it('gives the folders inside the open one (the root: the top ones)', () => {
    expect(childrenOf(TREE, '').map((node) => node.name)).toEqual(['Contratos', 'Facturas']);
    expect(childrenOf(TREE, 'Facturas').map((node) => node.name)).toEqual(['2025', '2026']);
    expect(childrenOf(TREE, 'Facturas/2026/marzo')).toEqual([]);
    expect(childrenOf(TREE, 'Nadie')).toEqual([]);
  });

  it('knows a path’s folder and its name', () => {
    expect(parentOf('Facturas/2026/marzo.pdf')).toBe('Facturas/2026');
    expect(parentOf('marzo.pdf')).toBe('');
    expect(nameOf('Facturas/2026/marzo.pdf')).toBe('marzo.pdf');
  });
});

describe('where the screen goes', () => {
  it('follows the open folder when it, or one above it, is renamed or moved', () => {
    expect(afterMove('Facturas/2026', 'Facturas', 'Facturación')).toBe('Facturación/2026');
    expect(afterMove('Facturas', 'Facturas', 'Archivo/Facturas')).toBe('Archivo/Facturas');
    // A sibling whose name starts the same is not inside it.
    expect(afterMove('Facturas2026', 'Facturas', 'X')).toBe('Facturas2026');
    expect(afterMove('Contratos', 'Facturas', 'X')).toBe('Contratos');
  });

  it('goes up when the open folder, or one above it, is deleted', () => {
    expect(afterDelete('Facturas/2026', 'Facturas/2026')).toBe('Facturas');
    expect(afterDelete('Facturas/2026/marzo', 'Facturas')).toBe('');
    expect(afterDelete('Facturas2026', 'Facturas')).toBe('Facturas2026');
    expect(afterDelete('Contratos', 'Facturas/a.pdf')).toBe('Contratos');
  });
});

describe('search in the open folder', () => {
  it('finds by any part of the name, without caring for capitals or accents', () => {
    expect(matches('Facturación Marzo.pdf', 'facturacion')).toBe(true);
    expect(matches('Facturación Marzo.pdf', 'MARZO')).toBe(true);
    expect(matches('Facturación Marzo.pdf', '  ')).toBe(true);
    expect(matches('Facturación Marzo.pdf', 'abril')).toBe(false);
  });
});

describe('reading a file', () => {
  it('asks the hub for it, never the store: inline only when the page shows it', () => {
    expect(rawUrl('Facturas/marzo 2026.pdf')).toBe('/api/files/raw?path=Facturas%2Fmarzo+2026.pdf');
    expect(rawUrl('a&b.png', true)).toBe('/api/files/raw?path=a%26b.png&inline=true');
  });

  it('reads a CSV with its quotes, a TSV by tabs', () => {
    expect(parseTable('a,b\n"1,5","dijo ""hola"""\r\n3,4\n', ',')).toEqual([
      ['a', 'b'],
      ['1,5', 'dijo "hola"'],
      ['3', '4'],
    ]);
    expect(parseTable('a\tb\n1\t2', '\t')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('takes the separator most lines hold when a bank line above the header holds none, or another one', () => {
    const rows = 'Fecha;Concepto;Cargo;Saldo\n04/11/2026;Luz;121,00;4.879,00\n06/11/2026;Agua;45,90;4.833,10';
    expect(delimiterOf(`Movimientos de la cuenta ES00 0000\n\n${rows}`)).toBe(';');
    expect(delimiterOf(`Movimientos de la cuenta, noviembre\n${rows}`)).toBe(';');
    expect(delimiterOf(`Cuenta;ES00 0000\n${rows}`)).toBe(';');
    expect(delimiterOf('Listado de movimientos\nFecha\tConcepto\tImporte\n04/11/2026\tLuz, gas\t-121,00')).toBe('\t');
  });

  it('keeps the semicolons of a file whose short rows carry a decimal comma each', () => {
    expect(delimiterOf('nombre;precio;nota\nA;1,50\nB;2,50\nC;3,50;hola')).toBe(';');
  });

  it('takes the separator every line holds the same number of times over one that appears more', () => {
    expect(delimiterOf('nombre, apellidos;dirección\nAna, García;Calle Mayor, 3, 2A\nLuis, Gil;Plaza, 1, bajo')).toBe(';');
  });

  it('takes the separator that appears most when every line holds two of them as evenly', () => {
    expect(delimiterOf('Apellidos, Nombre;Teléfono;Email\nGarcía, Ana;600111222;a@b.es\nLópez, Luis;600333444;l@b.es')).toBe(';');
    expect(delimiterOf('Fecha;Concepto;Importe, EUR\n04/11/2026;Luz;121,00\n06/11/2026;Agua;45,90')).toBe(';');
    expect(delimiterOf('Apellidos, Nombre\tTeléfono\tEmail\nGarcía, Ana\t600111222\ta@b.es')).toBe('\t');
    expect(delimiterOf('name; alias,phone,email\nAna; A,600111222,a@b.es')).toBe(',');
  });

  it('takes the separator most lines hold, outside quotes, a comma when none holds one', () => {
    expect(delimiterOf('proveedor;concepto;importe\nQA;Harina, 25 kg;18,50')).toBe(';');
    expect(delimiterOf('a\tb\tc\n1,5\t2\t3')).toBe('\t');
    expect(delimiterOf('"Harina; Aceite; Sal",importe\n1;2,3')).toBe(',');
    expect(delimiterOf('importe\n18,50')).toBe(',');
    expect(delimiterOf('importe\n18')).toBe(',');
    expect(delimiterOf('importe;iva\n18,50;21,00\n27,90;10,00')).toBe(';');
    expect(delimiterOf('Harina;"Trigo, 25 kg"\nAceite;"Oliva, 5 l"')).toBe(';');
  });

  it('paints each kind with an icon the shell has', () => {
    expect(iconFor('image')).toBe('ion:image-outline');
    expect(iconFor('video')).toBe('ion:play-circle-outline');
    expect(iconFor('')).toBe('ion:file-tray-outline');
  });
});

describe('refusals', () => {
  it('each code has its own sentence; one nobody knows, the general one', () => {
    expect(refusalKey('base.file_exists')).toBe('base.files.refusal.exists');
    expect(refusalKey('permission_denied')).toBe('base.files.refusal.onlyAdmin');
    expect(refusalKey('network_error')).toBe('base.files.refusal.connection');
    expect(refusalKey('something_new')).toBe('base.files.refusal.generic');
    expect(refusalKey(undefined)).toBe('base.files.refusal.generic');
  });

  it('every code the modules of base/files/ and base/services/ write has its sentence, in English and in Spanish', () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
    const own = readdirSync(join(root, 'files')).filter((file) => file.endsWith('.py'));
    const services = readdirSync(join(root, 'services')).filter((file) => file.endsWith('.py'));
    const files = [...own.map((file) => join('files', file)), ...services.map((file) => join('services', file))];
    const sources = files.map((file) => readFileSync(join(root, file), 'utf8')).join('\n');
    const written = new Set([...sources.matchAll(/code="(base\.file_[a-z_]+)"/g)].map((match) => match[1]));
    expect(written.size).toBeGreaterThan(8);
    for (const code of written) {
      const key = refusalKey(code);
      expect(key, code).not.toBe('base.files.refusal.generic');
    }
    const leaf = (catalogue: Record<string, unknown>, key: string) =>
      key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], catalogue);
    for (const key of new Set(Object.values(REFUSAL_KEYS))) {
      expect(typeof leaf(en, key), key).toBe('string');
      expect(typeof leaf(es, key), key).toBe('string');
    }
  });
});

// A long name is cut in the middle of what it says, never in its extension (Drive, Dropbox, iOS Files): the screen
// shows the stem with an ellipsis and the extension whole.
describe('splitName', () => {
  it('splits a file name into what it says and its extension', () => {
    expect(splitName('supplier price list for the second quarter.csv')).toEqual({
      stem: 'supplier price list for the second quarter',
      extension: '.csv',
    });
    expect(splitName('notes (1).txt')).toEqual({ stem: 'notes (1)', extension: '.txt' });
    expect(splitName('archive.tar.gz')).toEqual({ stem: 'archive.tar', extension: '.gz' });
  });

  it('a name without an extension is all stem: a dot file, a trailing dot, words after a dot, a folder', () => {
    expect(splitName('.htaccess')).toEqual({ stem: '.htaccess', extension: '' });
    expect(splitName('Invoices 2026')).toEqual({ stem: 'Invoices 2026', extension: '' });
    expect(splitName('report.')).toEqual({ stem: 'report.', extension: '' });
    expect(splitName('v2. final notes')).toEqual({ stem: 'v2. final notes', extension: '' });
    expect(splitName('logo.png', true)).toEqual({ stem: 'logo.png', extension: '' });
  });
});

// A notice is one line of text (Material's snackbar: a short message): a batch that says two things says them as
// sentences one after the other, each ending with its stop, never with a line break the notice paints as a space.
describe('joinSentences', () => {
  it('puts each part after the other as a sentence, on one line', () => {
    const said = joinSentences(['Files uploaded.', 'Could not upload “a.exe”: Programs (.exe) can’t be kept in Files: x']);
    expect(said).toBe('Files uploaded. Could not upload “a.exe”: Programs (.exe) can’t be kept in Files: x.');
    expect(said).not.toMatch(/\n/);
  });

  it('leaves out what is empty and keeps a stop the part already has', () => {
    expect(joinSentences(['', '  Archivos subidos.  ', '¿Seguro?', 'Espera…', ''])).toBe('Archivos subidos. ¿Seguro? Espera…');
    expect(joinSentences(['Line one\nline two'])).toBe('Line one line two.');
    expect(joinSentences([])).toBe('');
  });
});

// hub#578 (BASE-F74): a spreadsheet and a Word document are read here too. The server serves them as bytes, with no
// preview of its own (`base/files/names.py`, `SERVED`); the screen knows them by the type the server gives them.
describe('the viewer of a file', () => {
  const file = (preview: FileItem['preview'], content_type: string) => ({ preview, content_type });

  it('is a spreadsheet for an .xlsx (or .xlsm) and a document for a .docx, by the type the server gives them', () => {
    expect(viewerOf(file('', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'))).toBe('sheet');
    expect(viewerOf(file('', 'application/vnd.ms-excel.sheet.macroEnabled.12'))).toBe('sheet');
    expect(viewerOf(file('', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'))).toBe('document');
  });

  it('is the server’s for everything else, and none for the old binary formats it cannot read', () => {
    expect(viewerOf(file('json', 'text/plain'))).toBe('json');
    expect(viewerOf(file('pdf', 'application/pdf'))).toBe('pdf');
    expect(viewerOf(file('', 'application/vnd.ms-excel'))).toBe('');
    expect(viewerOf(file('', 'application/msword'))).toBe('');
    expect(viewerOf(file('', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'))).toBe('');
  });
});

describe('a cell of a spreadsheet', () => {
  const words = { yes: 'TRUE', no: 'FALSE' };

  it('reads as the sheet shows it: a number in the person’s language, never grouped (a postcode stays 28001)', () => {
    expect(cellText(1.2, 'es', words)).toBe('1,2');
    expect(cellText(1.2, 'en', words)).toBe('1.2');
    expect(cellText(28001, 'es', words)).toBe('28001');
    // The float a sheet stores for 0.1 + 0.2 reads as Excel shows it.
    expect(cellText(0.1 + 0.2, 'en', words)).toBe('0.3');
  });

  it('a date as a day (in UTC, as the sheet stores it), with its time only when it has one', () => {
    expect(cellText(new Date('2026-11-03T00:00:00Z'), 'es', words)).toBe('03/11/2026');
    expect(cellText(new Date('2026-11-03T00:00:00Z'), 'en', words)).toBe('11/03/2026');
    expect(cellText(new Date('2026-11-03T21:30:00Z'), 'es', words)).toBe('03/11/2026, 21:30');
  });

  it('writes the time of a date as the language does, as every other time of the Hub (hub#3048)', () => {
    expect(cellText(new Date('2026-11-03T21:30:00Z'), 'en', words).replace(/\s/g, ' ')).toBe('11/03/2026, 9:30 PM');
    expect(cellText(new Date('2026-11-03T09:05:00Z'), 'es', words)).toBe('03/11/2026, 9:05');
  });

  it('a yes/no in the person’s words, a text as it is (never markup) and an empty cell as nothing', () => {
    expect(cellText(true, 'es', { yes: 'VERDADERO', no: 'FALSO' })).toBe('VERDADERO');
    expect(cellText(false, 'en', words)).toBe('FALSE');
    expect(cellText('<b>Café</b>', 'es', words)).toBe('<b>Café</b>');
    expect(cellText(null, 'es', words)).toBe('');
  });
});

describe('the rows of a sheet', () => {
  it('shows the first rows (the header among them) and says when there are more', () => {
    const rows = Array.from({ length: TABLE_PREVIEW_ROWS + 1 }, (_, index) => [String(index)]);
    expect(sheetRows(rows)).toEqual({ rows: rows.slice(0, TABLE_PREVIEW_ROWS), cut: true });
    expect(sheetRows(rows.slice(0, TABLE_PREVIEW_ROWS))).toEqual({ rows: rows.slice(0, TABLE_PREVIEW_ROWS), cut: false });
  });
});

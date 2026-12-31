// A whole file a read answers with goes to the person, under the assistant's answer, and the model hears the rest of the
// answer and that the file is there. Asked «Sácame la carta entera en un CSV», the assistant of the browser pasted the
// CSV into the chat, line by line, and gave no file to download.
import { describe, expect, it } from 'vitest';

import { HANDED, readFile } from './assistant-read-file';

const CSV = 'Nombre;SKU;Precio\nCaña;BEB-01;2,20 €\n';
const BOM = '﻿';

/** The text of a file the panel gets in base64, read as UTF-8 with its mark kept. */
const textOf = (base64: string) => new TextDecoder('utf-8', { ignoreBOM: true }).decode(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));

describe('a file a read answers with', () => {
  it('goes to the person with the mark Excel needs, and the model hears the rest and that it is under the answer', () => {
    const read = readFile({ filename: 'inventario-productos.csv', content_type: 'text/csv', content: CSV });

    expect(read?.told).toEqual({ filename: 'inventario-productos.csv', content_type: 'text/csv', handed: HANDED });
    expect(read?.handed.filename).toBe('inventario-productos.csv');
    expect(read?.handed.content_type).toBe('text/csv');
    expect(textOf(read?.handed.content ?? '')).toBe(`${BOM}${CSV}`);
  });

  it('under the name of a CSV, with the count of its rows still heard', () => {
    const read = readFile({ filename: 'clientes.csv', content_type: 'text/csv', rows: 1, csv: 'name\nAna\n' });

    expect(read?.told).toEqual({ filename: 'clientes.csv', content_type: 'text/csv', rows: 1, handed: HANDED });
    expect(textOf(read?.handed.content ?? '')).toBe(`${BOM}name\nAna\n`);
  });

  it('never carries the mark twice', () => {
    const read = readFile({ filename: 'carta.csv', content_type: 'text/csv', content: `${BOM}${CSV}` });

    expect(textOf(read?.handed.content ?? '')).toBe(`${BOM}${CSV}`);
  });

  it('in base64 comes as it came: a PDF, or the list of a screen, which already carries its mark', () => {
    const pdf = btoa('%PDF-1.7');
    const read = readFile({ filename: 'F-2026-0001.pdf', content_type: 'application/pdf', content_base64: pdf });

    expect(read?.told).toEqual({ filename: 'F-2026-0001.pdf', content_type: 'application/pdf', handed: HANDED });
    expect(read?.handed).toEqual({ filename: 'F-2026-0001.pdf', content_type: 'application/pdf', content: pdf });
  });

  it('a text that is no CSV is handed as written', () => {
    const read = readFile({ filename: 'horario.txt', content_type: 'text/plain', content: 'Abrimos a las 9.' });

    expect(textOf(read?.handed.content ?? '')).toBe('Abrimos a las 9.');
  });

  it('is none in an answer that brings no file: the model hears it whole', () => {
    expect(readFile({ rows: [{ name: 'Caña' }], total: 1 })).toBeNull();
    expect(readFile({ filename: 'carta.csv', rows: 3 })).toBeNull();
    expect(readFile({ title: 'Cobrar una venta', content: 'Pulsa Cobrar y elige cómo paga.' })).toBeNull();
    expect(readFile({ filename: 'carta.csv', content: CSV })).toBeNull();
    expect(readFile({ content_type: 'text/markdown', content: '# Cobrar una venta' })).toBeNull();
    expect(readFile({ filename: 'carta.csv', content_type: 'text/csv', content: 3 })).toBeNull();
    expect(readFile([{ filename: 'carta.csv', content_type: 'text/csv', content: CSV }])).toBeNull();
    expect(readFile('carta.csv')).toBeNull();
    expect(readFile(null)).toBeNull();
  });
});

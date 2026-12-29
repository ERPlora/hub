// The files a read hands the person in the chat (`HUB_ASSISTANT.saveFile`): saved as a screen's button saves them. Every
// file comes in base64 (base/assistant/handed_files.py), a text too, and is saved as the bytes it holds.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserDownloads, outOfTheApp } from '../__tests__/app-download';
import { HUB_ASSISTANT } from './assistant-hub';

afterEach(() => {
  outOfTheApp();
  vi.restoreAllMocks();
});

const inBase64 = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes));

/** What the browser saved of the file `bytes`, handed as `type` under `name`. */
async function savedOf(name: string, type: string, bytes: Uint8Array): Promise<{ name: string; type: string; bytes: Uint8Array }> {
  const saved = browserDownloads();
  await HUB_ASSISTANT.saveFile?.(name, new Blob([inBase64(bytes)], { type }), (key) => key);
  expect(saved).toHaveLength(1);
  return { name: saved[0].name, type: saved[0].blob.type, bytes: new Uint8Array(await saved[0].blob.arrayBuffer()) };
}

describe('HUB_ASSISTANT: the files a read hands in the chat', () => {
  const xlsx = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const utf8 = (text: string) => new TextEncoder().encode(text);

  it('an export’s CSV is saved as the file the button saves, with the mark Excel reads as UTF-8', async () => {
    const csv = utf8('﻿Nombre;SKU\nCaña;BEB-01\n');
    expect(await savedOf('products.csv', 'text/csv', csv)).toEqual({ name: 'products.csv', type: 'text/csv', bytes: csv });
  });

  it('a CSV with accents a customer sent from Excel in Spanish (Windows-1252, no mark) is saved byte for byte', async () => {
    // «Teléfono», «Raúl Peña» in Windows-1252: é, ú and ñ are one byte each.
    const csv = Uint8Array.from([...utf8('Nombre;Tel'), 0xe9, ...utf8('fono\nRa'), 0xfa, ...utf8('l Pe'), 0xf1, ...utf8('a;600\n')]);
    expect(await savedOf('raul.csv', 'text/csv', csv)).toEqual({ name: 'raul.csv', type: 'text/csv', bytes: csv });
  });

  it('a .txt is saved as the text it holds, never as its base64', async () => {
    const note = utf8('Abrimos de 9 a 14 h. Cañas a 2 €.\n');
    expect(await savedOf('horario.txt', 'text/plain', note)).toEqual({ name: 'horario.txt', type: 'text/plain', bytes: note });
  });

  it('an Excel, which comes in base64, is saved as the file it is', async () => {
    const bytes = Uint8Array.from([0x50, 0x4b, 0x03, 0x04, 0xff, 0x00]);
    expect(await savedOf('invoices.xlsx', xlsx, bytes)).toEqual({ name: 'invoices.xlsx', type: xlsx, bytes });
  });
});

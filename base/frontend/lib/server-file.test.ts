// A file the server makes and hands over in base64 (an invoice's PDF, a list in Excel, the tables' QR cards), saved
// under its own name or shared through the device's menu; while it is made a second press waits; a failure says why in
// the caller's words.
import { toastError } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { browserDownloads, insideTheAppAnswering, outOfTheAppAfterEach } from '../__tests__/app-download';
import { OWNER } from '../__tests__/mount-base';
import { mountInShell, overBase } from '../__tests__/mount-in-shell';
import { downloadable, type FileDownload, type ServerFile, useFileDownload, useFileShare } from './server-file';

const FILE: ServerFile = { filename: 'FACT-2026-000001.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF-1.7 x') };
const WORDS = overBase({ probe: { failed: 'Could not download it: {reason}' } }, { probe: { failed: 'No se ha podido descargar: {reason}' } });

outOfTheAppAfterEach();

async function setup(locale: 'en' | 'es' = 'en', use: (failed: string) => FileDownload = useFileDownload) {
  let captured!: FileDownload;
  const Host = defineComponent({
    setup() {
      captured = use('probe.failed');
      return () => h('div');
    },
  });
  await mountInShell(Host, { locale }, { path: '/', session: OWNER, messages: WORDS });
  return () => captured;
}

describe('downloadable', () => {
  it('turns the server’s file into the name and the bytes a download saves', async () => {
    const file = downloadable(FILE);
    expect(file.filename).toBe('FACT-2026-000001.pdf');
    expect(file.blob.type).toBe('application/pdf');
    expect(await file.blob.text()).toBe('%PDF-1.7 x');
  });
});

describe('useFileDownload', () => {
  it('saves the file the server made under its own name', async () => {
    const file = await setup();
    const saved = browserDownloads();

    await file().download(async () => FILE);

    expect(saved.map((one) => [one.name, one.blob.type])).toEqual([['FACT-2026-000001.pdf', 'application/pdf']]);
    expect(await saved[0].blob.text()).toBe('%PDF-1.7 x');
  });

  it('is preparing meanwhile and takes no second press', async () => {
    const file = await setup();
    browserDownloads();
    let made: (one: ServerFile) => void = () => {};
    const load = vi.fn(() => new Promise<ServerFile>((resolve) => (made = resolve)));

    const first = file().download(load);
    expect(file().preparing.value).toBe(true);
    await file().download(load);
    made(FILE);
    await first;

    expect(load).toHaveBeenCalledOnce();
    expect(file().preparing.value).toBe(false);
  });

  it('says why in the caller’s words when there is no file, and can be pressed again', async () => {
    const file = await setup('es');

    await file().download(async () => Promise.reject(new Error('El PDF no se puede hacer ahora mismo.')));

    expect(toastError).toHaveBeenCalledExactlyOnceWith('No se ha podido descargar: El PDF no se puede hacer ahora mismo.');
    expect(file().preparing.value).toBe(false);
  });
});

describe('useFileShare', () => {
  afterEach(() => {
    delete (navigator as { share?: unknown }).share;
    delete (navigator as { canShare?: unknown }).canShare;
  });

  it('hands the file the server made to the device’s share menu, under its own name', async () => {
    const file = await setup('en', useFileShare);
    const share = vi.fn<(data: { files: File[] }) => Promise<void>>(async () => undefined);
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });

    await file().download(async () => FILE);

    expect(share.mock.calls.map(([data]) => data.files.map((one) => [one.name, one.type]))).toEqual([
      [['FACT-2026-000001.pdf', 'application/pdf']],
    ]);
    expect(file().preparing.value).toBe(false);
  });

  it.each([
    ['en', 'Could not download it: the device’s share menu did not open'],
    ['es', 'No se ha podido descargar: el menú de compartir del dispositivo no se abrió'],
  ] as const)('inside the app, says in the caller’s words (%s) that the share menu did not open', async (locale, said) => {
    const file = await setup(locale, useFileShare);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    insideTheAppAnswering({ share_file: 'share_failed: no activity handles ACTION_SEND' });

    await file().download(async () => FILE);

    expect(toastError).toHaveBeenCalledExactlyOnceWith(said);
    expect(file().preparing.value).toBe(false);
  });

  it('says why in the caller’s words when the download it falls back to fails', async () => {
    const file = await setup('es', useFileShare);
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      throw new Error('Sin espacio');
    });

    await file().download(async () => FILE);

    expect(toastError).toHaveBeenCalledExactlyOnceWith('No se ha podido descargar: Sin espacio');
    expect(file().preparing.value).toBe(false);
  });
});

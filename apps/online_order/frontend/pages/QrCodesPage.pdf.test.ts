// Online orders → Table QR codes (ONLINE_ORDER-F02): «Download the QR codes as PDF» saves one A4 PDF with the cards of
// the tables as the list stands: the selected ones, or those its zone filter keeps, or every one; the common QR piece
// makes it.
import { toastError } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import type { TableCodeOut } from '../../../../frontend/generated/operation-types/online_order';
import { browserDownloads, outOfTheAppAfterEach } from '../../../../base/frontend/__tests__/app-download';
import { codeRow, flush, type MountOptions, mountListPage, VIEWER } from '../__tests__/mount-online-order';
import QrCodesPage from './QrCodesPage.vue';

const OP = 'online_order.qr_code.list';
const PDF = '/api/qr_cards/pdf';
const FILE = { filename: 'Table QR codes.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF-1.7 cards') };
const FOUR = codeRow({ number: '4' });
const TEN = codeRow({ number: '10', zone_name: 'Hall' });
const BARE = codeRow({ number: '12', code: null });

outOfTheAppAfterEach();

async function setup(options: MountOptions = {}) {
  const m = await mountListPage<TableCodeOut>(QrCodesPage, { testid: 'online-order-qr', op: OP }, options);
  const button = () => m.find('online-order-qr-pdf');
  const enabled = () => !(button().element as HTMLElement & { disabled: boolean }).disabled;
  const press = async () => {
    await button().trigger('click');
    await flush();
  };
  /** The tables each PDF asked the common QR piece for, by id, from the tables' cards (none: every table). */
  const asked = () =>
    m.net.api
      .filter(({ url }) => url.includes(PDF))
      .map(({ url }) => new URL(url, 'http://a.localhost').searchParams)
      .map((query) => {
        expect(query.get('source')).toBe('online_order.qr_code.cards');
        return (JSON.parse(query.get('params') ?? '{}') as { table_ids?: string[] }).table_ids ?? [];
      });
  return { ...m, button, enabled, press, asked };
}

describe('QrCodesPage: the QR codes as one PDF', () => {
  it('is a button of the bar with only its icon, named for what it downloads, off until the list has a QR', async () => {
    const s = await setup();
    expect(s.button().attributes('aria-label')).toBe('Download the QR codes as PDF');
    expect(s.button().attributes('title')).toBe('Download the QR codes as PDF');
    expect(s.button().text()).toBe('');
    expect(s.enabled()).toBe(false);
    await s.show([BARE]);
    expect(s.enabled()).toBe(false);
    await s.show([FOUR, BARE]);
    expect(s.enabled()).toBe(true);
  });

  it('says so in Spanish', async () => {
    const s = await setup({ locale: 'es' });
    expect(s.button().attributes('aria-label')).toBe('Descargar los QR en PDF');
  });

  it('with the whole list asks for every table and saves the file the server made', async () => {
    const s = await setup();
    await s.show([FOUR, TEN, BARE]);
    s.answerBy({ [PDF]: [200, FILE] });
    const saved = browserDownloads();
    await s.press();
    expect(s.asked()).toEqual([[]]);
    expect(saved.map((file) => file.name)).toEqual(['Table QR codes.pdf']);
    expect(await saved[0].blob.text()).toBe('%PDF-1.7 cards');
  });

  it('filtered by zone asks for the tables of that zone with a QR', async () => {
    const s = await setup();
    await s.show([FOUR, TEN, BARE]);
    const zone = s.prop<{ key: string; filter?: { type: string; options: unknown[] } }[]>('columns').find((c) => c.key === 'zone_name');
    expect(zone?.filter).toEqual({ type: 'select', key: 'zone_name', options: [{ value: 'Hall', label: 'Hall' }, { value: 'Terrace', label: 'Terrace' }] });
    s.table().vm.$emit('update:filters', { zone_name: 'Terrace' });
    s.answerBy({ [PDF]: [200, FILE] });
    browserDownloads();
    await s.press();
    expect(s.asked()).toEqual([['t4']]);
  });

  it('with tables selected asks for those', async () => {
    const s = await setup();
    await s.show([FOUR, TEN, BARE]);
    expect(s.prop('selectable')).toBe(true);
    s.table().vm.$emit('update:selected', ['t10']);
    s.answerBy({ [PDF]: [200, FILE] });
    browserDownloads();
    await s.press();
    expect(s.asked()).toEqual([['t10']]);
  });

  it('selecting only tables without a QR leaves nothing to download', async () => {
    const s = await setup();
    await s.show([FOUR, BARE]);
    s.table().vm.$emit('update:selected', ['t12']);
    await flush();
    expect(s.enabled()).toBe(false);
  });

  it('a PDF the server could not make says why, and can be asked again', async () => {
    const s = await setup();
    await s.show([FOUR]);
    s.answer(503, { error: { code: 'base.pdf_unavailable', message: 'The PDF cannot be made right now. Try again later.' } });
    await s.press();
    expect(toastError).toHaveBeenCalledWith('The QR codes could not be downloaded: The PDF cannot be made right now. Try again later.');
    expect(s.enabled()).toBe(true);
  });

  it('whoever only sees the codes downloads them too', async () => {
    const s = await setup({ session: VIEWER });
    await s.show([FOUR]);
    expect(s.enabled()).toBe(true);
  });
});

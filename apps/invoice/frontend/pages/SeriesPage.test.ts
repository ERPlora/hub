// Invoicing → Series (INVOICE-F12, F13; the old `erp-invoice-settings`): the live `invoice.series.list` in a
// server-side DataTable — Code («FACT · 2026», with its year), Name, Type, Prefix, Format (as the first number
// it gives), Current no., Active and Default —, this year's first, search «Search code, name…». «+» opens «New
// numbering series» and «Edit» (or the row) «Edit series <code>», for whoever keeps the series; anyone else only
// looks. Every state of the screen.
import { EmptyState } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { liveTable } from '../__tests__/live-table';
import { answerIssuer, EMPLOYEE, errorFrame, flush, type MountOptions, mountInvoice } from '../__tests__/mount-invoice';
import { expectAnAdministratorToSetUpTheIssuer, expectIssuerSaidNoMore, expectIssuerToSetUp } from '../__tests__/issuer-notice';
import SeriesFormModal from '../components/SeriesFormModal.vue';
import { NUMBER_FORMATS } from '../lib/numberFormats';
import type { SeriesOut } from '../operations/series';
import SeriesPage from './SeriesPage.vue';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutPhone, layOutTables } from '../../../../frontend/testing/table-box';

const OP = 'invoice.series.list';

const series = (code: string, over: Partial<SeriesOut> = {}): SeriesOut => ({
  id: code,
  code,
  name: code,
  display_name: code,
  invoice_type: 'F1',
  year: 2026,
  prefix: code,
  format: '',
  current_number: 0,
  next_number: `${code}-2026-000001`,
  format_locked: false,
  is_active: true,
  is_default: false,
  ...over,
});

const PAGE = {
  rows: [series('FACT', { display_name: 'Invoices', current_number: 12, is_default: true }), series('TICKET', { invoice_type: 'F2', display_name: 'POS tickets', format: 'T{year}-{seq:05d}', is_active: false })],
  total: 2,
  limit: 50,
  offset: 0,
};

async function setup(options: MountOptions = {}) {
  const m = await mountInvoice(SeriesPage, { path: '/invoice/series', ...options });
  const call = await m.live();
  const list = liveTable(m, 'invoice-series-row');
  const show = (page: unknown) => m.result(OP, page);
  return { ...m, ...list, call, show };
}

describe('SeriesPage', () => {
  it('follows invoice.series.list, this year’s first', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ sort: 'year', dir: 'desc', limit: 50, offset: 0 }]);
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Invoicing');
  });

  it('paints its eight columns, the code with its year naming each series', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.prop<Array<{ key: string; label: string }>>('columns').map((c) => [c.key, c.label])).toEqual([
      ['code', 'Code'],
      ['name', 'Name'],
      ['invoice_type', 'Type'],
      ['prefix', 'Prefix'],
      ['format', 'Format'],
      ['current_number', 'Current no.'],
      ['is_active', 'Active'],
      ['is_default', 'Default'],
    ]);
    expect(rowCells(s.wrapper, 'FACT')).toEqual(['FACT · 2026', 'Invoices', 'Invoice (F1)', 'FACT', 'FACT-2026-000001', '12', 'Yes', 'Yes']);
    expect(rowCells(s.wrapper, 'TICKET')).toEqual(['TICKET · 2026', 'POS tickets', 'Ticket (F2)', 'TICKET', 'T2026-00001', '0', 'No', '—']);
    expect(s.wrapper.find('[aria-label="Edit: FACT · 2026"]').exists()).toBe(true);
    expect(s.prop('searchPlaceholder')).toBe('Search code, name…');
  });

  it.each(['en', 'es'] as const)('says each format as the number its list gives when it is chosen, never as it is stored, in %s', async (locale) => {
    const s = await setup({ locale });
    const formats = [...NUMBER_FORMATS, '{prefix}-{year}-{seq:06d}', 'VFT{year}-A-{seq:04d}', '{code}.{year}.{seq}'];
    const rows = formats.map((format, i) => series(`ZZ${i}`, { prefix: 'ZEV', format }));
    await s.show({ rows, total: rows.length, limit: 50, offset: 0 });
    const column = s.prop<Array<{ key: string }>>('columns').findIndex((c) => c.key === 'format');
    expect(rows.map((row) => rowCells(s.wrapper, row.code)[column])).toEqual([
      'ZEV-2026-000001',
      'ZEV-2026-0001',
      'ZEV/2026/0001',
      'ZEV20260001',
      'ZEV-2026-000001',
      'VFT2026-A-0001',
      'ZZ6.2026.1',
    ]);
    expect(s.wrapper.text()).not.toMatch(/[{}]/);
  });

  describe('a narrower list', () => {
    afterEach(() => vi.restoreAllMocks());

    it('on a tablet, gives up the format and the prefix, and keeps what tells the series apart', async () => {
      layOutTables(786);
      const s = await setup();
      await s.show(PAGE);
      expect(columnHeaders(s.wrapper)).toEqual(['Code', 'Name', 'Type', 'Current no.', 'Active', 'Default']);
      expect(await openRow(s.wrapper, 'TICKET')).toEqual({ Prefix: 'TICKET', Format: 'T2026-00001' });
    });

    it('on a phone, keeps its name beside the code', async () => {
      layOutPhone();
      const s = await setup();
      await s.show(PAGE);
      expect(columnHeaders(s.wrapper)).toEqual(['Code', 'Name']);
    });
  });

  it('«+» opens «New numbering series»; «Edit» or the row opens that series', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.find('invoice-series-add').trigger('click');
    await flush();
    expect([s.wrapper.findComponent(SeriesFormModal).props('open'), s.wrapper.findComponent(SeriesFormModal).props('series')]).toEqual([true, null]);
    s.wrapper.findComponent(SeriesFormModal).vm.$emit('update:open', false);
    await flush();
    await s.emit('action', { actionId: 'edit', row: PAGE.rows[1] });
    expect(s.wrapper.findComponent(SeriesFormModal).props('series')).toEqual(PAGE.rows[1]);
    await s.emit('rowClick', PAGE.rows[0]);
    expect(s.wrapper.findComponent(SeriesFormModal).props('series')).toEqual(PAGE.rows[0]);
  });

  it('whoever does not keep the series only looks', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show(PAGE);
    expect([s.prop('addable'), s.prop('actions'), s.prop('rowClickable')]).toEqual([false, [], false]);
    expect(s.wrapper.findComponent(SeriesFormModal).exists()).toBe(false);
  });

  // INVOICE-F21: without an issuer the hub says ONCE that nothing can be invoiced — base's «Todavía no puedes facturar»
  // in the action center — never a notice of Invoicing's own on the screen saying the same.
  it('without an issuer, says once that nothing can be invoiced, with «Configurar» to the issuer, and nothing once it is set', async () => {
    const s = await setup({ platformNotice: true, locale: 'es' });
    await answerIssuer(s, false, { locale: 'es' });
    expectIssuerToSetUp(s);
    await answerIssuer(s, true, { locale: 'es', rev: 2 });
    expectIssuerSaidNoMore(s);
  });

  it('to whoever may not change the issuer, says once that an administrator has to, with no «Configurar»', async () => {
    const s = await setup({ platformNotice: true, locale: 'es', session: EMPLOYEE });
    await answerIssuer(s, false, { locale: 'es', actionable: false });
    expectAnAdministratorToSetUpTheIssuer(s);
  });

  it('empty, it says the series are born with the first sale; an error says it with Retry', async () => {
    const s = await setup();
    await s.show({ rows: [], total: 0, limit: 50, offset: 0 });
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe(
      'No series yet. They are created on their own with your first sale; create one only to change the prefix or continue another system’s numbering.',
    );
    const failing = await setup();
    failing.call.push(errorFrame(failing.subId(OP), 'invoice.boom'));
    await flush();
    expect(failing.prop('error')).toBe('msg invoice.boom');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(PAGE);
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual(['Código', 'Nombre', 'Tipo', 'Prefijo', 'Formato', 'Nº actual', 'Activa', 'Predet.']);
    expect(s.prop('searchPlaceholder')).toBe('Buscar código, nombre…');
  });
});

describe('SeriesPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});

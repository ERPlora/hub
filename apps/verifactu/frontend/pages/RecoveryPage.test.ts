// VeriFactu → Recovery (VERIFACTU-F26–F29; the old `erp-verifactu-recovery`): «Chain recovery» with the «Issuer tax
// ID» (Invoicing's), «Chain integrity» with the last verdict, «Validate chain», «Query AEAT», «Recover chain from
// AEAT» (asks first), «Latest records at the AEAT» and «Continue chain manually (migration)» (a 64-hex fingerprint,
// asks first). Without a tax ID the buttons are off; each is shown to whoever may use it. «Latest records at the AEAT»
// is a server-side DataTable, as the old one: search «Search invoice or CSV…», sort on every column and
// the funnel's State and Date filters.
import { DataTable, EmptyState, InlineFeedback } from '@erplora/ui/components';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { pick } from '../../../../base/frontend/__tests__/date-time-fields';
import { narrowPage } from '../../../../base/frontend/__tests__/narrow-page';
import { click, EMPLOYEE, flush, ionValue, MANAGER, type MountOptions, mountVerifactu } from '../__tests__/mount-verifactu';
import { plain } from '../lib/format';
import type { ChainStatusOut } from '../operations/chains';
import type { ConfigOut } from '../operations-config';
import RecoveryPage from './RecoveryPage.vue';
import { layOutPhone } from '../../../../frontend/testing/table-box';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));
beforeEach(() => mocks.confirm.mockReset());
vi.mock('@erplora/ui/shell', (actual) => import('../../../../base/frontend/__tests__/narrow-page').then((m) => m.shellWithNarrowPage(actual)));
afterEach(() => {
  narrowPage.value = false;
});

const CONFIG = { environment: 'testing', issuer_nif: 'B12345674', issuer_name: 'Peluquería Ana SL' } as unknown as ConfigOut;
const CHAIN = (valid: boolean | null, first: number | null = null): ChainStatusOut => ({
  issuer_nif: 'B12345674',
  environment: 'testing',
  chains: [
    {
      issuer_nif: 'B12345674',
      environment: 'testing',
      sequence: 3,
      last_number: 'TICKET-2026-000003',
      last_issue_date: '2026-10-14',
      last_fingerprint: 'A'.repeat(64),
      anchored_at: null,
      anchor_source: '',
      validated_at: valid === null ? null : '2026-10-14T10:00:00Z',
      valid,
      total: 3,
      first_invalid_sequence: first,
    },
  ],
});
const AEAT = {
  rows: [
    {
      id: 'a1',
      issuer_nif: 'B12345674',
      environment: 'testing',
      invoice_number: 'TICKET-2026-000003',
      issue_date: '2026-10-14',
      fingerprint: 'A'.repeat(64),
      state: 'Correcto',
      csv: 'A-1',
      generated_on: '2026-10-14T10:00:00Z',
      queried_at: '2026-10-14T11:00:00Z',
    },
  ],
  total: 1,
  limit: 50,
  offset: 0,
};

const AEAT_OP = 'verifactu.aeat_record.list';

async function setup(chain: ChainStatusOut = CHAIN(null), options: MountOptions = {}) {
  const m = await mountVerifactu(RecoveryPage, { path: '/verifactu/recovery', ...options });
  await m.live();
  await m.result('verifactu.config.get', CONFIG);
  await m.reopen();
  await m.result('verifactu.chain.status', chain);
  await m.result(AEAT_OP, AEAT);
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  async function emit(name: string, ...args: unknown[]) {
    table().vm.$emit(name, ...args);
    await flush();
  }
  return { ...m, table, emit };
}

describe('RecoveryPage', () => {
  it('fills the issuer’s tax ID and says the chain was not validated yet', async () => {
    const s = await setup();
    expect((s.find('verifactu-recovery-nif').element as unknown as { value: string }).value).toBe('B12345674');
    expect(s.params('verifactu.chain.status')).toEqual([{ issuer_nif: 'B12345674' }]);
    expect(s.find('verifactu-recovery-integrity').text()).toContain('Not validated yet');
  });

  it('says whether the fingerprint chain is intact or broken', async () => {
    expect((await setup(CHAIN(true))).find('verifactu-recovery-integrity').text()).toContain('Fingerprint chain intact ✓');
    expect((await setup(CHAIN(false, 2))).find('verifactu-recovery-integrity').text()).toContain('BROKEN ✗ at sequence 2');
  });

  // hub#1147: when it was checked says one record in the singular and several in the plural, never «record(s)».
  it.each([
    { locale: 'en' as const, total: 1, said: '1 record checked on' },
    { locale: 'en' as const, total: 3, said: '3 records checked on' },
    { locale: 'es' as const, total: 1, said: '1 registro comprobado el' },
    { locale: 'es' as const, total: 3, said: '3 registros comprobados el' },
  ])('a chain of $total checked ($locale): «$said …»', async ({ locale, total, said }) => {
    const chain = CHAIN(true);
    const s = await setup({ ...chain, chains: [{ ...chain.chains[0], total }] }, { locale });
    expect(s.find('verifactu-recovery-integrity').text()).toContain(said);
  });

  it('«Validate chain» validates the issuer’s chain', async () => {
    const s = await setup();
    s.answer(200, { issuer_nif: 'B12345674', environment: 'testing', valid: true, total: 3, first_invalid_sequence: null });
    await click(s.find('verifactu-recovery-validate').element);
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/verifactu/chain/validate', query: {}, body: { issuer_nif: 'B12345674' } }]);
    expect(s.find('verifactu-recovery-result').text()).toBe('Operation completed.');
  });

  it('paints the latest records at the AEAT in a server-side table, the last generated first', async () => {
    const s = await setup();
    expect(s.params(AEAT_OP)).toEqual([{ sort: 'generated_on', dir: 'desc', limit: 50, offset: 0 }]);
    expect(s.table().props()).toMatchObject({ serverSide: true, searchable: true, testid: 'verifactu-recovery-aeat', pageSize: 50, total: 1 });
    expect((s.table().props() as Record<string, unknown>).searchPlaceholder).toBe('Search invoice or CSV…');
    expect(((s.table().props() as Record<string, unknown>).columns as Array<{ label: string }>).map((c) => c.label)).toEqual([
      'Invoice',
      'Date',
      'Fingerprint',
      'Status',
      'CSV',
      'Queried on',
    ]);
    expect(rowCells(s.wrapper, 'a1').slice(0, 5).map(plain)).toEqual(['TICKET-2026-000003', '10/14/2026', 'AAAAAAAAAA…AAAAAAAAAA', 'Registered', 'A-1']);
  });

  it('on a phone keeps the invoice and its status at the AEAT; the date, the fingerprint, the CSV and when it was queried wait under the row', async () => {
    layOutPhone();
    const s = await setup();
    expect(columnHeaders(s.wrapper)).toEqual(['Invoice', 'Status']);
    expect(Object.keys(await openRow(s.wrapper, 'a1'))).toEqual(['Date', 'Fingerprint', 'CSV', 'Queried on']);
  });

  it('searches, sorts and filters the AEAT records on the server', async () => {
    const s = await setup();
    await s.emit('update:search', 'A-1');
    await s.emit('sort-change', { sort: 'issue_date', dir: 'asc' });
    await s.emit('update:filters', { state: 'Anulado', issue_date_from: '2026-10-01' });
    await s.reopen();
    expect(s.params(AEAT_OP)).toEqual([
      { search: 'A-1', state: 'Anulado', issue_date_from: '2026-10-01', sort: 'issue_date', dir: 'asc', limit: 50, offset: 0 },
    ]);
    const state = ((s.table().props() as Record<string, unknown>).columns as Array<{ key: string; filter?: { options?: { value: string; label: string }[] } }>).find(
      (c) => c.key === 'state',
    );
    expect(state?.filter?.options).toEqual([
      { value: 'Correcto', label: 'Registered' },
      { value: 'AceptadoConErrores', label: 'Accepted with errors' },
      { value: 'Anulado', label: 'Cancelled' },
    ]);
  });

  it('says there is no AEAT data yet, or no results with a search', async () => {
    const s = await setup();
    await s.result(AEAT_OP, { rows: [], total: 0, limit: 50, offset: 0 });
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No AEAT data. Press “Query AEAT”.');
    await s.emit('update:search', 'nope');
    await s.reopen();
    await s.result(AEAT_OP, { rows: [], total: 0, limit: 50, offset: 0 });
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No results');
  });

  it('«Recover chain from AEAT» asks first, and a refusal is said', async () => {
    const s = await setup();
    mocks.confirm.mockResolvedValue(true);
    s.answer(409, { error: { code: 'verifactu.gateway_unavailable', message: 'It cannot be sent now.' } });
    await click(s.find('verifactu-recovery-recover').element);
    expect(mocks.confirm.mock.calls[0][0].title).toBe('Recover the chain from the AEAT');
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/verifactu/chain/recover_from_aeat', query: {}, body: { issuer_nif: 'B12345674' } }]);
    expect(s.find('verifactu-recovery-result').text()).toBe('It cannot be sent now.');
  });

  /** The migration's fields filled with `fingerprint`, invoice OLD-1 and 1 October 2026, ready to press. */
  async function migration(fingerprint: string) {
    const s = await setup();
    const hash = () => s.find('verifactu-recovery-hash').element as unknown as { errorText?: string } & Element;
    /** A person types the fingerprint: the native `input` bubbles out of the field, then Ionic's `ionInput`. */
    async function typeHash(text: string): Promise<void> {
      hash().dispatchEvent(new Event('input', { bubbles: true }));
      await ionValue(hash(), text, 'ionInput');
    }
    await typeHash(fingerprint);
    await ionValue(s.find('verifactu-recovery-invoice').element, 'OLD-1', 'ionInput');
    await pick(s.find('verifactu-recovery-date').element as HTMLElement, '2026-10-01');
    const press = () => click(s.find('verifactu-recovery-manual').element);
    const anchors = () => s.sent().filter((call) => call.path === '/api/verifactu/chain/recover_manual');
    return { ...s, hash, typeHash, press, anchors };
  }

  it('says a fingerprint that is not 64 hex under its own field, not above the page, and neither asks nor sends', async () => {
    const s = await migration('abc123');
    await s.press();
    expect(s.hash().errorText).toBe('The fingerprint must be 64 hexadecimal characters');
    expect(s.hash().classList.contains('ion-invalid')).toBe(true);
    expect([s.find('verifactu-recovery-result').exists(), s.find('verifactu-recovery-manual-result').exists()]).toEqual([false, false]);
    expect(mocks.confirm).not.toHaveBeenCalled();
    expect(s.anchors()).toEqual([]);
  });

  it('takes the fingerprint’s reason away as soon as it is corrected, and says it again when the same mistake is pressed', async () => {
    const s = await migration('abc123');
    await s.press();
    await s.typeHash('ab'.repeat(32));
    expect(s.hash().errorText ?? '').toBe('');
    expect(s.hash().classList.contains('ion-invalid')).toBe(false);
    await s.typeHash('abc123');
    await s.press();
    expect([s.hash().errorText, s.anchors()]).toEqual(['The fingerprint must be 64 hexadecimal characters', []]);
  });

  it('says the fingerprint’s reason in Spanish under the field', async () => {
    const s = await setup(CHAIN(null), { locale: 'es' });
    const hash = s.find('verifactu-recovery-hash').element as unknown as { errorText?: string };
    await ionValue(s.find('verifactu-recovery-hash').element, 'abc123', 'ionInput');
    await ionValue(s.find('verifactu-recovery-invoice').element, 'OLD-1', 'ionInput');
    await pick(s.find('verifactu-recovery-date').element as HTMLElement, '2026-10-01');
    await click(s.find('verifactu-recovery-manual').element);
    expect(hash.errorText).toBe('La huella debe tener 64 caracteres hexadecimales');
  });

  it('says what is missing under each field on the press, neither asking nor sending, and each goes when filled in (hub#4085)', async () => {
    const s = await setup();
    const testids = ['hash', 'invoice', 'date'].map((name) => `verifactu-recovery-${name}`);
    const said = () => testids.map((testid) => (s.find(testid).element as unknown as { errorText?: string }).errorText ?? '');
    const button = s.find('verifactu-recovery-manual').element as HTMLElement & { disabled?: boolean };
    expect(button.disabled).toBe(false);
    await click(button);
    expect(said()).toEqual(['The fingerprint must be 64 hexadecimal characters', 'Fill in this field.', 'Fill in this field.']);
    expect(mocks.confirm).not.toHaveBeenCalled();
    await ionValue(s.find('verifactu-recovery-invoice').element, 'OLD-1', 'ionInput');
    await pick(s.find('verifactu-recovery-date').element as HTMLElement, '2026-10-01');
    expect(said()).toEqual(['The fingerprint must be 64 hexadecimal characters', '', '']);
    expect(s.sent().filter((call) => call.path === '/api/verifactu/chain/recover_manual')).toEqual([]);
  });

  it('lays the three migration fields in a row on a wide page and one under another on a narrow one', async () => {
    const stacked = async () => (await setup()).wrapper.find('.verifactu-recovery__manual').classes().includes('verifactu-recovery__manual--narrow');
    expect(await stacked()).toBe(false);
    // A phone, or a tablet beside the docked assistant: the page's width decides, not the window's.
    narrowPage.value = true;
    expect(await stacked()).toBe(true);
  });

  it('a manual anchor needs a 64-hex fingerprint, then asks and continues the chain', async () => {
    const s = await setup();
    await ionValue(s.find('verifactu-recovery-hash').element, 'xyz', 'ionInput');
    await ionValue(s.find('verifactu-recovery-invoice').element, 'OLD-1', 'ionInput');
    const day = s.find('verifactu-recovery-date').element as HTMLElement & { readonly?: boolean; required?: boolean; value?: string };
    // The invoice's day is the app's own calendar (never the device's), and the anchor needs it.
    expect([day.readonly, day.required]).toEqual([true, true]);
    await pick(day, '2026-10-01');
    expect(day.value).toBe('10/01/2026');
    await click(s.find('verifactu-recovery-manual').element);
    expect((s.find('verifactu-recovery-hash').element as unknown as { errorText?: string }).errorText).toBe(
      'The fingerprint must be 64 hexadecimal characters',
    );
    expect(mocks.confirm).not.toHaveBeenCalled();
    await ionValue(s.find('verifactu-recovery-hash').element, 'ab'.repeat(32), 'ionInput');
    mocks.confirm.mockResolvedValue(true);
    s.answer(200, { issuer_nif: 'B12345674', environment: 'testing', sequence: 0, invoice_number: 'OLD-1', fingerprint: 'AB'.repeat(32), found: 0 });
    await click(s.find('verifactu-recovery-manual').element);
    expect(s.sent().at(-1)).toEqual({
      method: 'POST',
      path: '/api/verifactu/chain/recover_manual',
      query: {},
      body: { issuer_nif: 'B12345674', fingerprint: 'ab'.repeat(32), invoice_number: 'OLD-1', issue_date: '2026-10-01' },
    });
  });

  /** The notice `testid`, which has to come into view: the button pressed may be far from where the page was looking. */
  function answerOf(s: Awaited<ReturnType<typeof setup>>, testid: string) {
    const notice = s.wrapper.findAllComponents(InlineFeedback).find((found) => found.attributes('data-testid') === testid);
    return { text: notice?.text(), answers: notice?.props('answers'), element: notice?.element as Element | undefined };
  }
  const above = (notice: Element | undefined, button: Element): boolean =>
    !!notice && notice.closest('section') === button.closest('section') && !!(button.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_PRECEDING);

  it('says why «Continue from this fingerprint» was refused right above it, brought into view, and not at the top', async () => {
    const s = await migration('ab'.repeat(32));
    mocks.confirm.mockResolvedValue(true);
    s.answer(409, { error: { code: 'verifactu.pending_in_chain', message: 'The pending records of this chain have to go out first.' } });
    await s.press();
    const said = answerOf(s, 'verifactu-recovery-manual-result');
    expect([said.text, said.answers]).toEqual(['The pending records of this chain have to go out first.', true]);
    expect(above(said.element, s.find('verifactu-recovery-manual').element)).toBe(true);
    expect(s.find('verifactu-recovery-result').exists()).toBe(false);
  });

  it('says what the chain’s buttons did right above them, brought into view, and takes away the other block’s answer', async () => {
    const s = await migration('ab'.repeat(32));
    mocks.confirm.mockResolvedValue(true);
    s.answer(200, { issuer_nif: 'B12345674', environment: 'testing', sequence: 0, invoice_number: 'OLD-1', fingerprint: 'AB'.repeat(32), found: 0 });
    await s.press();
    expect(answerOf(s, 'verifactu-recovery-manual-result').text).toBe('Operation completed.');
    s.answer(200, { issuer_nif: 'B12345674', environment: 'testing', valid: true, total: 3, first_invalid_sequence: null });
    await click(s.find('verifactu-recovery-validate').element);
    const said = answerOf(s, 'verifactu-recovery-result');
    expect([said.text, said.answers]).toEqual(['Operation completed.', true]);
    expect(above(said.element, s.find('verifactu-recovery-validate').element)).toBe(true);
    expect(s.find('verifactu-recovery-manual-result').exists()).toBe(false);
  });

  it.each([
    ['manager', MANAGER],
    ['employee', EMPLOYEE],
  ])('the %s validates and queries but does not recover', async (_, session) => {
    const s = await setup(CHAIN(null), { session });
    expect(s.find('verifactu-recovery-validate').exists()).toBe(true);
    expect(s.find('verifactu-recovery-query').exists()).toBe(true);
    expect(s.find('verifactu-recovery-recover').exists()).toBe(false);
    expect(s.find('verifactu-recovery-manual').exists()).toBe(false);
  });
});

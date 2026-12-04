import { describe, expect, it } from 'vitest';

import { customerRow, DETAIL } from '../../../customer/frontend/__tests__/fixtures';
import { snapshotOf } from '../../../customer/frontend/components/CustomerSearch.vue';
import { ACCOUNTANT, mountComposable, OWNER, page } from '../__tests__/mount-invoice';
import type { WantedCustomer } from '../lib/customerMatch';
import { useCustomerMatch } from './useCustomerMatch';

const LIST = '/api/customer/customers';
const CARD = '/api/customer/customers/detail';
const WEDDINGS = customerRow('c1', 'Marta Ríos', { company_name: 'Bodas Mar SL', tax_id: 'B12345678' });
const NAMESAKE = customerRow('c2', 'Bodas Mar SL', { tax_id: '' });
const WEDDINGS_CARD = { ...DETAIL, id: 'c1', name: 'Marta Ríos', company_name: 'Bodas Mar SL', tax_id: 'B12345678' };

type Rows = ReturnType<typeof customerRow>[];

/** The match, with Customers answering its list by what is searched and its card by id; `down`, every read fails. */
async function setup(found: Record<string, Rows>, options: { session?: typeof OWNER; down?: boolean } = {}) {
  let match!: ReturnType<typeof useCustomerMatch>;
  const m = await mountComposable(() => {
    match = useCustomerMatch();
  }, { session: options.session });
  m.net.onApi(({ url }) => {
    if (options.down) return Response.json({ error: { code: 'app_inactive', message: 'Off.' } }, { status: 409 });
    const { pathname, searchParams } = new URL(url, 'http://a.localhost');
    if (pathname === CARD) return Response.json({ ...WEDDINGS_CARD, id: searchParams.get('id') });
    return Response.json(page(found[searchParams.get('search') ?? ''] ?? []));
  });
  const reads = () => m.sent().map((call) => (call.path === LIST ? `list ${call.query.search}` : `card ${call.query.id}`));
  return { find: (wanted: WantedCustomer) => match.find(wanted), reads };
}

describe('useCustomerMatch', () => {
  it('picks the only card with the document’s tax ID, read whole as the customer search takes it', async () => {
    const s = await setup({ B12345678: [WEDDINGS] });
    expect(await s.find({ name: 'Bodas Mar, S.L.', taxId: 'B-12345678' })).toEqual(snapshotOf(WEDDINGS_CARD, 'en'));
    expect(s.reads()).toEqual(['list B12345678', 'card c1']);
  });

  it('looks by the name when no card has the tax ID', async () => {
    const s = await setup({ B12345678: [], 'Bodas Mar SL': [NAMESAKE] });
    expect((await s.find({ name: 'Bodas Mar SL', taxId: 'B12345678' }))?.customer_id).toBe('c2');
    expect(s.reads()).toEqual(['list B12345678', 'list Bodas Mar SL', 'card c2']);
  });

  it('picks none when two cards fit, and reads no card', async () => {
    const s = await setup({ 'Bodas Mar SL': [WEDDINGS, NAMESAKE] });
    expect(await s.find({ name: 'Bodas Mar SL', taxId: '' })).toBeNull();
    expect(s.reads()).toEqual(['list Bodas Mar SL']);
  });

  it('picks none when no card fits, nor when the search only finds names that hold it', async () => {
    const s = await setup({ Bodas: [WEDDINGS, NAMESAKE] });
    expect(await s.find({ name: 'Bodas', taxId: '' })).toBeNull();
    expect(s.reads()).toEqual(['list Bodas']);
  });

  it('asks Customers nothing for whoever does not see customers, and picks none when Customers cannot be read', async () => {
    const blind = await setup({ B12345678: [WEDDINGS] }, { session: ACCOUNTANT });
    expect(await blind.find({ name: 'Bodas Mar SL', taxId: 'B12345678' })).toBeNull();
    expect(blind.reads()).toEqual([]);
    const off = await setup({}, { down: true });
    expect(await off.find({ name: 'Bodas Mar SL', taxId: 'B12345678' })).toBeNull();
  });
});

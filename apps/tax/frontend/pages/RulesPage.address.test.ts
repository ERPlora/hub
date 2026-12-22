// The Status of the rules' list is in the address with what the table keeps there.
import { expect, it } from 'vitest';

import { flush, mountTax, page } from '../__tests__/mount-tax';
import RulesPage from './RulesPage.vue';

const OP = 'tax.rule.list';

async function at(path: string, total = 0) {
  const m = await mountTax(RulesPage, { path });
  await m.live();
  const asked = m.params(OP);
  await m.result(OP, { ...page([]), total });
  return { ...m, asked };
}

it('the status goes to the address and starts from the first page', async () => {
  const s = await at('/tax/rules?tax_type=vat&page=2', 120);
  s.find('tax-rules-status').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'all' } }));
  await flush();
  expect(s.router.currentRoute.value.query).toEqual({ tax_type: 'vat', status: 'all' });
});

it('a reload or a link opens the list with it', async () => {
  const s = await at('/tax/rules?tax_type=vat&status=all');
  expect((s.find('tax-rules-status').element as HTMLElement & { value?: unknown }).value).toBe('all');
  expect(s.asked).toEqual([{ tax_type: 'vat', status: 'all', sort: 'tax_category_key', dir: 'asc', limit: 50, offset: 0 }]);
});

it('the status alone narrows the list: an empty one says there is nothing for it, not that there are no rules', async () => {
  const s = await at('/tax/rules?status=inactive');
  expect(s.find('tax-rules-empty').text()).toContain('No results');
});

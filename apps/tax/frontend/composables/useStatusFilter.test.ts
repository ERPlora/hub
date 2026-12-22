// The Status of Categories and Rules: in the address as `status`, and «Active» is a clean address.
import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import { defineComponent, h, type Ref } from 'vue';

import { browserAt } from '../../../../base/frontend/__tests__/browser-history';
import { useStatusFilter } from './useStatusFilter';

it.each([
  ['/tax/categories', 'active'],
  ['/tax/categories?status=inactive', 'inactive'],
  ['/tax/rules?status=all', 'all'],
])('%s shows %s', async (address, expected) => {
  const { router } = await browserAt(address);
  let status!: Ref<string>;
  mount(defineComponent({ setup: () => ((status = useStatusFilter()), () => h('div')) }), { global: { plugins: [router] } });
  expect(status.value).toBe(expected);
});

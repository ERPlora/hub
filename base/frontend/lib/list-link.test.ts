import { describe, expect, it } from 'vitest';
import { ref } from 'vue';

import { listLink } from './list-link';

describe('listLink', () => {
  it('links a table to a list read its own way: the operation with its parameters as they are now', () => {
    const status = ref('');
    const link = listLink('demo.item.list', () => ({ ...(status.value ? { status: status.value } : {}), sort: 'name', descending: false }));
    expect(link.listQuery.value).toEqual({ operation: 'demo.item.list', params: { sort: 'name', descending: false } });
    status.value = 'done';
    expect(link.listQuery.value).toEqual({ operation: 'demo.item.list', params: { status: 'done', sort: 'name', descending: false } });
  });
});

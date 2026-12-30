// The index of operations the assistant of the browser reads: a line per app that is on, its operations by entity.
import { describe, expect, it } from 'vitest';

import { OPERATION_ROUTES } from '../../../frontend/generated/operation-routes';
import { operationIndex, operationsOf } from './assistant-index';

const ROUTES = {
  'customer.customer.list': { method: 'get', path: '/api/customers' },
  'customer.group.list': { method: 'get', path: '/api/groups' },
  'customer.customer.update': { method: 'patch', path: '/api/customers/{id}' },
  'sale.sale.create': { method: 'post', path: '/api/sales' },
  'base.file.delete': { method: 'delete', path: '/api/files/{id}' },
} as const;

describe('the index of operations', () => {
  it('has a line per app that is on, and always the platform, with «!» on what writes', () => {
    const operations = operationsOf(ROUTES, ['customer']);
    expect(operationIndex(operations)).toBe('base: file(delete!)\ncustomer: customer(list, update!); group(list)');
  });

  it('tells each operation as a read or a write', () => {
    expect(operationsOf(ROUTES, ['sale'])).toEqual([
      { name: 'base.file.delete', kind: 'command', risk: null },
      { name: 'sale.sale.create', kind: 'command', risk: null },
    ]);
  });

  it("fits in what erplora.com takes with every app of the Hub on", () => {
    const every = [...new Set(Object.keys(OPERATION_ROUTES).map((name) => name.split('.')[0]))];
    expect(operationIndex(operationsOf(OPERATION_ROUTES, every)).length).toBeLessThanOrEqual(30_000);
  });
});

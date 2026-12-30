// The index of operations the assistant of the browser reads: a line per app that is on, its operations by entity.
import { describe, expect, it } from 'vitest';

import { operationIndex, operationNamed, operationsOf, screenIndex } from './assistant-index';

const ROUTES = {
  'customer.customer.list': { method: 'get', path: '/api/customers' },
  'customer.group.list': { method: 'get', path: '/api/groups' },
  'customer.customer.update': { method: 'patch', path: '/api/customers/{id}' },
  'sale.sale.create': { method: 'post', path: '/api/sales' },
  'base.file.delete': { method: 'delete', path: '/api/files/{id}' },
} as const;

/** Two apps share an entity, and an app is called as an entity of another. */
const INDEX = [
  'customer.customer.list',
  'customer.customer.update',
  'customer.group.list',
  'sale.line.void',
  'sale.sale.create',
  'schedule.override.list',
  'schedule.special_day.create',
  'schedule.special_day.list',
  'staff.group.list',
  'staff.schedule.list',
].map((name) => ({ name }));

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

  it('names an operation with or without the «!» the index puts on what writes', () => {
    expect(operationNamed('customer.customer.update!', INDEX)).toBe('customer.customer.update');
    expect(operationNamed('customer.customer.list', INDEX)).toBe('customer.customer.list');
  });

  it('names the only operation a name without its app or its entity may be', () => {
    expect(operationNamed('customer.list', INDEX)).toBe('customer.customer.list');
    expect(operationNamed('special_day.create!', INDEX)).toBe('schedule.special_day.create');
    expect(operationNamed('sale.create', INDEX)).toBe('sale.sale.create');
    expect(operationNamed('sale.void', INDEX)).toBe('sale.line.void');
  });

  it('lists the ones it may be when they are several, and never chooses', () => {
    expect(() => operationNamed('schedule.list', INDEX)).toThrow(
      'schedule.list" may be schedule.override.list, schedule.special_day.list, staff.schedule.list: nothing was done. Give the full name of one.',
    );
    expect(() => operationNamed('group.list', INDEX)).toThrow('may be customer.group.list, staff.group.list');
  });

  it('leaves as it is a name that may be none', () => {
    for (const name of ['customer.customer.nothing', 'nothing.list', 'list', 'toString']) expect(operationNamed(name, INDEX)).toBe(name);
  });
});

describe('the index of screens', () => {
  it('has a line per screen of the menu, with its route and its name', () => {
    const menu = [
      {
        id: 'reservation',
        label: 'Reservas',
        items: [
          { path: '/reservation/reservations', label: 'Reservas', icon: '' },
          { path: '/reservation/waitlist', label: 'Lista de espera', icon: '' },
        ],
      },
      { id: 'website', label: 'Página web', items: [{ path: '/website', label: 'Página web', icon: '' }] },
    ];
    expect(screenIndex(menu)).toBe(
      'Screens:\n/reservation/reservations — Reservas\n/reservation/waitlist — Lista de espera\n/website — Página web',
    );
  });

  it('is empty for who opens no app', () => {
    expect(screenIndex([])).toBe('');
  });
});

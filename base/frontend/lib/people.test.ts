import { describe, expect, it } from 'vitest';

import {
  badgeProblem,
  EMPLOYEES_TAB_HASH,
  EMPLOYEES_TABS,
  employeesTabOf,
  employeesTabsFor,
  roleKey,
  roleName,
} from './people';

describe('Employees tabs', () => {
  it('keeps its four tabs in order, each in the address (Personal without a hash)', () => {
    expect(EMPLOYEES_TABS).toEqual(['personal', 'roles', 'apikeys', 'approvals']);
    expect(EMPLOYEES_TAB_HASH).toEqual({ personal: '', roles: '#roles', apikeys: '#apikeys', approvals: '#approvals' });
  });

  it('gives API keys and Approvals only to who runs the business', () => {
    expect(employeesTabsFor(true)).toEqual(['personal', 'roles', 'apikeys', 'approvals']);
    expect(employeesTabsFor(false)).toEqual(['personal', 'roles']);
  });

  it('opens the tab of the address, and Personal for none, an unknown one or one this person does not have', () => {
    expect(employeesTabOf('#roles', false)).toBe('roles');
    expect(employeesTabOf('#apikeys', true)).toBe('apikeys');
    expect(employeesTabOf('#approvals', true)).toBe('approvals');
    expect(employeesTabOf('', true)).toBe('personal');
    expect(employeesTabOf('#nope', true)).toBe('personal');
    // A tab this person does not have opens Personal, never a blank page.
    expect(employeesTabOf('#approvals', false)).toBe('personal');
    expect(employeesTabOf('#apikeys', false)).toBe('personal');
  });
});

describe('The role of a person', () => {
  it('names each of erplora.com’s roles by its own key', () => {
    expect(roleKey('hub_owner')).toBe('base.people.roles.hub_owner');
    expect(roleKey('hub_employee')).toBe('base.people.roles.hub_employee');
    expect(roleKey('hub_accountant')).toBe('base.people.roles.hub_accountant');
  });

  it('names a role: one of erplora.com’s by its key, the business’s own by the name it gave it', () => {
    const t = (key: string) => `«${key}»`;
    expect(roleName({ key: 'hub_manager', label: 'Manager', origin: 'basic' }, t)).toBe('«base.people.roles.hub_manager»');
    expect(roleName({ key: '0199aaaa-0000-7000-8000-000000000001', label: 'Cajero', origin: 'own' }, t)).toBe('Cajero');
  });
});

describe('A badge', () => {
  it('takes 4 to 64 letters, digits, «-» and «_», trimmed', () => {
    expect(badgeProblem(' CARD-0003 ')).toBeNull();
    expect(badgeProblem('ab_9')).toBeNull();
    expect(badgeProblem('x'.repeat(64))).toBeNull();
  });

  it('says what is no badge before it is sent', () => {
    expect(badgeProblem('')).toBe('empty');
    expect(badgeProblem('   ')).toBe('empty');
    expect(badgeProblem('abc')).toBe('invalid');
    expect(badgeProblem('x'.repeat(65))).toBe('invalid');
    expect(badgeProblem('CARD 0003')).toBe('invalid');
    expect(badgeProblem('CARD/0003')).toBe('invalid');
  });
});

import type { SessionMe } from '@erplora/ui/shell';
import { afterEach, beforeEach, vi } from 'vitest';
import type { Component } from 'vue';
import type { Router } from 'vue-router';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { type Answers, memoryRouter, mountInShell, overBase } from '../../../../base/frontend/__tests__/mount-in-shell';
import type { BusinessOut } from '../../../../frontend/generated/operation-types/base';
import en from '../locale/en.json';
import es from '../locale/es.json';

export const OWNER: SessionMe = withMenu('expense', {
  user: { id: 'u1', label: 'Ana' },
  permissions: ['expense.view', 'expense.manage', 'expense.view_balance'],
  menu: [],
  apps: [],
  language: 'en',
});

export const ACCOUNTANT: SessionMe = withMenu('expense', {
  ...OWNER,
  permissions: ['expense.view', 'expense.view_balance'],
});

/** The owner with the bank, which only the owner and the administrator get. */
export const BANK_OWNER: SessionMe = withMenu('expense', {
  ...OWNER,
  permissions: [...OWNER.permissions, 'expense.view_bank', 'expense.manage_bank'],
});

/** Whoever also changes the settings of Expenses (an owner, an administrator or a manager). */
export const SETTINGS_MANAGER: SessionMe = withMenu('expense', {
  ...OWNER,
  permissions: [...OWNER.permissions, 'expense.manage_settings'],
});

/** Whoever sees the expenses but not the balance. */
export const VIEWER: SessionMe = withMenu('expense', {
  ...OWNER,
  permissions: ['expense.view'],
});

export function business(fields: Partial<BusinessOut> = {}): BusinessOut {
  return {
    name: 'Bar Plaza',
    country: 'ES',
    country_name: 'Spain',
    timezone: 'Europe/Madrid',
    language: 'es',
    language_name: 'Spanish',
    currency: 'EUR',
    currency_label: 'EUR · Euro',
    currency_decimals: 2,
    demo: false,
    settings_url: 'https://erplora.com/businesses/1/settings',
    logo_url: '',
    logo_print_url: '',
    ...fields,
  };
}

export interface MountOptions {
  props?: Record<string, unknown>;
  path?: string;
  locale?: 'en' | 'es';
  session?: SessionMe;
  stubs?: Record<string, Component | boolean>;
  answers?: Answers;
  router?: Router;
  /** More of what the shell provides (its list tools: `provideListTools`). */
  provide?: Record<symbol, unknown>;
  /** Mounted into this element of the document, where Ionic loads its elements and draws their native parts. */
  attachTo?: HTMLElement;
  /** What `base.business.get` answers in place of Bar Plaza (`business()`); `null`: it never answers. */
  business?: BusinessOut | null;
}

export async function mountExpense(component: Component, options: MountOptions = {}) {
  return mountInShell(component, options, {
    path: '/expense/dashboard',
    session: OWNER,
    messages: overBase(en, es),
    router: options.router ?? memoryRouter(),
    business: business(),
    inDocFrom: 'component',
    provide: options.provide,
  });
}

export * from '../../../../base/frontend/__tests__/mount-in-shell';

/** A day of December 2026, 11:00 in Madrid. The list opens on the month in course, so its tests run on this day
 *  whatever day they run. */
export const LIST_DAY = new Date('2026-12-15T10:00:00Z');

/** Runs each test of the calling suite on LIST_DAY, on fake timers (the clock alone unless `timers` says more). */
export function onListDay(timers: Parameters<typeof vi.useFakeTimers>[0] = { toFake: ['Date'] }): void {
  beforeEach(() => {
    vi.useFakeTimers(timers);
    vi.setSystemTime(LIST_DAY);
  });
  afterEach(() => {
    vi.useRealTimers();
  });
}

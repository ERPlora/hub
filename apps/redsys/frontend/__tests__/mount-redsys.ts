import type { SessionMe } from '@erplora/ui/shell';
import type { Component } from 'vue';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { business } from '../../../../base/frontend/__tests__/business';
import {
  type BusinessMountOptions,
  mountInShell,
  overBase,
} from '../../../../base/frontend/__tests__/mount-in-shell';
import saleEn from '../../../sale/frontend/locale/en.json';
import saleEs from '../../../sale/frontend/locale/es.json';
import en from '../locale/en.json';
import es from '../locale/es.json';

export const OWNER: SessionMe = withMenu('redsys', {
  user: { id: 'u1', label: 'Ana' },
  permissions: ['redsys.view_payment', 'redsys.change_payment', 'redsys.manage_settings'],
  menu: [],
  apps: [],
  language: 'en',
});

export const EMPLOYEE: SessionMe = withMenu('redsys', {
  ...OWNER,
  permissions: ['redsys.view_payment'],
});

/** `attachTo`: in the document, where Ionic draws its elements (their labels give text to a tree walker only). */
export async function mountRedsys(component: Component, options: BusinessMountOptions & { attachTo?: HTMLElement } = {}) {
  const mounted = await mountInShell(component, options, {
    path: '/redsys/payments',
    session: options.session ?? OWNER,
    messages: overBase({ ...saleEn, ...en }, { ...saleEs, ...es }),
    business: options.business ?? business(),
  });
  return mounted;
}

export * from '../../../../base/frontend/__tests__/mount-in-shell';

import { assistantMessages, configureAssistant } from '@erplora/ui/components';
import type { SessionMe } from '@erplora/ui/shell';
import type { Component } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

import { HUB_ASSISTANT } from '../../../../base/frontend/lib/assistant-hub';
import {
  memoryRouter,
  mountInShell,
  overBase,
  type BusinessMountOptions,
  type ShellMountOptions,
} from '../../../../base/frontend/__tests__/mount-in-shell';
import en from '../locale/en.json';
import es from '../locale/es.json';

configureAssistant(HUB_ASSISTANT);

export const MANAGER: SessionMe = {
  user: { id: 'u1', label: 'Ana' },
  permissions: ['base.view_home', 'base.own_business', 'reports.view', 'reports.manage'],
  menu: [],
  apps: [{ label: 'reports', state: 'on' }],
  language: 'en',
};

export const VIEWER: SessionMe = { ...MANAGER, permissions: ['base.view_home', 'reports.view'] };

/** `api`: how the API answers from before the mount, as a piece that calls it as it mounts needs. */
export async function mountReports(component: Component, options: BusinessMountOptions & Pick<ShellMountOptions, 'api'> = {}) {
  const router = memoryRouter();
  const handleNavigate = (location: RouteLocationRaw, action = 'push') =>
    action === 'replace' ? router.replace(location) : router.push(location);
  const mounted = await mountInShell(component, options, {
    path: '/reports/reports',
    session: MANAGER,
    messages: overBase({ ...assistantMessages.en, ...en }, { ...assistantMessages.es, ...es }),
    router,
    provide: { navManager: { handleNavigate, canGoBack: () => false, goBack: router.back, goForward: router.forward } },
  });
  return { ...mounted, result: mounted.resultOn };
}

export * from '../../../../base/frontend/__tests__/mount-in-shell';

// Test helper of the agent's components: `mountInShell` with its catalogues over base's, an owner and what each of the
// agent's operations answers.
import type { SessionMe } from '@erplora/ui/shell';
import type { Component } from 'vue';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { mountInShell, overBase, type ShellMountOptions } from '../../../../base/frontend/__tests__/mount-in-shell';
import en from '../locale/en.json';
import es from '../locale/es.json';
import type { AgentPlanOut, AssignmentOut, ProhibitionGroupOut } from '../../../../frontend/generated/operation-types/agent';

export const OWNER: SessionMe = withMenu('agent', {
  user: { id: 'u1', label: 'Ana' },
  permissions: ['base.view_home', 'base.own_business', 'agent.view', 'agent.manage'],
  menu: [],
  apps: [],
  language: 'en',
});

/** Sees where the agent works and may not change it. */
export const READER: SessionMe = { ...OWNER, permissions: ['base.view_home', 'agent.view'] };

export const WHATSAPP: AssignmentOut = {
  app: 'whatsapp_inbox',
  name: 'WhatsApp inbox',
  icon: 'ion:chatbubbles-outline',
  work: 'Answers your customers.',
  active: true,
  assigned: false,
};
export const AUTOMATIONS: AssignmentOut = {
  app: 'flow',
  name: 'Automations',
  icon: 'ion:sync-outline',
  work: 'Does the steps that need to think.',
  active: true,
  assigned: true,
};
export const PAID: AgentPlanOut = { included: true, replies_per_month: 1500, missing: null };
export const NEVER: ProhibitionGroupOut[] = [
  { key: 'money', title: 'Money', entries: [{ title: 'Charge', reason: 'Taking money needs a person.' }] },
  {
    key: 'data',
    title: 'Protected data',
    entries: [
      { title: 'Empty the business', reason: 'Only the owner does it.' },
      { title: 'Export a copy', reason: 'A person decides who gets it.' },
    ],
  },
];

export const mountAgent = (component: Component, options: ShellMountOptions = {}) =>
  mountInShell(component, options, { path: '/agent', session: OWNER, messages: overBase(en, es) });

export * from '../../../../base/frontend/__tests__/mount-in-shell';

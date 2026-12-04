// Test helper of the chat app's pages and components: `mountInShell` with the chat's words over the Email inbox's (whose
// window to connect an account the settings open) and base's.
import type { SessionMe } from '@erplora/ui/shell';
import type { Component } from 'vue';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { type BusinessMountOptions, mountInShell, overBase } from '../../../../base/frontend/__tests__/mount-in-shell';
import inboxEn from '../../../email_inbox/frontend/locale/en.json';
import inboxEs from '../../../email_inbox/frontend/locale/es.json';
import en from '../locale/en.json';
import es from '../locale/es.json';

export { business } from '../../../../base/frontend/__tests__/business';

/** Owner or admin: the chat's settings (apps.py `role_permissions`) and the inbox's, to connect an account. */
export const OWNER: SessionMe = withMenu('chat', {
  user: { id: '01a16000-0000-7000-8000-0000000000a1', label: 'Lucía' },
  permissions: ['chat.manage', 'chat.public', 'email_inbox.view', 'email_inbox.configure'],
  menu: [],
  apps: [],
  language: 'en',
});

/** A visitor of the public page: nobody signed in. */
export const VISITOR: SessionMe = { user: null, permissions: [], menu: [], apps: [], language: 'en' };

export const CHAT_MESSAGES = overBase({ ...inboxEn, ...en }, { ...inboxEs, ...es });

export async function mountChat(component: Component, options: BusinessMountOptions = {}) {
  return mountInShell(component, options, {
    path: '/chat/settings',
    session: OWNER,
    messages: CHAT_MESSAGES,
    inDocFrom: 'component',
  });
}

export * from '../../../../base/frontend/__tests__/mount-in-shell';

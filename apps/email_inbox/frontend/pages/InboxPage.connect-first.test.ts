// Email inbox › Inbox with no account (EMAIL_INBOX-F01): the first one is connected from the empty inbox. The inbox takes
// the empty screen's place while «Who sees it» is still up, and saving there, or its close button, closes the window.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { account, conversationPage, flush, mountInbox } from '../__tests__/mount-inbox';
import ConnectAccountModal from '../components/ConnectAccountModal.vue';
import InboxEmpty from '../components/InboxEmpty.vue';
import InboxLayout from '../components/InboxLayout.vue';
import InboxPage from './InboxPage.vue';

const ACCOUNTS = 'email_inbox.account.list';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

/** The empty inbox with «Connect an account» up, moved out of the page as Ionic does while it shows a window. */
async function connecting() {
  const m = await mountInbox(InboxPage, { attachTo: document.body, api: () => Response.json({ accounts: 1 }) });
  await m.live();
  await m.result(ACCOUNTS, { rows: [] });
  m.wrapper.findComponent(InboxEmpty).vm.$emit('connect');
  await flush();
  const modal = m.wrapper.findComponent(ConnectAccountModal);
  const element = modal.findComponent({ name: 'IonModal' }).element as HTMLElement;
  document.body.append(element);
  return { ...m, modal, element };
}

describe('InboxPage: the first account, connected from the empty inbox', () => {
  it('shows the inbox under the open window, which still closes', async () => {
    const m = await connecting();
    await m.result(ACCOUNTS, { rows: [account()] });
    await m.result('email_inbox.conversation.list', conversationPage([]));
    expect(m.wrapper.findComponent(InboxEmpty).exists()).toBe(false);
    expect(m.wrapper.findComponent(InboxLayout).element.isConnected).toBe(true);
    expect(m.modal.props('isOpen')).toBe(true);
    m.modal.vm.$emit('close');
    await flush();
    expect(m.modal.props('isOpen')).toBe(false);
  });
});

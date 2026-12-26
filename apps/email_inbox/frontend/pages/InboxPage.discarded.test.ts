// Email inbox › Inbox left with what was being written discarded (EMAIL_INBOX-F17): Ionic keeps the inbox mounted under
// the screen opened over it, and a link to what it had open (a notice of the device, the assistant) shows that same page
// again; the internal note left half written, or the new email that could not be kept, is gone by then.
import { describe, expect, it } from 'vitest';

import { itReleasesOnLeave, pageEnters, pageLeft } from '../../../../base/frontend/__tests__/page-view';
import { account, conversation, flush, mountInboxPage } from '../__tests__/mount-inbox';
import ComposePane from '../components/ComposePane.vue';
import ConversationPane from '../components/ConversationPane.vue';
import EmailComposer from '../components/EmailComposer.vue';
import EmailFields from '../components/EmailFields.vue';

describe('InboxPage: left with what was being written discarded', () => {
  itReleasesOnLeave(async () => {
    const m = await mountInboxPage({ path: '/email_inbox/inbox?conversation=c1' });
    await m.result('email_inbox.account.list', { rows: [account()] });
    await m.result('email_inbox.conversation.detail', conversation());
    const composer = () => m.wrapper.findComponent(EmailComposer);
    const change = async () => {
      composer().vm.$emit('update:note', 'Llamarla mañana');
      await flush();
    };
    return { ...m, change, shown: () => composer().props('note') };
  }, 'an internal note half written and discarded on the way out is gone when its conversation is opened again');

  itReleasesOnLeave(async () => {
    const m = await mountInboxPage({ path: '/email_inbox/inbox?compose=new' });
    await m.result('email_inbox.account.list', { rows: [account()] });
    const change = async () => {
      m.wrapper.findComponent(EmailFields).vm.$emit('update:subject', 'Pedido de enero');
      m.wrapper.findComponent(ComposePane).vm.$emit('dirty', true);
      await flush();
    };
    return { ...m, change, shown: () => m.wrapper.findComponent(EmailFields).props('subject') };
  }, 'a new email that could not be kept and was discarded on the way out is blank when it is opened again');

  it('left with nothing to ask about, keeps what is open as it was', async () => {
    const m = await mountInboxPage({ path: '/email_inbox/inbox?conversation=c1' });
    await m.result('email_inbox.account.list', { rows: [account()] });
    const open = m.wrapper.findComponent(ConversationPane).vm.$.uid;
    await m.router.push('/tax/settings');
    pageLeft(m.wrapper);
    await m.router.push('/email_inbox/inbox?conversation=c1');
    pageEnters(m.wrapper);
    await flush();
    expect(m.wrapper.findComponent(ConversationPane).vm.$.uid).toBe(open);
  });
});

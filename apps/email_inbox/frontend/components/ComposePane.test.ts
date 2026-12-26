// «Write an email» in the inbox's page (EMAIL_INBOX-F13, F24): beside the list on a wide page or the whole page
// otherwise, titled «New email» with its own way out; the composer of a new email from the person's accounts (with one,
// already set), on the draft it goes on with; what is kept, sent, scheduled or could not be kept goes to the page; while
// it is being sent its way out is held; one opened from «Scheduled» shows as in the thread, with its buttons, until it is
// a draft again (EMAIL_INBOX-F29); the assistant opens beside it and closes nothing.
import { configureAssistant, createAssistant, InboxComposer, installAssistant, useAssistant } from '@erplora/ui/components';
import { toastInfo } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { account, flush, mountInbox, prop } from '../__tests__/mount-inbox';
import { draftOut } from '../__tests__/draft-out';
import ComposePane from './ComposePane.vue';
import EmailComposer from './EmailComposer.vue';
import PaneTop from './PaneTop.vue';
import ScheduledMessage from './ScheduledMessage.vue';

const ACCOUNTS = [account(), account({ id: 'a2', address: 'pedidos@salon.example' })];

async function mountCompose(props: Record<string, unknown> = {}, api = () => Response.json({}, { status: 404 })) {
  const m = await mountInbox(ComposePane, {
    props: { accounts: ACCOUNTS, accountId: '', draftId: null, wide: true, zone: 'Europe/Madrid', ...props },
    api,
  });
  const composer = () => m.wrapper.findComponent(EmailComposer);
  return { ...m, composer };
}

afterEach(() => {
  installAssistant(undefined);
  configureAssistant(undefined);
});

describe('ComposePane', () => {
  it('is a part of the page titled «New email», with its own way out', async () => {
    const m = await mountCompose({ wide: false });
    expect(m.find('email-inbox-compose').element.tagName).toBe('SECTION');
    expect(m.wrapper.findComponent(PaneTop).props()).toMatchObject({ title: 'New email', wide: false, testid: 'email-inbox-compose', copyLink: false });
    m.wrapper.findComponent(PaneTop).vm.$emit('close');
    expect(m.wrapper.emitted('close')).toHaveLength(1);
  });

  it('writes from the account chosen in the inbox, or the person’s only one, on the draft it goes on with', async () => {
    const chosen = await mountCompose({ accountId: 'a2', draftId: 'd1' });
    await chosen.live();
    await chosen.result('email_inbox.draft.get', draftOut({ conversation_id: null }));
    expect([prop(chosen.composer(), 'account'), prop(chosen.composer(), 'accounts')]).toEqual(['a2', ACCOUNTS]);
    const target = prop<{ accountId: () => string; draftId: string | null }>(chosen.composer(), 'target');
    expect([target.accountId(), target.draftId]).toEqual(['a2', 'd1']);
    const single = await mountCompose({ accounts: [account()] });
    expect(prop<{ accountId: () => string }>(single.composer(), 'target').accountId()).toBe('a1');
  });

  it('sets «From» once the person’s single account arrives after it opened', async () => {
    const m = await mountCompose({ accounts: [] });
    await m.wrapper.setProps({ accounts: [account()] });
    await flush();
    expect(prop(m.composer(), 'account')).toBe('a1');
  });

  it('writes from the first account when the inbox shows all of several', async () => {
    const m = await mountCompose({ accountId: '' });
    expect([prop(m.composer(), 'account'), prop<{ accountId: () => string }>(m.composer(), 'target').accountId()]).toEqual(['a1', 'a1']);
  });

  it('follows the account chosen in «From»', async () => {
    const m = await mountCompose({ accountId: 'a1' });
    m.composer().vm.$emit('update:account', 'a2');
    await flush();
    expect(prop<{ accountId: () => string }>(m.composer(), 'target').accountId()).toBe('a2');
  });

  it('hands the page what is kept, what is sent, what is scheduled and what could not be kept', async () => {
    const m = await mountCompose();
    const sent = { id: 'd1', conversation_id: null, account_id: 'a1', send_at: '2026-12-03T12:00:10Z' };
    const later = draftOut({ conversation_id: null, status: 'scheduled', send_at: '2026-12-04T07:00:00Z' });
    m.composer().vm.$emit('saved', { id: 'd1' });
    m.composer().vm.$emit('sent', sent);
    m.composer().vm.$emit('scheduled', later);
    m.composer().vm.$emit('holding', true);
    expect(m.wrapper.emitted('saved')).toEqual([[{ id: 'd1' }]]);
    expect(m.wrapper.emitted('sent')).toEqual([[sent]]);
    expect(m.wrapper.emitted('scheduled')).toEqual([[later]]);
    expect(m.wrapper.emitted('dirty')).toEqual([[true]]);
  });

  it('holds its way out while it is being sent', async () => {
    const m = await mountCompose();
    m.composer().vm.$emit('sending', true);
    await flush();
    expect(m.wrapper.findComponent(PaneTop).props('held')).toBe(true);
    m.wrapper.findComponent(PaneTop).vm.$emit('close');
    expect(m.wrapper.emitted('close')).toBeUndefined();
    m.composer().vm.$emit('sending', false);
    await flush();
    m.wrapper.findComponent(PaneTop).vm.$emit('close');
    expect(m.wrapper.emitted('close')).toHaveLength(1);
    expect(m.wrapper.emitted('sending')).toEqual([[true], [false]]);
  });

  it('says it stays in «Drafts» when it is left with something written', async () => {
    const empty = await mountCompose();
    empty.wrapper.unmount();
    await flush();
    expect(vi.mocked(toastInfo)).not.toHaveBeenCalled();
    const m = await mountCompose({ accountId: 'a1' }, () => Response.json(draftOut({ conversation_id: null })));
    m.wrapper.findComponent(InboxComposer).vm.$emit('update:modelValue', 'Dos cajas de naranjas');
    await flush();
    m.wrapper.unmount();
    await flush();
    expect(vi.mocked(toastInfo)).toHaveBeenCalledWith('Saved in Drafts');
  });

  it('does not say it stays in «Drafts» when it is left and the Hub did not keep it', async () => {
    vi.mocked(toastInfo).mockClear();
    const m = await mountCompose({ accountId: 'a1' });
    m.wrapper.findComponent(InboxComposer).vm.$emit('update:modelValue', 'Dos cajas de naranjas');
    await flush();
    m.wrapper.unmount();
    await flush();
    expect(vi.mocked(toastInfo)).not.toHaveBeenCalled();
  });

  it('opens the assistant beside it, with its question box left as it was, and closes nothing', async () => {
    configureAssistant({ canUse: () => true } as unknown as Parameters<typeof configureAssistant>[0]);
    installAssistant(createAssistant({ post: async () => new Response() } as unknown as Parameters<typeof createAssistant>[0]));
    const m = await mountCompose({ accountId: 'a2' });
    m.wrapper.findComponent(InboxComposer).vm.$emit('assist');
    await flush();
    expect(m.wrapper.emitted('close')).toBeUndefined();
    expect([useAssistant().state.draft, useAssistant().state.open]).toEqual(['', true]);
  });

  it('shows a scheduled new email opened from «Scheduled» as in the thread, and its composer once it is a draft again', async () => {
    const m = await mountCompose({ draftId: 'd9' });
    await m.live();
    expect(m.params('email_inbox.draft.get')).toEqual([{ id: 'd9' }]);
    expect(m.composer().exists()).toBe(false);
    const later = draftOut({ id: 'd9', conversation_id: null, status: 'scheduled', send_at: '2026-12-04T07:00:00Z' });
    await m.result('email_inbox.draft.get', later);
    expect([prop<{ id: string }>(m.wrapper.findComponent(ScheduledMessage), 'draft').id, m.composer().exists()]).toEqual(['d9', false]);
    m.wrapper.findComponent(ScheduledMessage).vm.$emit('cancel');
    await flush();
    expect(m.sent().map((call) => call.path)).toContain('/api/email_inbox/drafts/cancel');
    await m.result('email_inbox.draft.get', { ...later, status: 'draft', send_at: null }, {}, 2);
    expect([m.wrapper.findComponent(ScheduledMessage).exists(), m.composer().exists()]).toEqual([false, true]);
  });
});

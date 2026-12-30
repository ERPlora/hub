// The WhatsApp composer mounted as the conversation panel mounts it, with a conversation of `c1` whose window is open
// at `NOW` unless the test says otherwise.
import type { ChannelOut } from '../operations/channel';
import type { ConversationDetailOut } from '../operations/conversations';
import MessageComposer from '../components/MessageComposer.vue';
import { useUnsentWriting } from '../../../../base/frontend/lib/unsent-writing';
import { inboxWriting } from '../lib/writing';
import { type EMPLOYEE, mountInbox, settle } from './mount-inbox';

export const NOW = new Date('2026-10-15T10:00:00Z');

export const conversation = (over: Partial<ConversationDetailOut> = {}): ConversationDetailOut => ({
  id: 'c1',
  phone: '+34600111222',
  contact_name: 'Ana',
  display_name: 'Ana',
  customer_id: null,
  customer_name: '',
  assigned_to_id: null,
  assigned_to_name: '',
  status: 'open',
  unread_count: 0,
  last_message_at: '2026-10-15T09:50:00Z',
  last_message_preview: 'Hola',
  last_message_direction: 'inbound',
  last_message_kind: 'text',
  last_inbound_at: '2026-10-15T09:50:00Z',
  flagged: false,
  created_at: '2026-10-15T09:50:00Z',
  window_open: true,
  window_expires_at: '2026-10-16T09:50:00Z',
  can_send: true,
  send_blocked: null,
  auto_reply_paused_until: null,
  ...over,
});

export type Control = HTMLElement & { value?: unknown; disabled?: boolean; readonly?: boolean; placeholder?: string; maxlength?: number };

export async function setupComposer(
  over: Partial<ConversationDetailOut> = {},
  locale: 'en' | 'es' = 'en',
  extra: { channel?: ChannelOut | null; session?: typeof EMPLOYEE } = {},
) {
  // The composer follows only the business's zone until «Template» is pressed: a test of the hour opens the stream.
  const unsent = useUnsentWriting(inboxWriting);
  const props = { conversation: conversation(over), unsent, now: NOW, ...(extra.channel !== undefined ? { channel: extra.channel } : {}) };
  const m = await mountInbox(MessageComposer, { props, locale, session: extra.session });
  await settle();
  const text = () => m.inDoc('whatsapp-inbox-composer-text') as Control;
  const send = () => m.inDoc('whatsapp-inbox-composer-send') as Control;
  const key = (index: number) => (m.sent()[index].body as { client_message_id: string }).client_message_id;
  return { ...m, unsent, text, send, key };
}


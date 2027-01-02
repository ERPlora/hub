// A message of the thread as the server sends it, and the thread mounted in the shell at a fixed «now».
import type { SessionMe } from '@erplora/ui/shell';
import { vi } from 'vitest';

import ThreadView from '../components/ThreadView.vue';
import type { MessageOut } from '../../../../frontend/generated/operation-types/whatsapp_inbox';
import { mountInbox } from './mount-inbox';

export const NOW = new Date('2026-10-15T10:00:00Z');

export const message = (over: Partial<MessageOut> = {}): MessageOut => ({
  id: 'm1',
  conversation_id: 'c1',
  direction: 'inbound',
  origin: 'customer',
  source: 'live',
  kind: 'text',
  body: 'Hola, ¿tenéis hora mañana?',
  media_url: '',
  media_mime_type: '',
  media_filename: '',
  media_caption: '',
  template_name: '',
  status: 'received',
  error_code: '',
  error_message: '',
  wa_message_id: 'wamid.1',
  reply_to: '',
  reply_id: '',
  sent_by_name: '',
  sent_at: '2026-10-15T09:00:00Z',
  status_at: null,
  ...over,
});

export async function setupThread(props: Record<string, unknown>, locale: 'en' | 'es' = 'en', session?: SessionMe) {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  const m = await mountInbox(ThreadView, {
    props: { messages: [], notes: [], loading: false, hasMore: false, now: NOW, ...props },
    locale,
    session,
  });
  vi.useRealTimers();
  const bubbles = () => m.wrapper.findAll('[data-testid="whatsapp-inbox-message"], [data-testid="whatsapp-inbox-note"]');
  return { ...m, bubbles };
}

import { InboxComposer } from '@erplora/ui/components';

import EmailComposer from '../components/EmailComposer.vue';
import type { DraftOut } from '../../../../frontend/generated/operation-types/email_inbox';
import { draftOut, LUCIA } from './draft-out';
import { message, mountInbox } from './mount-inbox';

/** The composer of a reply in conversation c1 before its draft is read: ``read`` says what is kept. Each call is
 *  answered as ``answers`` says by its path, else with a draft. */
export async function mountReplyUnread(answers: Record<string, [number, unknown]> = {}) {
  const m = await mountInbox(EmailComposer, {
    props: {
      target: { conversationId: 'c1' },
      address: 'citas@salon.example',
      thread: [message()],
      zone: 'Europe/Madrid',
      testid: 'reply',
    },
    api: ({ url }) => {
      const [status, body] = answers[new URL(url, 'http://a.localhost').pathname] ?? [200, draftOut()];
      return Response.json(body, { status });
    },
  });
  await m.live();
  const read = (start: DraftOut | null) => m.result('email_inbox.draft.for_conversation', { draft: start, reply_to: [LUCIA] });
  const composer = () => m.wrapper.findComponent(InboxComposer);
  return { ...m, composer, read };
}

/** The composer of a reply in conversation c1, with ``start`` as its draft once it is known. */
export async function mountReply(start: DraftOut | null = null, answers: Record<string, [number, unknown]> = {}) {
  const m = await mountReplyUnread(answers);
  await m.read(start);
  return m;
}

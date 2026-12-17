import { InboxComposer } from '@erplora/ui/components';

import EmailComposer from '../components/EmailComposer.vue';
import type { DraftOut } from '../operations/drafts';
import { draftOut, LUCIA } from './draft-out';
import { message, mountInbox } from './mount-inbox';

/** The composer of a reply in conversation c1, with ``start`` as its draft once it is known; each call is answered as
 *  ``answers`` says by its path, else with a draft. */
export async function mountReply(start: DraftOut | null = null, answers: Record<string, [number, unknown]> = {}) {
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
  await m.result('email_inbox.draft.for_conversation', { draft: start, reply_to: [LUCIA] });
  const composer = () => m.wrapper.findComponent(InboxComposer);
  return { ...m, composer };
}

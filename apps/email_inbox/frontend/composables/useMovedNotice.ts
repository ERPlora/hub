// An email moved to a new conversation: the page opens it and says so, with «Undo», which puts the email back in the
// conversation it came from and opens that one again.
import { type ApiError, useLiveClient } from '@erplora/ui/sdk';
import { toast, toastError } from '@erplora/ui/shell';

import { useT } from '../../../../base/frontend/lib/translate';
import type { MovedOut } from '../../../../frontend/generated/operation-types/email_inbox';

/** How long «Undo» is offered: as long as a sent email's. */
const UNDO_MS = 10_000;

export function useMovedNotice(open: (conversationId: string) => void) {
  const client = useLiveClient();
  const t = useT();

  async function putBack(moved: MovedOut): Promise<void> {
    try {
      await client.api.call('email_inbox.message.move_back', { id: moved.id, conversation_id: moved.from_conversation_id });
      open(moved.from_conversation_id);
    } catch (failure) {
      toastError((failure as ApiError).message);
    }
  }

  return (moved: MovedOut): void => {
    open(moved.conversation_id);
    toast({
      message: t('email_inbox.thread.moved'),
      tone: 'success',
      duration: UNDO_MS,
      action: { label: t('email_inbox.drafts.undo'), run: () => void putBack(moved) },
    });
  };
}

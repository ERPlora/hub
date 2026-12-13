// The files of a customer's conversation, which the Hub brings from the business's file store when they are asked for
// (`chat.public.attachment`, in base64). The photos and videos the chat shows in their place are brought as soon as
// their message is on screen and appear once they came; one that cannot come is shown as a file. Any other file is
// brought when it is opened.
import { attachmentKind, type SupportChatAttachment, type SupportChatMessage } from '@erplora/ui/components';
import type { ApiClient } from '@erplora/ui/sdk';
import { toastError } from '@erplora/ui/shell';
import { computed, onScopeDispose, reactive, watch } from 'vue';

import { openAttachment } from '../../../../base/frontend/lib/attachments';
import { base64ToBlob } from '../../../../base/frontend/lib/data';

type Translate = (key: string, values?: Record<string, unknown>) => string;

export interface AttachmentSource {
  conversationId: () => string;
  messages: () => readonly SupportChatMessage[];
}

export interface AttachmentDeps {
  /** Base's translator, for what saving a file says. */
  t: Translate;
  win?: object;
}

const inPlace = (attachment: SupportChatAttachment): boolean => attachmentKind(attachment.content_type) !== 'file';

export function useAttachments(api: ApiClient, source: AttachmentSource, deps: AttachmentDeps) {
  /** The photos and videos that came, by id: their address in the browser, or '' for one that could not come. */
  const urls = reactive(new Map<string, string>());
  const asked = new Set<string>();
  const fetchIt = (attachment: SupportChatAttachment) =>
    api.call('chat.public.attachment', { conversation_id: source.conversationId(), attachment_id: attachment.id });

  async function bring(attachment: SupportChatAttachment): Promise<void> {
    asked.add(attachment.id);
    try {
      const got = await fetchIt(attachment);
      urls.set(attachment.id, URL.createObjectURL(base64ToBlob(got.content_base64, got.content_type || attachment.content_type)));
    } catch {
      urls.set(attachment.id, '');
    }
  }

  watch(
    source.messages,
    (messages) => {
      const wanted = messages.flatMap(({ attachments }) => attachments).filter((a) => inPlace(a) && !asked.has(a.id));
      for (const attachment of wanted) void bring(attachment);
    },
    { immediate: true },
  );

  /** The messages as the chat shows them: without the photos and videos still on their way, since a picture given an
   *  empty address fails to load and the chat then shows it as a file for good. */
  const shown = computed(() =>
    source.messages().map((message) => {
      const kept = message.attachments.filter((a) => !inPlace(a) || urls.has(a.id));
      return kept.length === message.attachments.length ? message : { ...message, attachments: kept };
    }),
  );

  const attachmentUrl = (attachment: SupportChatAttachment): string => urls.get(attachment.id) ?? '';

  /** A file pressed: the browser opens what already came; anything else is brought now and opened or saved. */
  function open(attachment: SupportChatAttachment, event: MouseEvent): void {
    if (urls.get(attachment.id)) return;
    event.preventDefault();
    openAttachment(attachment, () => fetchIt(attachment), { t: deps.t, win: deps.win }).catch((error: Error) =>
      toastError(error.message),
    );
  }

  onScopeDispose(() => {
    for (const url of urls.values()) if (url) URL.revokeObjectURL(url);
  });

  return { shown, attachmentUrl, open };
}

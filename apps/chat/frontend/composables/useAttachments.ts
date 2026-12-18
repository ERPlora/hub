// The files of a conversation, which the Hub brings from the business's file store when they are asked for, in base64:
// the chat page through the public door (`chat.public.attachment`), the team through its own read
// (`chat.attachment.get`). The photos and videos the chat shows in their place are brought as soon as their message is
// on screen and appear once they came; one that cannot come is shown as a file. Any other file is brought when it is
// opened, as the page opens one (the team's window, also in the installed app; the customer's page, in a browser), and
// what failed is said where the page says it.
import { computed, onScopeDispose, reactive, watch } from 'vue';

import { base64ToBlob } from '../../../../base/frontend/lib/data';
import { attachmentKind, type SupportChatAttachment, type SupportChatMessage } from '../lib/ui-parts';
import type { AttachmentOut } from '../operations';

export interface AttachmentSource {
  /** Brings a file of the conversation. */
  fetch: (attachment: SupportChatAttachment) => Promise<AttachmentOut>;
  messages: () => readonly SupportChatMessage[];
}

export interface AttachmentDeps {
  /** Brings a file with `fetchIt` and opens or saves it; rejects with what to say when it cannot. */
  openFile: (attachment: SupportChatAttachment, fetchIt: () => Promise<AttachmentOut>) => Promise<void>;
  /** Says that a file could not be opened. */
  failed: (message: string) => void;
}

const inPlace = (attachment: SupportChatAttachment): boolean => attachmentKind(attachment.content_type) !== 'file';

export function useAttachments(source: AttachmentSource, deps: AttachmentDeps) {
  /** The photos and videos that came, by id: their address in the browser, or '' for one that could not come. */
  const urls = reactive(new Map<string, string>());
  const asked = new Set<string>();

  async function bring(attachment: SupportChatAttachment): Promise<void> {
    asked.add(attachment.id);
    try {
      const got = await source.fetch(attachment);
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
    deps.openFile(attachment, () => source.fetch(attachment)).catch((error: Error) => deps.failed(error.message));
  }

  onScopeDispose(() => {
    for (const url of urls.values()) if (url) URL.revokeObjectURL(url);
  });

  return { shown, attachmentUrl, open };
}

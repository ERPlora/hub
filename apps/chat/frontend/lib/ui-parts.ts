// The pure parts of @erplora/ui the chat page's light bundle uses (`frontend/chat-page.ts`), by their own files: the
// package's entries (`@erplora/ui/components`, `@erplora/ui/shell`) bring Ionic and the Hub's styles with them, which
// the page has none of. Only the logic and the words are taken; the page paints with Bootstrap.
import en from '../../../../packages/ui/src/components/SupportChat/locales/en.json';
import es from '../../../../packages/ui/src/components/SupportChat/locales/es.json';

export { Chime, type ChimeOptions } from '../../../../packages/ui/src/shell/chime';
export { stopGhostClicks } from '../../../../packages/ui/src/shell/boot/ghost-clicks';
export { installTrustedTypesPolicy } from '../../../../packages/ui/src/shell/boot/trusted-types.boot';
export { createShellI18n } from '../../../../packages/ui/src/shell/i18n';
export {
  attachmentKind,
  type AttachmentKind,
  MAX_BYTES,
  MAX_FILES,
  type Refusal,
  takeFiles,
} from '../../../../packages/ui/src/components/SupportChat/attachments';
export {
  type SupportChatThread,
  withEarlier,
  withNewest,
  withSent,
} from '../../../../packages/ui/src/components/SupportChat/pages';
export { dayLabel, textParts, threadDays, timeLabel } from '../../../../packages/ui/src/components/SupportChat/thread';
export type {
  SupportChatAttachment,
  SupportChatDraft,
  SupportChatMessage,
} from '../../../../packages/ui/src/components/SupportChat/types';
export { useThreadScroll } from '../../../../packages/ui/src/components/SupportChat/useThreadScroll';
export { base64Of, enterSends, touchScreen } from '../../../../packages/ui/src/components/MessageComposer/input';
export { formatFileSize } from '../../../../packages/ui/src/components/ImageUpload/files';

/** The support chat's own words (`supportChat.*`), which the page's box and thread say too. */
export const SUPPORT_CHAT_WORDS = { en, es };

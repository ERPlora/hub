type Translate = (key: string, named?: Record<string, unknown>) => string;

/** Meta's reasons for rejecting a template, by its code, and the sentence that says each one. */
const REASONS: Readonly<Record<string, string>> = {
  ABUSIVE_CONTENT: 'policy',
  PROMOTIONAL: 'policy',
  SCAM: 'policy',
  INCORRECT_CATEGORY: 'category',
  TAG_CONTENT_MISMATCH: 'category',
  INVALID_FORMAT: 'format',
};

/** Why Meta rejected a template, in the reader's language; for a reason it does not know, where to read it. */
export function rejectedText(reason: string, t: Translate): string {
  return t('whatsapp_inbox.templates.rejectedReason', { reason: t(`whatsapp_inbox.templates.rejectedReasons.${REASONS[reason] ?? 'other'}`) });
}

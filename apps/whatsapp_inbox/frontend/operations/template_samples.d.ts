// Types of apps/whatsapp_inbox/schemas/template_samples.py for the SDK; what they follow, in ./fields.d.ts.

/** The headers with a file (WHATSAPP_INBOX-F29). */
export type FileHeaderFormat = 'IMAGE' | 'VIDEO' | 'DOCUMENT';

/** The file of a photo, video or document header, kept in the hub's store (WHATSAPP_INBOX-F29). */
export interface TemplateSampleOut {
  id: string;
  header_format: FileHeaderFormat;
  /** image/jpeg, image/png, video/mp4 or application/pdf: what its bytes are. */
  content_type: string;
  size: number;
  name: string;
  /** Where the Hub shows it to the hub's people (`/p/media/…`, only with a session of this hub); empty when it cannot. */
  url: string;
}

export interface TemplateSampleUploadIn {
  header_format: FileHeaderFormat;
  name: string;
  content_base64: string;
}

/** A header's file by its id (`template_sample.upload`'s answer): the assistant's card names it by its name. */
export interface TemplateSampleRefIn {
  id: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'whatsapp_inbox.template_sample.upload': { input: TemplateSampleUploadIn; output: TemplateSampleOut };
    'whatsapp_inbox.template_sample.detail': { input: TemplateSampleRefIn; output: TemplateSampleOut };
  }
}

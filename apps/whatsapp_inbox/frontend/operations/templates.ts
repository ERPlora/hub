// Types of apps/whatsapp_inbox/schemas/templates.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { PageIn } from './fields';
import type { FileHeaderFormat, TemplateSampleOut } from './template_samples';

export type TemplateCategory = 'UTILITY' | 'MARKETING' | 'AUTHENTICATION';
export type TemplateStatus = 'DRAFT' | 'APPROVED' | 'PENDING' | 'REJECTED' | 'PAUSED' | 'DISABLED' | 'DELETED';
export type WritableCategory = 'UTILITY' | 'MARKETING';
export type HeaderFormat = '' | 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'LOCATION';
export type SubmitState = '' | 'queued' | 'sending' | 'failed';
export type TemplateButtonType = 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER';

export interface TemplateListIn extends PageIn {
  search?: string;
  status?: TemplateStatus;
  category?: TemplateCategory;
  language?: string;
  /** true: only what goes as it is, with nothing to choose (a file header only with its own file). */
  sendable?: boolean;
  /** true: what the inbox and an automation's «Send a message» step send (a file header asks for one if it has none). */
  fillable?: boolean;
  sort?: 'name' | 'language' | 'category' | 'status';
  dir?: 'asc' | 'desc';
}

/** A button as Meta lists it (made here: QUICK_REPLY, URL, PHONE_NUMBER; others only in WhatsApp Manager). */
export interface TemplateButtonOut {
  type: string;
  text: string;
  url: string;
  phone_number: string;
}

/** A button the form writes: `url` only for URL, `phone_number` only for PHONE_NUMBER. */
export interface TemplateButtonIn {
  type: TemplateButtonType;
  text: string;
  url?: string;
  phone_number?: string;
}

export interface TemplateDraftOut {
  category: TemplateCategory;
  header_format: HeaderFormat;
  header: string;
  header_sample: TemplateSampleOut | null;
  body: string;
  body_examples: string[];
  footer: string;
  buttons: TemplateButtonOut[];
}

export interface TemplateOut {
  id: string;
  name: string;
  language: string;
  category: TemplateCategory;
  /** DRAFT: Meta never had it. */
  status: TemplateStatus;
  header_format: HeaderFormat;
  header: string;
  /** The file of its photo, video or document header when it was chosen here (none from WhatsApp Manager). */
  header_sample: TemplateSampleOut | null;
  body: string;
  body_examples: string[];
  footer: string;
  buttons: TemplateButtonOut[];
  variables: number;
  rejected_reason: string;
  meta_id: string;
  synced_at: string | null;
  /** An edit on its way to Meta; the fields above are what Meta has. */
  draft: TemplateDraftOut | null;
  submit_state: SubmitState;
  submit_error_code: string;
  submit_error: string;
  editable: boolean;
  sendable: boolean;
  /** Whether the Hub fills it when sending; else it is only sent and changed from WhatsApp Manager (F28). */
  supported: boolean;
  deleting: boolean;
}

/** What the form writes (WHATSAPP_INBOX-F29, F30); `submit_key`: one per save, the same on a retry. */
export interface TemplateWriteIn {
  category: WritableCategory;
  /** Empty or TEXT (or missing): the text of `header`; IMAGE, VIDEO or DOCUMENT: the file of `header_sample`. */
  header_format?: '' | 'TEXT' | FileHeaderFormat;
  header: string;
  header_sample?: string | null;
  body: string;
  body_examples: string[];
  footer: string;
  buttons: TemplateButtonIn[];
  submit_key: string;
}

export interface TemplateCreateIn extends TemplateWriteIn {
  name: string;
  language: string;
}

export interface TemplateUpdateIn extends TemplateWriteIn {
  id: string;
}

export interface TemplateRefIn {
  id: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'whatsapp_inbox.template.list': { input: TemplateListIn; output: Page<TemplateOut> };
    'whatsapp_inbox.template.detail': { input: TemplateRefIn; output: TemplateOut };
    'whatsapp_inbox.template.create': { input: TemplateCreateIn; output: TemplateOut };
    'whatsapp_inbox.template.update': { input: TemplateUpdateIn; output: TemplateOut };
    'whatsapp_inbox.template.retry': { input: TemplateRefIn; output: TemplateOut };
    'whatsapp_inbox.template.delete': { input: TemplateRefIn; output: TemplateOut };
  }
}

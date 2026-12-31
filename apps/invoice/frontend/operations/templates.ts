// Types of apps/invoice/schemas/document_templates.py for the SDK; what they follow, in ./fields.ts.
import type { DocumentBlockIn, DocumentBlockOut } from './fields';

/** The template whose logo and colour a quote or an invoice shows. */
export interface TemplateLinkOut {
  id: string;
  name: string;
}

export interface TemplateRefIn {
  template_id: string;
}

/** What a template keeps besides its name; left out, a new one takes the default and a change keeps it. */
export interface TemplateFieldsIn {
  /** `#rrggbb`. */
  color?: string;
  is_default?: boolean;
  blocks?: DocumentBlockIn[];
  notes?: string;
}

export interface TemplateCreateIn extends TemplateFieldsIn {
  name: string;
}

export interface TemplateUpdateIn extends TemplateFieldsIn, TemplateRefIn {
  name?: string;
}

export interface TemplateLogoIn extends TemplateRefIn {
  filename: string;
  content_type: 'image/jpeg' | 'image/png' | 'image/webp';
  data_base64: string;
}

export interface TemplateRowOut extends TemplateLinkOut {
  /** New quotes and invoices start from it. */
  is_default: boolean;
  color: string;
  /** Its own logo, else the business's; empty when there is neither. */
  logo_url: string;
  own_logo: boolean;
}

export interface TemplateOut extends TemplateRowOut {
  blocks: DocumentBlockOut[];
  notes: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'invoice.template.list': { input: Record<string, never>; output: { templates: TemplateRowOut[] } };
    'invoice.template.get': { input: TemplateRefIn; output: TemplateOut };
    'invoice.template.create': { input: TemplateCreateIn; output: TemplateOut };
    'invoice.template.update': { input: TemplateUpdateIn; output: TemplateOut };
    'invoice.template.delete': { input: TemplateRefIn; output: TemplateLinkOut };
    'invoice.template.logo_set': { input: TemplateLogoIn; output: TemplateOut };
    'invoice.template.logo_remove': { input: TemplateRefIn; output: TemplateOut };
    /** The name of the one record the input says by its id. */
    'invoice.record.get': { input: Record<string, string>; output: { name: string } };
  }
}

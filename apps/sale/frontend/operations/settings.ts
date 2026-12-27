// Types of apps/sale/schemas/settings.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { DocumentType, MethodType, PageIn, SortDir } from './fields';

export interface SettingsFields {
  allow_cash: boolean;
  allow_card: boolean;
  allow_transfer: boolean;
  show_products: boolean;
  show_services: boolean;
  require_customer: boolean;
  allow_discounts: boolean;
  /** 0–100; 100 = no cap. */
  max_discount_percent: number;
  enable_parked_tickets: boolean;
  default_tax_included: boolean;
  auto_invoice_with_tax_id: boolean;
  default_document_type: DocumentType;
  receipt_header: string;
  receipt_footer: string;
  receipt_footer_image: string;
  receipt_marketing_url: string;
  receipt_marketing_text: string;
  /** The receipt's window offers to send it by email as a PDF. */
  enable_receipt_email: boolean;
  /** The receipt's window offers to share it as a PDF. */
  enable_receipt_share: boolean;
}

export interface SettingsOut extends SettingsFields {
  /** Empty while the factory values apply. */
  updated_at: string | null;
}

export type SettingsPatchIn = Partial<SettingsFields>;

export interface PaymentMethodListIn extends PageIn {
  search?: string;
}

export interface PaymentMethodOut {
  id: string;
  name: string;
  /** In the reader's language (the factory ones are translated). */
  display_name: string;
  type: MethodType;
  sort_order: number;
  /** Cash: asks what was handed over and gives change. */
  requires_change: boolean;
  /** Whether the till settings let it charge today. */
  allowed: boolean;
}

export interface PaymentMethodIn {
  name: string;
  type?: MethodType;
  sort_order?: number;
}

export interface DepartmentListIn extends PageIn {
  search?: string;
  sort?: 'sort_order' | 'name';
  dir?: SortDir;
}

export interface DepartmentOut {
  id: string;
  name: string;
  tax_category_key: string;
  tax_category_name: string;
  /** Today's rate in the business's country; null without a rule. */
  tax_rate_pct: string | null;
  sort_order: number;
}

/** `attempt_key`: the same on a retry, which answers with the section the first try made (also in `QuickNoteIn`). */
export interface DepartmentIn {
  name: string;
  /** Its key, its name or an alias. */
  tax_category_key: string;
  sort_order?: number;
  attempt_key?: string;
}

/** Which department: its id or its name. */
export interface DepartmentRefIn {
  id?: string;
  department?: string;
}

export interface DepartmentUpdateIn extends DepartmentRefIn {
  name?: string;
  tax_category_key?: string;
  sort_order?: number;
}

export interface QuickNoteListIn extends PageIn {
  search?: string;
  sort?: 'sort_order' | 'text';
  dir?: SortDir;
}

export interface QuickNoteOut {
  id: string;
  text: string;
  sort_order: number;
}

export interface QuickNoteIn {
  text: string;
  sort_order?: number;
  attempt_key?: string;
}

export interface QuickNoteRefIn {
  id?: string;
  quick_note?: string;
}

export interface QuickNoteUpdateIn extends QuickNoteRefIn {
  text?: string;
  sort_order?: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'sale.payment_method.list': { input: PaymentMethodListIn; output: Page<PaymentMethodOut> };
    'sale.payment_method.create': { input: PaymentMethodIn; output: PaymentMethodOut };
    'sale.settings.get': { input: Record<string, never>; output: SettingsOut };
    'sale.settings.update': { input: SettingsPatchIn; output: SettingsOut };
    'sale.pos_settings.get': { input: Record<string, never>; output: SettingsOut };
    'sale.department.list': { input: DepartmentListIn; output: Page<DepartmentOut> };
    'sale.department.get': { input: DepartmentRefIn; output: DepartmentOut };
    'sale.department.create': { input: DepartmentIn; output: DepartmentOut };
    'sale.department.update': { input: DepartmentUpdateIn; output: DepartmentOut };
    'sale.department.delete': { input: DepartmentRefIn; output: DepartmentOut };
    'sale.quick_note.list': { input: QuickNoteListIn; output: Page<QuickNoteOut> };
    'sale.quick_note.get': { input: QuickNoteRefIn; output: QuickNoteOut };
    'sale.quick_note.create': { input: QuickNoteIn; output: QuickNoteOut };
    'sale.quick_note.update': { input: QuickNoteUpdateIn; output: QuickNoteOut };
    'sale.quick_note.delete': { input: QuickNoteRefIn; output: QuickNoteOut };
  }
}

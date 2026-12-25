// Types of apps/customer/schemas/cards.py for the SDK; what they follow, in ./fields.ts.
import type { ConsentStateRow } from './consent';
import type {
  CustomerPageOf,
  CustomerRefIn,
  CustomerSource,
  CustomerStage,
  CustomFieldType,
  PageIn,
  PreferredChannel,
} from './fields';

export type CustomerSort =
  | 'name'
  | 'tax_id'
  | 'company_name'
  | 'lifecycle_stage'
  | 'source'
  | 'is_active'
  | 'total_purchases'
  | 'total_spent'
  | 'last_purchase_at'
  | 'created_at';

export interface CustomerFilters {
  search?: string;
  name?: string;
  email?: string;
  phone?: string;
  tax_id?: string;
  company_name?: string;
  lifecycle_stage?: CustomerStage;
  source?: CustomerSource;
  is_active?: boolean;
  purchases_min?: number;
  purchases_max?: number;
  spent_min?: number;
  spent_max?: number;
  last_purchase_from?: string;
  last_purchase_to?: string;
  birthday_on?: string;
  sort?: CustomerSort;
  descending?: boolean;
}

export type CustomerListIn = CustomerFilters & PageIn;

export interface CustomerIn {
  name: string;
  email?: string;
  phone?: string;
  tax_id?: string;
  company_name?: string;
  address?: string;
  city?: string;
  postal_code?: string;
  country?: string;
  avatar?: string;
  birthday?: string | null;
  anniversary?: string | null;
  source?: CustomerSource;
  lifecycle_stage?: CustomerStage;
  preferred_channel?: PreferredChannel;
  notes?: string;
}

export interface FieldValueIn {
  field_id: string;
  value: string;
}

/** Only the fields sent change. */
/** `attempt_key`: the same on a retry, which answers with the card the first try made. */
export interface CustomerCreateIn extends CustomerIn {
  attempt_key?: string;
}

export interface CustomerPatchIn extends CustomerRefIn, Partial<Omit<CustomerIn, 'name'>> {
  name?: string;
  is_active?: boolean;
  field_values?: FieldValueIn[];
}

/** `email` and `phone` come null to whoever does not see the customers' contact details. */
export interface CustomerRow {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  tax_id: string;
  company_name: string;
  lifecycle_stage: CustomerStage;
  source: CustomerSource;
  is_active: boolean;
  total_purchases: number;
  total_spent: number;
  last_purchase_at: string | null;
}

export interface CustomFieldValueOut {
  field_id: string;
  name: string;
  field_type: CustomFieldType;
  options: string[];
  is_required: boolean;
  sort_order: number;
  value: string;
}

export interface CustomerDetailOut extends CustomerRow {
  address: string;
  city: string;
  postal_code: string;
  country: string;
  avatar: string;
  birthday: string | null;
  anniversary: string | null;
  preferred_channel: PreferredChannel;
  notes: string;
  created_at: string;
  updated_at: string;
  group_ids: string[];
  tag_ids: string[];
  custom_fields: CustomFieldValueOut[];
  consent: ConsentStateRow[];
  marketing_consent: boolean;
  consent_date: string | null;
  consent_notice: string;
}

export interface CustomerStatsOut {
  total: number;
  active: number;
  vip: number;
  total_revenue: number | null;
}

export interface PhoneMatch {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'customer.customer.list': { input: CustomerListIn; output: CustomerPageOf<CustomerRow> };
    'customer.customer.detail': { input: CustomerRefIn; output: CustomerDetailOut };
    'customer.customer.stats': { input: Record<string, never>; output: CustomerStatsOut };
    'customer.customer.by_phone': { input: { phone?: string }; output: { rows: PhoneMatch[] } };
    'customer.customer.create': { input: CustomerCreateIn; output: CustomerDetailOut };
    'customer.customer.update': { input: CustomerPatchIn; output: CustomerDetailOut };
    'customer.customer.delete': { input: CustomerRefIn; output: { id: string } };
  }
}

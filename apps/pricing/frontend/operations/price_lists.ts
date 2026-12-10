// Types of apps/pricing/schemas/price_lists.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { CodedDeletedOut, PageIn, SortDir, Status } from './fields';

export type TaxBasis = 'included' | 'excluded' | 'business';

export interface PriceListListIn extends PageIn {
  search?: string;
  code?: string;
  name?: string;
  currency?: string;
  customer_group_id?: string;
  tax_basis?: TaxBasis;
  status?: Status;
  sort?: 'code' | 'name' | 'currency' | 'customer_group_name' | 'tax_included';
  dir?: SortDir;
}

/** A list by its id, or by its code or name. */
export interface PriceListRefIn {
  id?: string;
  price_list?: string;
}

export interface PriceListIn {
  code: string;
  name: string;
  currency?: string;
  tax_included?: boolean | null;
  customer_group_id?: string | null;
  customer_group?: string | null;
  valid_from?: string | null;
  valid_until?: string | null;
  is_default?: boolean;
}

/** Only the fields sent change; `null` empties the group, the tax basis or a day. */
export interface PriceListPatchIn extends PriceListRefIn {
  code?: string;
  name?: string;
  currency?: string;
  tax_included?: boolean | null;
  customer_group_id?: string | null;
  valid_from?: string | null;
  valid_until?: string | null;
}

export interface PriceListDefaultIn extends PriceListRefIn {
  is_default?: boolean;
}

export interface PriceListOut {
  id: string;
  code: string;
  name: string;
  currency: string;
  /** `null`: as the business sells. */
  tax_included: boolean | null;
  customer_group_id: string | null;
  customer_group_name: string | null;
  /** Who it is for, in words: everybody, its group or a deleted one; empty for nobody’s. */
  group_label: string;
  valid_from: string | null;
  valid_until: string | null;
  /** The days it applies, in words. */
  validity: string;
  is_default: boolean;
  is_active: boolean;
  item_count: number;
  updated_at: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'pricing.price_list.list': { input: PriceListListIn; output: Page<PriceListOut> };
    'pricing.price_list.get': { input: PriceListRefIn; output: PriceListOut };
    'pricing.price_list.create': { input: PriceListIn; output: PriceListOut };
    'pricing.price_list.update': { input: PriceListPatchIn; output: PriceListOut };
    'pricing.price_list.set_default': { input: PriceListDefaultIn; output: PriceListOut };
    'pricing.price_list.deactivate': { input: PriceListRefIn; output: PriceListOut };
    'pricing.price_list.activate': { input: PriceListRefIn; output: PriceListOut };
    'pricing.price_list.delete': { input: PriceListRefIn; output: CodedDeletedOut };
  }
}

// Types of apps/service/schemas/catalog.py for the SDK; what they follow, in ./fields.ts.
import type { CustomFieldValueIn, CustomFieldValueOut } from '../../../../base/frontend/operations/custom_fields';
import type { Page } from '../../../../frontend/sdk-types';
import type { NoInput, PageIn, ServiceRefIn } from './fields';

export type PricingType = 'fixed' | 'hourly' | 'from' | 'variable' | 'free';
export type ServiceStatus = 'active' | 'unconfigured' | 'archived';

export interface ServiceListIn extends PageIn {
  /** `<field id>:<value>` of the business's own fields that are a choice or a yes or no. */
  field_filters?: string[];
  search?: string;
  name?: string;
  category_id?: string;
  category?: string;
  pricing_type?: PricingType;
  price_min?: number;
  price_max?: number;
  duration_min?: number;
  duration_max?: number;
  status?: ServiceStatus;
  /** A column, `-` first for descending. */
  sort?: string;
}

export interface ServiceForSaleIn extends PageIn {
  search?: string;
  category_id?: string;
}

export interface ServiceIn {
  name: string;
  tax_category_key?: string | null;
  pricing_type?: PricingType;
  price: number;
  min_price?: number | null;
  max_price?: number | null;
  cost?: number;
  duration_minutes?: number | null;
  buffer_after?: number | null;
  max_capacity?: number;
  category_id?: string | null;
  category?: string | null;
  description?: string;
  short_description?: string;
  is_bookable?: boolean;
  requires_confirmation?: boolean;
  allow_online_booking?: boolean | null;
  sort_order?: number;
  is_featured?: boolean;
  sku?: string;
  barcode?: string;
  notes?: string;
}

/** `attempt_key`: the same on a retry, which answers with the service the first try made. */
export interface ServiceCreateIn extends ServiceIn {
  attempt_key?: string;
  field_values?: CustomFieldValueIn[];
}

/** Only the fields sent change; `category_id: null` leaves it without a category. */
export interface ServicePatchIn extends ServiceRefIn {
  field_values?: CustomFieldValueIn[];
  name?: string;
  tax_category_key?: string;
  pricing_type?: PricingType;
  price?: number;
  min_price?: number | null;
  max_price?: number | null;
  duration_minutes?: number;
  buffer_after?: number;
  category_id?: string | null;
}

export interface ServiceOut {
  /** Only in the list: its value in each of the business's own fields that has one, by the field's id. */
  field_values?: Record<string, string>;
  /** Only in one service read or saved: the business's own fields with its values. */
  custom_fields?: CustomFieldValueOut[];
  id: string;
  name: string;
  description: string;
  short_description: string;
  category_id: string | null;
  category_name: string | null;
  pricing_type: PricingType;
  price: number;
  min_price: number | null;
  max_price: number | null;
  cost: number | null;
  duration_minutes: number;
  buffer_after: number;
  max_capacity: number;
  is_bookable: boolean;
  requires_confirmation: boolean;
  allow_online_booking: boolean;
  sort_order: number;
  is_featured: boolean;
  sku: string;
  barcode: string;
  notes: string;
  tax_category_id: string | null;
  tax_category_key: string | null;
  tax_category_name: string | null;
  needs_tax_setup: boolean;
  status: ServiceStatus;
  is_active: boolean;
  archived_at: string | null;
  /** `catalog:<folder>/<name>`, `file:service/services/<uuid7 hex>.webp` or `''` (SERVICE-F34, F35). The server
   *  always sends both; optional only so that the services other apps' tests typed before them still compile. */
  image?: string;
  /** `/p/catalog/…` or `/p/media/<hub>/…`; `''`: none, show the initials. */
  image_url?: string;
  created_at: string;
  updated_at: string;
}

export interface ServiceSaleOut {
  id: string;
  name: string;
  pricing_type: PricingType;
  price: number;
  min_price: number | null;
  max_price: number | null;
  duration_minutes: number;
  buffer_after: number;
  is_bookable: boolean;
  allow_online_booking: boolean;
  category_id: string | null;
  category_name: string | null;
  tax_category_id: string | null;
  tax_category_key: string | null;
  needs_tax_setup: boolean;
  /** `catalog:<folder>/<name>`, `file:service/services/<uuid7 hex>.webp` or `''` (SERVICE-F34, F35). The server
   *  always sends both; optional only so that the services other apps' tests typed before them still compile. */
  image?: string;
  /** `/p/catalog/…` or `/p/media/<hub>/…`; `''`: none, show the initials. */
  image_url?: string;
}

export interface ServiceBulkIn {
  services: ServiceIn[];
}

export interface ServicesOut {
  created: number;
  ids: string[];
}

export interface CatalogStatusOut {
  services: number;
  sellable_services: number;
  needs_tax_setup: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'service.service.list': { input: ServiceListIn; output: Page<ServiceOut> };
    'service.service.get': { input: ServiceRefIn; output: ServiceOut };
    'service.service.list_for_sale': { input: ServiceForSaleIn; output: Page<ServiceSaleOut> };
    'service.service.create': { input: ServiceCreateIn; output: ServiceOut };
    'service.service.bulk_create': { input: ServiceBulkIn; output: ServicesOut };
    'service.service.update': { input: ServicePatchIn; output: ServiceOut };
    'service.service.archive': { input: ServiceRefIn; output: ServiceOut };
    'service.service.restore': { input: ServiceRefIn; output: ServiceOut };
    'service.catalog.status': { input: NoInput; output: CatalogStatusOut };
  }
}

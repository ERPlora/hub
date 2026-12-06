// Types of apps/service/schemas/catalog.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { NoInput, PageIn, ServiceRefIn } from './fields';

export type PricingType = 'fixed' | 'hourly' | 'from' | 'variable' | 'free';
export type ServiceStatus = 'active' | 'unconfigured' | 'archived';

export interface ServiceListIn extends PageIn {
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
  /** Minutes the professional is free while the product acts, after the application (SERVICE-F37). */
  processing_minutes?: number;
  /** Minutes after the processing time; only with one. */
  finishing_minutes?: number;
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

/** Only the fields sent change; `category_id: null` leaves it without a category. */
export interface ServicePatchIn extends ServiceRefIn {
  name?: string;
  tax_category_key?: string;
  pricing_type?: PricingType;
  price?: number;
  min_price?: number | null;
  max_price?: number | null;
  duration_minutes?: number;
  buffer_after?: number;
  /** 0 takes it away, and its finishing time with it. */
  processing_minutes?: number;
  finishing_minutes?: number;
  category_id?: string | null;
}

export interface ServiceOut {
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
  processing_minutes: number;
  finishing_minutes: number;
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
    'service.service.create': { input: ServiceIn; output: ServiceOut };
    'service.service.bulk_create': { input: ServiceBulkIn; output: ServicesOut };
    'service.service.update': { input: ServicePatchIn; output: ServiceOut };
    'service.service.archive': { input: ServiceRefIn; output: ServiceOut };
    'service.service.restore': { input: ServiceRefIn; output: ServiceOut };
    'service.catalog.status': { input: NoInput; output: CatalogStatusOut };
  }
}

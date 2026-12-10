// Types of apps/service/schemas/packages.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { DeletedOut, PackageRefIn, PageIn } from './fields';

export type DiscountType = 'percentage' | 'fixed';
export type PackageStatus = 'active' | 'archived' | 'deleted';

export interface PackageListIn extends PageIn {
  search?: string;
  name?: string;
  status?: PackageStatus;
  sort?: string;
}

export interface PackageLineIn {
  service_id?: string | null;
  service?: string | null;
  sessions?: number;
}

export interface PackageIn {
  name: string;
  description?: string;
  discount_type?: DiscountType;
  discount_percent_bp?: number;
  discount_amount?: number;
  fixed_price?: number | null;
  validity_days?: number | null;
  max_uses?: number | null;
  is_active?: boolean;
  is_featured?: boolean;
  sort_order?: number;
  items: PackageLineIn[];
}

/** Only the fields sent change; `null` removes the closed price, the validity or the uses limit. */
export interface PackagePatchIn extends PackageRefIn {
  name?: string;
  description?: string;
  discount_type?: DiscountType;
  discount_percent_bp?: number;
  discount_amount?: number;
  fixed_price?: number | null;
  validity_days?: number | null;
  max_uses?: number | null;
  is_active?: boolean;
}

export interface PackageItemOut {
  id: string;
  service_id: string;
  service_name: string;
  service_price: number;
  sessions: number;
  sort_order: number;
}

export interface PackageOut {
  id: string;
  name: string;
  description: string;
  discount_type: DiscountType;
  discount_percent_bp: number;
  discount_amount: number;
  /** Its discount in words («10%», «€5.00»); empty for none. */
  discount: string;
  fixed_price: number | null;
  validity_days: number | null;
  max_uses: number | null;
  is_active: boolean;
  is_featured: boolean;
  sort_order: number;
  status: PackageStatus;
  item_count: number;
  items: PackageItemOut[];
  grant_count: number;
  created_at: string;
  updated_at: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'service.package.list': { input: PackageListIn; output: Page<PackageOut> };
    'service.package.get': { input: PackageRefIn; output: PackageOut };
    'service.package.create': { input: PackageIn; output: PackageOut };
    'service.package.update': { input: PackagePatchIn; output: PackageOut };
    'service.package.delete': { input: PackageRefIn; output: DeletedOut };
  }
}

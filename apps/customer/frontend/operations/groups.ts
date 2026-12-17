// Types of apps/customer/schemas/groups.py for the SDK; what they follow, in ./fields.ts.
import type { CustomerPageOf, PageIn } from './fields';

export interface GroupRow {
  id: string;
  name: string;
  description: string;
  color: string;
  sort_order: number;
  is_active: boolean;
  customer_count: number;
}

export interface GroupListIn extends PageIn {
  search?: string;
  is_active?: boolean;
  color?: string;
  customers_min?: number;
  customers_max?: number;
  sort?: 'name' | 'description' | 'color' | 'sort_order' | 'is_active' | 'customer_count';
  descending?: boolean;
}

export interface GroupIn {
  name: string;
  description?: string;
  color?: string;
  sort_order?: number;
}

export interface GroupPatchIn {
  id?: string;
  group?: string;
  name?: string;
  description?: string;
  color?: string;
  sort_order?: number;
  is_active?: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'customer.group.list': { input: GroupListIn; output: CustomerPageOf<GroupRow> };
    'customer.group.detail': { input: { id: string }; output: GroupRow };
    'customer.group.create': { input: GroupIn; output: GroupRow };
    'customer.group.update': { input: GroupPatchIn; output: GroupRow };
    'customer.group.delete': { input: { id?: string; group?: string }; output: { id: string } };
  }
}

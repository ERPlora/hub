// Types of apps/customer/schemas/tags.py for the SDK; what they follow, in ./fields.ts.
import type { CustomerPageOf, PageIn } from './fields';

export interface TagRow {
  id: string;
  name: string;
  color: string;
  is_active: boolean;
  customer_count: number;
}

export interface TagListIn extends PageIn {
  search?: string;
  is_active?: boolean;
  color?: string;
  sort?: 'name' | 'color' | 'is_active' | 'customer_count';
  descending?: boolean;
}

export interface TagIn {
  name: string;
  color?: string;
}

export interface TagPatchIn {
  id?: string;
  tag?: string;
  name?: string;
  color?: string;
  is_active?: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'customer.tag.list': { input: TagListIn; output: CustomerPageOf<TagRow> };
    'customer.tag.detail': { input: { id: string }; output: TagRow };
    'customer.tag.create': { input: TagIn; output: TagRow };
    'customer.tag.update': { input: TagPatchIn; output: TagRow };
    'customer.tag.delete': { input: { id?: string; tag?: string }; output: { id: string } };
  }
}

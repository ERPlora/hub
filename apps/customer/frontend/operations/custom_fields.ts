// Types of apps/customer/schemas/custom_fields.py for the SDK; what they follow, in ./fields.ts.
import type { CustomerPageOf, CustomFieldType, PageIn } from './fields';

export interface FieldRow {
  id: string;
  name: string;
  field_type: CustomFieldType;
  options: string[];
  is_required: boolean;
  sort_order: number;
  is_active: boolean;
}

export interface FieldListIn extends PageIn {
  search?: string;
  field_type?: CustomFieldType;
  is_required?: boolean;
  is_active?: boolean;
  sort?: 'name' | 'field_type' | 'is_required' | 'sort_order' | 'is_active';
  descending?: boolean;
}

export interface FieldIn {
  name: string;
  field_type?: CustomFieldType;
  options?: string[];
  is_required?: boolean;
  sort_order?: number;
}

export interface FieldPatchIn {
  id?: string;
  field?: string;
  name?: string;
  field_type?: CustomFieldType;
  options?: string[];
  is_required?: boolean;
  sort_order?: number;
  is_active?: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'customer.field.list': { input: FieldListIn; output: CustomerPageOf<FieldRow> };
    'customer.field.detail': { input: { id: string }; output: FieldRow };
    'customer.field.create': { input: FieldIn; output: FieldRow };
    'customer.field.update': { input: FieldPatchIn; output: FieldRow };
    'customer.field.delete': { input: { id?: string; field?: string }; output: { id: string } };
  }
}

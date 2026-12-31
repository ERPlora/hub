// Types of base/schemas/custom_fields.py for the SDK (`useLive`, `useCommand`, `client.api.call`), written by hand.
export type CustomFieldType = 'text' | 'number' | 'date' | 'boolean' | 'select' | 'textarea';

export const CUSTOM_FIELD_TYPES: readonly CustomFieldType[] = ['text', 'number', 'date', 'boolean', 'select', 'textarea'];

export interface CustomFieldRow {
  id: string;
  /** The records it is a field of (`customer.customer`). */
  entity: string;
  name: string;
  field_type: CustomFieldType;
  options: string[];
  is_required: boolean;
  sort_order: number;
  is_active: boolean;
}

export interface CustomFieldListIn {
  entity?: string;
  search?: string;
  field_type?: CustomFieldType;
  is_required?: boolean;
  is_active?: boolean;
  sort?: 'name' | 'field_type' | 'is_required' | 'sort_order' | 'is_active';
  descending?: boolean;
  limit?: number;
  offset?: number;
}

export interface CustomFieldIn {
  entity: string;
  name: string;
  field_type?: CustomFieldType;
  options?: string[];
  is_required?: boolean;
  sort_order?: number;
}

export interface CustomFieldPatchIn extends Partial<Omit<CustomFieldIn, 'entity'>> {
  id?: string;
  field?: string;
  is_active?: boolean;
}

export interface CustomFieldEntity {
  entity: string;
  label: string;
}

/** A record's active field with its value (empty when unset). */
export interface CustomFieldValueOut {
  field_id: string;
  name: string;
  field_type: CustomFieldType;
  options: string[];
  is_required: boolean;
  sort_order: number;
  value: string;
}

export interface CustomFieldValueIn {
  field_id: string;
  value: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'base.custom_field.entities': { input: Record<string, never>; output: { entities: CustomFieldEntity[] } };
    'base.custom_field.list': { input: CustomFieldListIn; output: { rows: CustomFieldRow[]; total: number; limit: number; offset: number } };
    'base.custom_field.detail': { input: { id: string }; output: CustomFieldRow };
    'base.custom_field.create': { input: CustomFieldIn; output: CustomFieldRow };
    'base.custom_field.update': { input: CustomFieldPatchIn; output: CustomFieldRow };
    'base.custom_field.delete': { input: { id?: string; field?: string }; output: { id: string } };
  }
}

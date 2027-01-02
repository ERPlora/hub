// The business's own fields in the list of the records that take them. The list adds `columns` to its table's (each one
// goes in the download only: the table never paints it), `filterFields` to its filters (the choices and the yes or no)
// and `params(filters)` to what it asks the server; its search already looks into the text ones there. The form and the
// sheet it opens take the record's fields from `of`.
import type { DataTableColumn, DataTableFilterField, DataTableFilters } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { computed, type ComputedRef } from 'vue';

import type { CustomFieldRow } from '../../../frontend/generated/operation-types/base';
import type { CustomFieldValueOut } from './custom-fields';
import { useBaseI18n } from './i18n';

const PREFIX = 'field:';

/** What a record says of its fields: a row of the list, only what it keeps; one read on its own, each with its value. */
export interface CustomFieldsOfRecord {
  field_values?: Record<string, string>;
  custom_fields?: CustomFieldValueOut[];
}

export interface CustomFieldList<Row> {
  columns: ComputedRef<DataTableColumn<Row>[]>;
  filterFields: ComputedRef<DataTableFilterField[]>;
  params: (filters: DataTableFilters) => { field_filters?: string[] };
  /** The fields of `record` with its values; every one empty for a new one (`null`). */
  of: (record: CustomFieldsOfRecord | null) => CustomFieldValueOut[];
}

/** The table's own filters, without those by a custom field (`params` gives them as the server takes them). */
export const withoutCustomFields = (filters: DataTableFilters): DataTableFilters =>
  Object.fromEntries(Object.entries(filters).filter(([key]) => !key.startsWith(PREFIX)));

export function useCustomFieldList<Row>(entity: string): CustomFieldList<Row> {
  const { t } = useBaseI18n();
  const { data } = useLive('base.record_field.list', { entity, is_active: true, sort: 'sort_order', limit: 100 });
  const fields = computed<CustomFieldRow[]>(() => data.value?.rows ?? []);
  const yesNo = computed(() => [
    { value: 'true', label: t('base.customFields.yes') },
    { value: 'false', label: t('base.customFields.no') },
  ]);
  const columns = computed<DataTableColumn<Row>[]>(() =>
    fields.value.map((field) => ({
      key: `field_values.${field.id}`,
      label: field.name,
      exportOnly: true,
      ...(field.field_type === 'boolean' ? { exportOptions: yesNo.value } : {}),
    })),
  );
  const filterFields = computed(() =>
    fields.value.flatMap((field): DataTableFilterField[] => {
      const named = { key: `${PREFIX}${field.id}`, label: field.name };
      if (field.field_type === 'boolean') return [{ type: 'boolean', ...named }];
      if (field.field_type === 'select') return [{ type: 'select', ...named, options: field.options.map((value) => ({ value, label: value })) }];
      return [];
    }),
  );

  function params(filters: DataTableFilters): { field_filters?: string[] } {
    const chosen = Object.entries(filters).filter(([key, value]) => key.startsWith(PREFIX) && value);
    return chosen.length ? { field_filters: chosen.map(([key, value]) => `${key.slice(PREFIX.length)}:${String(value)}`) } : {};
  }

  function of(record: CustomFieldsOfRecord | null): CustomFieldValueOut[] {
    if (record?.custom_fields) return record.custom_fields;
    return fields.value.map(({ id, name, field_type, options, is_required, sort_order }) => ({
      field_id: id, name, field_type, options, is_required, sort_order, value: record?.field_values?.[id] ?? '',
    }));
  }

  return { columns, filterFields, params, of };
}

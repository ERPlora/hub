// The business's own fields in the list of the records that take them. The list adds `columns` to its table's (each one
// goes in the download only: the table never paints it), `filterFields` to its filters (the choices and the yes or no)
// and `params(filters)` to what it asks the server; its search already looks into the text ones there.
import type { DataTableColumn, DataTableFilterField, DataTableFilters } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { computed, type ComputedRef } from 'vue';

import type { CustomFieldRow } from '../operations/custom_fields';
import { useBaseI18n } from './i18n';

const PREFIX = 'field:';

export interface CustomFieldList<Row> {
  columns: ComputedRef<DataTableColumn<Row>[]>;
  filterFields: ComputedRef<DataTableFilterField[]>;
  params: (filters: DataTableFilters) => { field_filters?: string[] };
}

export function useCustomFieldList<Row>(entity: string): CustomFieldList<Row> {
  const { t } = useBaseI18n();
  const { data } = useLive('base.custom_field.list', { entity, is_active: true, sort: 'sort_order', limit: 100 });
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

  return { columns, filterFields, params };
}

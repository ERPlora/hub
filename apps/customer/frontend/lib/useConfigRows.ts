// What the three configuration lists of Customers (Groups, Tags and Custom fields) do with a row: «Edit» and a tap on
// the row open it in its window at an address of its own, for whoever configures the customers; «Delete» asks in its
// own dialog. «Add» is `create`: the same window, empty and without an address.
import { type DataTableAction, useRecordWindow } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { computed, type Ref, ref } from 'vue';

import { useCustomerI18n } from './useCustomerI18n';

interface ConfigRow {
  id: string;
  name: string;
}

export interface ConfigRowsOptions<Row extends ConfigRow> {
  /** The read of one row by its id, for a link to one the list does not show. */
  detail: 'customer.group.detail' | 'customer.tag.detail' | 'customer.field.detail';
  rows: () => readonly Row[];
  /** The key of what a failed read says without words of its own. */
  readError: string;
  canConfigure: Ref<boolean>;
  canDelete: Ref<boolean>;
}

export function useConfigRows<Row extends ConfigRow>(options: ConfigRowsOptions<Row>) {
  const { t } = useCustomerI18n();
  const client = useLiveClient();
  const window = useRecordWindow<Row>({
    rows: options.rows,
    read: (id) => client.api.call(options.detail, { id }) as Promise<unknown> as Promise<Row>,
    readError: () => t(options.readError),
    allowed: () => options.canConfigure.value,
  });
  const actions = computed<DataTableAction<Row>[]>(() => [
    ...(options.canConfigure.value ? [{ id: 'edit', label: t('customer.common.edit'), icon: 'ion:create-outline' }] : []),
    ...(options.canDelete.value ? [{ id: 'delete', label: t('customer.common.delete'), icon: 'ion:trash-outline', color: 'danger' }] : []),
  ]);
  const deleting = ref<{ id: string; name: string } | null>(null);

  function onAction(event: { actionId: string; row: Row }): void {
    if (event.actionId === 'edit') window.show(event.row);
    if (event.actionId === 'delete') deleting.value = { id: event.row.id, name: event.row.name };
  }

  return { ...window, actions, deleting, onAction };
}

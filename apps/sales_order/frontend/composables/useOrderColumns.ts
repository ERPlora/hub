// The columns of the orders (SALES_ORDER-F08): what each says and what leaves first when the table's box is narrow
// (the number names the row and never leaves); the state is the list's filter.
import type { DataTableColumn } from '@erplora/ui/components';
import { computed, type ComputedRef } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import type { OrderRow } from '../../../../frontend/generated/operation-types/sales_order';

const STATUSES = ['pending', 'invoiced', 'cancelled'] as const;

export function useOrderColumns(): ComputedRef<DataTableColumn<OrderRow>[]> {
  const { t } = useBaseI18n();
  return computed(() => [
    { key: 'number', label: t('sales_order.orders.columns.number'), sortable: true, minWidth: '8rem' },
    { key: 'created_at', label: t('sales_order.orders.columns.date'), cell: 'date', sortable: true, priority: 6 },
    {
      key: 'customer_name',
      label: t('sales_order.orders.columns.customer'),
      cell: 'customer',
      sortable: true,
      priority: 1,
      // The list says «Deleted customer» where the customer was erased: the file says it too.
      exportOptions: [{ value: '', label: t('sales_order.deletedCustomer') }],
    },
    { key: 'taken_by_name', label: t('sales_order.orders.columns.rep'), priority: 7 },
    { key: 'delivery_date', label: t('sales_order.orders.columns.delivery'), cell: 'delivery', sortable: true, priority: 5 },
    { key: 'total_amount', label: t('sales_order.orders.columns.total'), cell: 'total', align: 'right', sortable: true, priority: 3 },
    // The total cell marks an estimate («≈», while a line waits for its kilos); the file says it in words.
    {
      key: 'estimated',
      label: t('sales_order.orders.columns.estimated'),
      exportOnly: true,
      exportOptions: [
        { value: 'true', label: t('sales_order.orders.estimated') },
        { value: 'false', label: '' },
      ],
    },
    {
      key: 'status',
      label: t('sales_order.orders.columns.status'),
      cell: 'status',
      sortable: true,
      priority: 2,
      filter: { type: 'select', options: STATUSES.map((value) => ({ value, label: t(`sales_order.status.${value}`) })) },
    },
  ]);
}

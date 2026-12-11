import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { mountSalesOrder } from '../__tests__/mount-sales-order';
import { useOrderColumns } from './useOrderColumns';

describe('the columns of the orders (SALES_ORDER-F08)', () => {
  it('are the number, the date, the customer, the sales rep, the delivery, the total and the state, filtered by state', async () => {
    let columns!: ReturnType<typeof useOrderColumns>;
    const Host = defineComponent({
      setup() {
        columns = useOrderColumns();
        return () => h('div');
      },
    });
    await mountSalesOrder(Host, { locale: 'es' });
    expect(columns.value.map((column) => [column.key, column.label, column.sortable ?? false])).toEqual([
      ['number', 'Número', true],
      ['created_at', 'Fecha', true],
      ['customer_name', 'Cliente', true],
      ['taken_by_name', 'Comercial', false],
      ['delivery_date', 'Entrega', true],
      ['total_amount', 'Total', true],
      ['status', 'Estado', true],
    ]);
    const status = columns.value.at(-1)!;
    expect(status.filter).toEqual({
      type: 'select',
      options: [
        { value: 'pending', label: 'Pendiente de entrega' },
        { value: 'invoiced', label: 'Facturado' },
        { value: 'cancelled', label: 'Cancelado' },
      ],
    });
  });
});

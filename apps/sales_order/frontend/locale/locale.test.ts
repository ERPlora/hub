// Sales orders' UI texts: English source + Spanish. Same keys, placeholders and plural forms in both languages,
// nothing empty, every key a page or a component of the app uses exists, and the screen's words are the WORKBOOK's.
import { describe, it } from 'vitest';

import { appCatalogues, expectWords, itChecksAppCatalogues } from '../../../../base/frontend/__tests__/app-catalogues';
import en from './en.json';
import es from './es.json';

const CATALOGUES = appCatalogues('sales_order', en, es);

describe('sales_order catalogues (en source + es)', () => {
  itChecksAppCatalogues(CATALOGUES, {
    placeholders: 'and plural forms',
    sameInBoth: { 'sales_order.breakdown.total': 'the same word in both languages', 'sales_order.orders.columns.total': 'the same word in both languages' },
  });

  it('say what the WORKBOOK’s screens say', () => {
    expectWords(CATALOGUES, [
      ['sales_order.title', 'Sales orders', 'Pedidos de venta'],
      ['sales_order.new.title', 'New order', 'Nuevo pedido'],
      ['sales_order.customers.search', 'Search customer or tax ID…', 'Buscar cliente o NIF…'],
      ['sales_order.products.usual', 'Usual', 'Habitual'],
      ['sales_order.products.repeat', 'Repeat the last order', 'Repetir el último pedido'],
      ['sales_order.panel.save', 'Save order', 'Guardar pedido'],
      ['sales_order.panel.deliver', 'Deliver and invoice', 'Entregar y facturar'],
      ['sales_order.deliver.weighTitle', 'Weigh', 'Pesar'],
      ['sales_order.deliver.kilos', 'Real kilos', 'Kilos reales'],
      ['sales_order.deliver.how', 'How is it paid?', '¿Cómo se cobra?'],
      ['sales_order.deliver.issue', 'Issue invoice', 'Emitir factura'],
      ['sales_order.orders.search', 'Search order or customer…', 'Buscar pedido o cliente…'],
      ['sales_order.status.pending', 'Pending delivery', 'Pendiente de entrega'],
      ['sales_order.deletedCustomer', 'Deleted customer', 'Cliente borrado'],
    ]);
  });
});

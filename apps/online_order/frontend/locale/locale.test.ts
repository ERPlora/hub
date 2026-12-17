// Online orders' UI texts: English source + Spanish. This test is their guardrail: same keys and placeholders in both
// languages, nothing empty, every key a page or a component of the app uses exists, and the screen's words are the
// WORKBOOK's.
import { describe, expect, it } from 'vitest';

import { appCatalogues, itChecksAppCatalogues } from '../../../../base/frontend/__tests__/app-catalogues';
import en from './en.json';
import es from './es.json';

const CATALOGUES = appCatalogues('online_order', en, es);
const { ES } = CATALOGUES;

describe('online_order catalogues (en source + es)', () => {
  itChecksAppCatalogues(CATALOGUES, { placeholders: 'only' });

  it('say what the WORKBOOK’s screen says', () => {
    expect(ES.get('online_order.title')).toBe('Pedidos online');
    expect(ES.get('online_order.tabs.label')).toBe('Secciones de Pedidos online');
    expect(ES.get('online_order.qrCodes.print')).toBe('Imprimir hoja');
    expect(ES.get('online_order.qrCodes.actions.regenerate')).toBe('Regenerar QR');
    expect(ES.get('online_order.qrCodes.actions.generate')).toBe('Generar QR');
    expect(ES.get('online_order.qrCodes.actions.view')).toBe('Ver QR');
    expect(ES.get('online_order.qrCodes.window.download')).toBe('Descargar PDF');
    expect(ES.get('online_order.qrCodes.window.print')).toBe('Imprimir en A4');
    expect(ES.get('online_order.qrCodes.window.ticket')).toBe('Imprimir en la impresora de tiques');
    expect(ES.get('online_order.qrCodes.window.table')).toBe('QR de la mesa {number}');
    expect(ES.get('online_order.qrCodes.generateMissing')).toBe('Generar los QR que faltan');
    expect(ES.get('online_order.qrCodes.empty')).toBe('Aún no hay mesas');
    expect(ES.get('online_order.qrCodes.goToTables')).toBe('Ir a Mesas');
    expect(ES.get('online_order.qrCodes.printFailed')).toBe('No se ha podido imprimir la hoja.');
    expect(ES.get('online_order.sheet.scan')).toBe('Escanea para pedir');
    expect(ES.get('online_order.orders.reject.titleDeletedTable')).toBe('¿Rechazar el pedido de una mesa borrada?');
    expect(ES.get('online_order.orders.actions.accept')).toBe('Aceptar');
    expect(ES.get('online_order.orders.actions.reject')).toBe('Rechazar');
    expect(ES.get('online_order.orders.reject.title')).toBe('¿Rechazar el pedido de la mesa {number}?');
    expect(ES.get('online_order.orders.deletedTable')).toBe('Mesa borrada');
    expect(ES.get('online_order.orders.empty')).toBe('No hay pedidos por aceptar');
    expect(ES.get('online_order.orders.emptyMessage')).toBe('Los pedidos de las mesas sin cuenta abierta y los encargos aparecerán aquí.');
    expect(ES.get('online_order.sent.title')).toBe('Tus pedidos');
    expect(ES.get('online_order.sent.pending')).toBe('Pendiente');
    expect(ES.get('online_order.sent.pendingMessage')).toBe('El local lo confirmará enseguida.');
    expect(ES.get('online_order.sent.accepted')).toBe('Aceptado');
    expect(ES.get('online_order.sent.acceptedMessage')).toBe('Ya está en la cuenta de la mesa y va a cocina.');
    expect(ES.get('online_order.sent.rejected')).toBe('Rechazado');
    expect(ES.get('online_order.sent.rejectedMessage')).toBe('El local no lo ha aceptado. Pide ayuda al personal.');
    expect(ES.get('online_order.settings.deliveryOrders')).toBe('Encargos a domicilio');
    expect(ES.get('online_order.share.title')).toBe('Dirección para encargar');
    expect(ES.get('online_order.zones.title')).toBe('Zonas de reparto');
    expect(ES.get('online_order.zones.add')).toBe('Añadir zona');
    expect(ES.get('online_order.zones.delete.title')).toBe('¿Eliminar la zona {name}?');
    expect(ES.get('online_order.zones.none')).toBe('Sin zonas de reparto, nadie puede encargar a domicilio.');
  });
});

// Redsys's UI texts: English source + Spanish. This test is their guardrail: same keys and placeholders in both
// languages, nothing empty, every key a page of the app uses exists, and the Settings screen's words are the WORKBOOK's.
import { describe, it } from 'vitest';

import { appCatalogues, expectWords, itChecksAppCatalogues } from '../../../../base/frontend/__tests__/app-catalogues';
import en from './en.json';
import es from './es.json';

const CATALOGUES = appCatalogues('redsys', en, es);

describe('redsys catalogues (en source + es)', () => {
  itChecksAppCatalogues(CATALOGUES, {
    placeholders: 'only',
    sameInBoth: {
      'redsys.title': 'the name of the app, Redsys in every language',
      'redsys.settings.terminal': 'the word the bank uses in both languages',
    },
  });

  it('say what the WORKBOOK’s Settings screen says', () => {
    expectWords(CATALOGUES, [
      ['redsys.settings.merchantCode', 'Merchant code (FUC)', 'Código de comercio (FUC)'],
      ['redsys.settings.key', 'Secret key', 'Clave secreta'],
      [
        'redsys.settings.keyHint',
        'The signing key from the Redsys portal. There, turn on the online notification by HTTP and synchronous.',
        'La clave de firma del portal de Redsys. Activa allí la notificación online por HTTP y síncrona.',
      ],
      ['redsys.settings.keySaved', 'Saved', 'Guardada'],
      ['redsys.settings.keyUnavailable', 'The secret key cannot be saved right now.', 'No se puede guardar la clave secreta en este momento.'],
      ['redsys.settings.environment', 'Environment', 'Entorno'],
      ['redsys.settings.environments.test', 'Test', 'Pruebas'],
      ['redsys.settings.environments.live', 'Live', 'Real'],
      ['redsys.settings.tablePayments', 'Pay the check from the table', 'Pagar la cuenta desde la mesa'],
      [
        'redsys.settings.tablePaymentsHint',
        "The customer sees their check on their table's page and pays it by card.",
        'El cliente ve su cuenta en la página de su mesa y la paga con tarjeta.',
      ],
      [
        'redsys.settings.testing',
        'You are in test: customers see the payment, but nothing is charged.',
        'Estás en pruebas: los clientes ven el pago, pero no se cobra nada.',
      ],
      ['redsys.settings.save', 'Save', 'Guardar'],
      ['redsys.settings.loading', 'Loading…', 'Cargando…'],
      ['redsys.settings.loadError', 'The settings could not be loaded.', 'No se han podido cargar los ajustes.'],
      ['redsys.settings.retry', 'Retry', 'Reintentar'],
      ['redsys.settings.reconnecting', 'Reconnecting…', 'Reconectando…'],
    ]);
  });
});

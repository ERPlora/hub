// The chat app's UI texts: English source + Spanish, kept by hand next to the pages. Same keys and placeholders in both
// languages, nothing empty, every key a page or a component uses exists, and the WORKBOOK's words are kept as written.
import { describe, expect, it } from 'vitest';

import { appCatalogues, itChecksAppCatalogues } from '../../../../base/frontend/__tests__/app-catalogues';
import en from './en.json';
import es from './es.json';

const CATALOGUES = appCatalogues('chat', en, es);
const { ES } = CATALOGUES;

describe('chat catalogues (en source + es)', () => {
  itChecksAppCatalogues(CATALOGUES, {
    placeholders: 'only',
    sameInBoth: {
      'chat.settings.title': 'the app’s name, «Chat», in both languages',
      'chat.door.title': 'the app’s name, «Chat», in both languages',
      'chat.conversations.title': 'the app’s name, «Chat», in both languages',
      'chat.bar.label': 'the topbar’s button is the app’s name, «Chat», in both languages',
      'chat.website.visible': '«Visible» is spelt the same in both languages',
    },
  });

  it('keep the WORKBOOK’s words for the settings', () => {
    expect(ES.get('chat.settings.title')).toBe('Chat');
    expect(ES.get('chat.settings.save')).toBe('Guardar');
    expect(ES.get('chat.settings.saved')).toBe('Ajustes guardados.');
    expect(ES.get('chat.settings.retry')).toBe('Reintentar');
    expect(ES.get('chat.settings.forbidden')).toBe('No tienes permiso');
    expect(ES.get('chat.settings.appInactive')).toBe('Esta app no está activa en este negocio');
    expect(ES.get('chat.page.title')).toBe('Página del chat');
    expect(ES.get('chat.page.switch')).toBe('Abierta a los clientes');
    expect(ES.get('chat.page.open')).toBe('Abierta');
    expect(ES.get('chat.page.closed')).toBe('Cerrada');
    expect(ES.get('chat.page.qr')).toBe('Código QR de la página del chat');
    expect(ES.get('chat.website.title')).toBe('Botón del chat en la web');
    expect(ES.get('chat.website.visible')).toBe('Visible');
    expect(ES.get('chat.website.hidden')).toBe('Oculto');
  });

  it('keep the WORKBOOK’s words for the customer’s page', () => {
    expect(ES.get('chat.door.closed')).toBe('El chat de {business} no está disponible');
    expect(ES.get('chat.door.toWebsite')).toBe('Ir a la web');
    expect(ES.get('chat.start.email')).toBe('Correo electrónico');
    expect(`${ES.get('chat.start.privacy')} ${ES.get('chat.start.privacyLink')}.`).toBe(
      'Tus datos los usará {business} para contestarte, y ERPlora los tratará por encargo de {business}. Lee la ' +
        'política de privacidad.',
    );
    expect(ES.get('chat.door.conversation')).toBe('Chat con {business}');
    expect(ES.get('chat.door.emptyHeading')).toBe('¿En qué podemos ayudarte?');
  });

  it('keep the WORKBOOK’s words for the emails of the conversation', () => {
    expect(ES.get('chat.emails.on')).toBe('Te mandamos cada respuesta a tu correo.');
    expect(ES.get('chat.emails.off')).toBe('No recibes correos de esta conversación.');
    expect(ES.get('chat.emails.resume')).toBe('Volver a recibirlos');
    expect(ES.get('chat.emails.ask')).toBe('¿Dejar de recibir correos de esta conversación?');
    expect(ES.get('chat.emails.stop')).toBe('Dejar de recibirlos');
    expect(ES.get('chat.emails.cancel')).toBe('Cancelar');
  });

  it('keep the WORKBOOK’s words for the team’s conversations', () => {
    expect(ES.get('chat.conversations.title')).toBe('Chat');
    expect(ES.get('chat.conversations.status.open')).toBe('Abierta');
    expect(ES.get('chat.conversations.status.closed')).toBe('Cerrada');
    expect(ES.get('chat.conversations.empty')).toBe('Todavía no hay ninguna conversación.');
    expect(ES.get('chat.conversations.noResults')).toBe('Ninguna conversación coincide.');
    expect(ES.get('chat.conversations.retry')).toBe('Reintentar');
    expect(ES.get('chat.conversations.forbidden')).toBe('No tienes permiso');
    expect(ES.get('chat.conversations.appInactive')).toBe('Esta app no está activa en este negocio');
    expect(ES.get('chat.team.noEmails')).toBe('No recibe correos de esta conversación');
    expect(ES.get('chat.team.noRepliesLeft')?.split(' | ')[1]).toBe(
      'El equipo ha mandado {count} mensajes seguidos. Podrás escribir de nuevo cuando el cliente conteste.',
    );
  });

  it('say what a field lacks in the server’s own words', () => {
    expect(ES.get('chat.start.emailRequired')).toBe('Escribe tu correo.');
    expect(ES.get('chat.start.emailInvalid')).toBe('Escribe una dirección de correo válida.');
  });
});

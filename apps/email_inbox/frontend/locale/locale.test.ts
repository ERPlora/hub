// The email inbox's UI texts: English source + Spanish, kept by hand next to the pages. Same keys and placeholders in
// both languages, nothing empty, every key a page, a component or a helper uses exists, and the WORKBOOK's words of
// each screen are kept word for word.
import { describe, expect, it } from 'vitest';

import { appCatalogues, itChecksAppCatalogues } from '../../../../base/frontend/__tests__/app-catalogues';
import en from './en.json';
import es from './es.json';

const CATALOGUES = appCatalogues('email_inbox', en, es);
const { EN, ES } = CATALOGUES;

describe('email_inbox catalogues (en source + es)', () => {
  itChecksAppCatalogues(CATALOGUES, {
    placeholders: 'and plural forms',
    sameInBoth: {
      'email_inbox.composer.cc': '«Cc» is the same word in Spanish',
      'email_inbox.compose.cc': '«Cc» is the same word in Spanish',
      'email_inbox.thread.cc': '«Cc» is the same word in Spanish',
      'email_inbox.inbox.chatMark': '«Chat» is the same word in Spanish',
      'email_inbox.inbox.filters.no': '«No» is the same word in Spanish',
    },
  });

  it('name every status of a conversation and of an account the server knows', () => {
    for (const status of ['open', 'pending', 'closed']) expect(EN.has(`email_inbox.status.${status}`), status).toBe(true);
    for (const status of ['connected', 'importing', 'password_rejected', 'unreachable']) {
      expect(EN.has(`email_inbox.settings.status.${status}`), status).toBe(true);
    }
  });

  it('keep the WORKBOOK’s words of «Connect an account»', () => {
    expect(ES.get('email_inbox.connect.looking')).toBe('Buscando la configuración…');
    expect(ES.get('email_inbox.connect.appPassword')).toBe('Contraseña de aplicación');
    expect(ES.get('email_inbox.connect.google.title')).toBe('Google pide una contraseña de aplicación');
    expect(['verification', 'page', 'create', 'paste'].map((step) => ES.get(`email_inbox.connect.google.steps.${step}`))).toEqual([
      'Enciende la verificación en dos pasos de tu cuenta de Google.',
      'Abre la página de contraseñas de aplicación con la cuenta de Google de este buzón.',
      'Crea una contraseña de aplicación.',
      'Pégala aquí.',
    ]);
    expect(ES.get('email_inbox.connect.google.open')).toBe('Crear una contraseña de aplicación');
    expect(ES.get('email_inbox.connect.advanced')).toBe('Configuración avanzada');
    expect(ES.get('email_inbox.connect.notFound')).toBe('No hemos encontrado el servidor de este dominio: escríbelo con su puerto.');
    expect(ES.get('email_inbox.connect.microsoft')).toBe('Las cuentas de Microsoft 365 y Outlook.com todavía no se pueden conectar.');
  });

  it('keep the WORKBOOK’s words of each screen', () => {
    expect(ES.get('email_inbox.title')).toBe('Bandeja de correo');
    expect(ES.get('email_inbox.settingsTitle')).toBe('Cuentas de correo');
    expect(ES.get('email_inbox.inbox.search')).toBe('Buscar contacto o texto…');
    expect(ES.get('email_inbox.inbox.noAccounts')).toBe('Todavía no hay ninguna cuenta de correo.');
    expect(ES.get('email_inbox.inbox.noAccess')).toBe('No tienes acceso a ninguna cuenta de correo.');
    expect(ES.get('email_inbox.conversation.noAccess')).toBe('No tienes acceso a esta cuenta de correo.');
    expect(ES.get('email_inbox.conversation.loadError')).toBe('No se pudo cargar la conversación');
    expect(ES.get('email_inbox.thread.quoted')).toBe('Ver texto citado');
    expect(ES.get('email_inbox.thread.fromOtherProgram')).toBe('Desde otro programa');
    expect(ES.get('email_inbox.settings.status.importing')).toBe('Leyendo los últimos 30 días…');
    expect(ES.get('email_inbox.settings.disconnected')).toBe('Cuenta desconectada.');
  });
});

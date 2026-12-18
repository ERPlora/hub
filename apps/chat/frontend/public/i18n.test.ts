// The chat page's words: the chat's own (`chat.*`) and the support chat's (`supportChat.*`, its box and thread), in the
// language the page's HTML names, English for any other.
import { describe, expect, it } from 'vitest';

import { chatPageI18n } from './i18n';

describe('chatPageI18n', () => {
  it('speaks the page’s language, with the chat’s words and the support chat’s', () => {
    const { t } = chatPageI18n('es').global;
    expect(t('chat.door.loading')).toBe('Cargando el chat…');
    expect(t('supportChat.send')).toBe('Enviar');
  });

  it('speaks English for a language it does not have', () => {
    const { t } = chatPageI18n('fr-FR').global;
    expect(t('chat.door.loading')).toBe('Loading the chat…');
    expect(t('supportChat.placeholder')).toBe('Write a message…');
  });
});

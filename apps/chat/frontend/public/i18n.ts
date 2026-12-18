// The chat page's words, in the language of its HTML (`spa-config`): the chat's own and the support chat's, whose box
// and thread the page paints with Bootstrap.
import { createShellI18n, SUPPORT_CHAT_WORDS } from '../lib/ui-parts';
import en from '../locale/en.json';
import es from '../locale/es.json';

export function chatPageI18n(language: string) {
  return createShellI18n({
    locale: language,
    messages: { en: { ...en, ...SUPPORT_CHAT_WORDS.en }, es: { ...es, ...SUPPORT_CHAT_WORDS.es } },
  });
}

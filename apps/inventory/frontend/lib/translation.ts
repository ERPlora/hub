/** The languages of the public pages. A business writes its catalogue in one and gives the other one as a translation. */
const PUBLIC_LANGUAGES = ['en', 'es'];

/** The language a business's translations are written in: the public pages' language it does not write in. */
export function translationLanguage(business: string): string {
  const own = business || 'en';
  return PUBLIC_LANGUAGES.find((code) => code !== own) ?? own;
}

/** A language's name in the language of the screen («inglés» on a Spanish screen, «Spanish» on an English one). */
export function languageName(code: string, locale: string): string {
  return new Intl.DisplayNames([locale], { type: 'language' }).of(code) ?? code;
}

/** The translated texts that changed, as the API takes them: trimmed, and an emptied one is sent empty to remove it. */
export function translationChanges(
  now: { translatedName: string; translatedDescription: string },
  was: { translatedName: string; translatedDescription: string },
): { translated_name?: string; translated_description?: string } {
  return {
    ...(now.translatedName !== was.translatedName ? { translated_name: now.translatedName.trim() } : {}),
    ...(now.translatedDescription !== was.translatedDescription ? { translated_description: now.translatedDescription } : {}),
  };
}

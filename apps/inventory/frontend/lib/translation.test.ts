import { describe, expect, it } from 'vitest';

import { languageName, translationChanges, translationLanguage } from './translation';

describe('translationLanguage', () => {
  it('is the public pages language the business does not write in', () => {
    expect(translationLanguage('es')).toBe('en');
    expect(translationLanguage('en')).toBe('es');
    expect(translationLanguage('')).toBe('es');
  });
});

describe('languageName', () => {
  it('names a language in the language of the screen', () => {
    expect(languageName('en', 'es')).toBe('inglés');
    expect(languageName('es', 'en')).toBe('Spanish');
  });
});

describe('translationChanges', () => {
  const was = { translatedName: 'Coffee', translatedDescription: '' };

  it('sends the translated texts that changed, trimmed, and nothing that did not', () => {
    expect(translationChanges({ translatedName: ' Iced coffee ', translatedDescription: '' }, was)).toEqual({
      translated_name: 'Iced coffee',
    });
  });

  it('an emptied text is sent empty, so that it is removed', () => {
    expect(translationChanges({ translatedName: '', translatedDescription: '' }, was)).toEqual({ translated_name: '' });
  });

  it('nothing changed sends nothing', () => {
    expect(translationChanges({ ...was }, was)).toEqual({});
  });
});

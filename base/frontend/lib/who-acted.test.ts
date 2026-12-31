import { createShellI18n } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import en from '../locale/en.json';
import es from '../locale/es.json';
import type { Translate } from './translate';
import { AGENT, byWhom, whoDidIt } from './who-acted';

const reader = (locale: 'en' | 'es'): Translate => createShellI18n({ locale, messages: { en, es } }).global.t as Translate;

describe('who did something, as a screen says it', () => {
  it('names a person, on their own and inside a sentence', () => {
    expect(whoDidIt(reader('es'), 'Marta Ruiz', false)).toBe('Marta Ruiz');
    expect(byWhom(reader('es'), 'Marta Ruiz', false)).toBe('Marta Ruiz');
  });

  it.each([
    ['en', 'ERPlora Agent', 'the ERPlora Agent'],
    ['es', 'Agente de ERPlora', 'el Agente de ERPlora'],
  ] as const)('names the agent in %s', (locale, alone, inside) => {
    expect(whoDidIt(reader(locale), AGENT, false)).toBe(alone);
    expect(byWhom(reader(locale), AGENT, false)).toBe(inside);
  });

  it.each([
    ['en', 'Done by the platform', 'the platform'],
    ['es', 'Lo hizo la plataforma', 'la plataforma'],
  ] as const)('says in %s that the platform did it, never its mark', (locale, alone, inside) => {
    for (const mark of ['system', 'flow_run:0199e7a0', '']) {
      expect(whoDidIt(reader(locale), mark, true)).toBe(alone);
      expect(byWhom(reader(locale), mark, true)).toBe(inside);
    }
  });
});

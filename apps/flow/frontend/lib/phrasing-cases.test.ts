// The screens and the server say an automation with the same words: `phrasing-cases.json` holds what each trigger and
// each step is called, and both this file and the server's `tests/test_phrasing.py` read it. A phrase that changes
// here changes there.
import { describe, expect, it } from 'vitest';

import { phrasingIn } from '../__tests__/phrasing';
import type { CatalogEventOut, CatalogOut } from '../../../../frontend/generated/operation-types/flow';
import type { Step, Trigger } from './document';
import { describeStep, describeTrigger } from './phrasing';
import cases from './phrasing-cases.json';
import { catalogOf, eventOf } from '../__tests__/catalog';

type Language = 'en' | 'es';

/** ICU versions differ on the space before «PM»; the server's Babel writes a narrow no-break one. */
const plain = (text: string): string => text.replace(/\s/g, ' ');

/** The apps the server names by itself, as the catalog names them to the screens. */
function catalog(language: Language): CatalogOut {
  const events = Object.entries(cases.apps[language]).map(([app, app_name]) => ({ name: `${app}.x.y`, app, app_name }));
  return catalogOf({ events });
}

describe('the cases the screens share with the server', () => {
  it.each(cases.triggers)('$language: a trigger is «$said»', ({ language, trigger, said }) => {
    expect(plain(describeTrigger(trigger as Trigger, catalog(language as Language), phrasingIn(language as Language)))).toBe(said);
  });

  it.each(cases.steps)('$language: a step is «$said»', (shared) => {
    const step = shared.step as unknown as Step;
    const { steps: before = [], event } = shared as { steps?: unknown[]; event?: { name: string; choices: CatalogEventOut['choices'] } };
    const named = catalog(shared.language as Language);
    const listing = event ? { ...named, events: [...named.events, eventOf({ ...event, app: 'x', app_name: 'X' })] } : named;
    expect(plain(describeStep(step, { steps: [...before, step] as Step[], catalog: listing, p: phrasingIn(shared.language as Language), event: event?.name }))).toBe(shared.said);
  });
});

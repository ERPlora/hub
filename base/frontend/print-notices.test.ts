// A paper sent to Printing's queue may wait there for a device, and only `base/frontend/lib/print-queued.ts` knows to
// say so instead of «Sent to …». An app's catalogue that says in its own words that a paper went to a printer claims a
// paper nobody may print: this guard reads every catalogue of the Hub's frontends for such a sentence outside
// `base.print`.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const HUB = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SAID_SENT: Record<string, RegExp> = {
  en: /\b(sent|went|gone)\b[^.]{0,30}\bto\b[^.]{0,20}\bprinter\b|\bsent to \{printer\}/i,
  es: /\b(enviad[oa]s?|mandad[oa]s?|ha ido)\b[^.]{0,30}\ba\b[^.]{0,20}\bimpresora\b|\benviad[oa] a \{printer\}/i,
};

type Catalogue = Record<string, unknown>;

function sentences(node: unknown, path = ''): [string, string][] {
  if (typeof node === 'string') return [[path, node]];
  if (!node || typeof node !== 'object') return [];
  return Object.entries(node as Catalogue).flatMap(([key, value]) => sentences(value, path ? `${path}.${key}` : key));
}

/** The keys of `catalogue` (in `language`) that say a paper went to a printer, outside the common notice. */
export function ownSentNotices(catalogue: Catalogue, language: string): string[] {
  return sentences(catalogue)
    .filter(([key, text]) => !key.startsWith('base.print.') && SAID_SENT[language].test(text))
    .map(([key]) => key);
}

function catalogues(language: string): [string, Catalogue][] {
  const apps = readdirSync(join(HUB, 'apps')).map((app) => join(HUB, 'apps', app, 'frontend', 'locale', `${language}.json`));
  return [join(HUB, 'base', 'frontend', 'locale', `${language}.json`), ...apps].flatMap((file) => {
    try {
      return [[file.slice(HUB.length + 1), JSON.parse(readFileSync(file, 'utf8')) as Catalogue]];
    } catch {
      return [];
    }
  });
}

describe('guardrail: only the common notice says that a paper went to a printer (base-print-notices)', () => {
  it('counts an own «sent to the printer» in English and Spanish, and nothing else', () => {
    const en = {
      a: { queued: 'Report sent to the printer {printer}.', other: 'Ticket {number} sent to the receipt printer again.' },
      b: { tested: 'Test page sent to the queue of {name}.', mail: 'Sent to {to} on {date}' },
      base: { print: { queued: 'Sent to {printer}.' } },
    };
    const es = {
      a: { queued: 'Informe enviado a la impresora de recibos.', other: 'La comanda {number} se ha mandado otra vez a la impresora.' },
      b: { tested: 'Hoja de prueba enviada a la cola de {name}.', mail: 'Enviado a {to} el {date}' },
    };
    expect(ownSentNotices(en, 'en')).toEqual(['a.queued', 'a.other']);
    expect(ownSentNotices(es, 'es')).toEqual(['a.queued', 'a.other']);
  });

  it.each(['en', 'es'])('no catalogue of the Hub says it in its own words (%s)', (language) => {
    const found = catalogues(language);
    expect(found.length, 'the catalogues were read').toBeGreaterThan(10);
    const own = Object.fromEntries(found.map(([file, catalogue]) => [file, ownSentNotices(catalogue, language)]).filter(([, keys]) => keys.length));
    expect(own, 'say it with sayQueued or queuedNotice of base/frontend/lib/print-queued.ts').toEqual({});
  });
});

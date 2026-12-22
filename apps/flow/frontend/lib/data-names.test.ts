// «Which data?» (WORKBOOK FLOW-F11): whoever builds an automation picks a datum by its name alone, so no two on the list
// read the same (hub#3384). What each action and each event leaves is checked over the whole catalog by the server's
// tests/test_data_names_apart.py; here, what the editor adds by itself to each kind of step.
import { describe, expect, it } from 'vitest';

import { phrasingIn } from '../__tests__/phrasing';
import type { CatalogOut } from '../operations/catalog';
import type { Step } from '../operations/document';
import { dataChoices, NOTIFY_OPERATION } from './document';
import { fieldLabel, pathLabel } from './phrasing';

const MESSAGE = { name: NOTIFY_OPERATION, kind: 'command', app: 'whatsapp_inbox', app_name: 'WhatsApp inbox', description: '', fields: [], outputs: ['id', 'origin', 'source', 'status', 'error_code'] };
const CATALOG = { events: [], actions: [MESSAGE] } as unknown as CatalogOut;
const OPTIONS = { run_if: { 'input.total': { gt: 1 } }, on_error: 'continue' } as const;

const STEPS: Record<string, Step> = {
  'a WhatsApp to a customer': { id: 's1', kind: 'command', operation: NOTIFY_OPERATION, params: {}, ...OPTIONS },
  'a call to another system': { id: 's1', kind: 'http', method: 'GET', url: 'https://api.example.com', headers: {}, body: '', timeout: 10, ...OPTIONS },
  'a question to someone': { id: 's1', kind: 'ask', title: 'Go?', details: '', role: '', hours: 72, on_no: 'stop', on_timeout: 'no', run_if: OPTIONS.run_if },
  'a request to the assistant': { id: 's1', kind: 'assistant', prompt: 'Book it', tools: [], mode: 'ask', max_rounds: 6, ...OPTIONS },
};

/** The names «Which data?» gives, in `language`, to what `step` leaves. */
function names(step: Step, language: 'en' | 'es'): string[] {
  const w = { steps: [step], catalog: CATALOG, p: phrasingIn(language) };
  return dataChoices([step], 1, null, CATALOG).map((choice) => pathLabel(choice.path, w));
}

describe('the names of «Which data?» (hub#3384)', () => {
  it.each(Object.keys(STEPS))('%s: no two data it leaves read the same', (kind) => {
    for (const language of ['en', 'es'] as const) {
      const said = names(STEPS[kind], language);
      expect(said.length).toBeGreaterThan(2);
      expect(said.filter((name, at) => said.indexOf(name) !== at), language).toEqual([]);
    }
  });

  it('a comp of a sale is a «comp», as Sales calls it', () => {
    const said = (language: 'en' | 'es') => ['is_gift', 'gift_reason', 'gift_total'].map((name) => fieldLabel(name, phrasingIn(language)));
    expect(said('en')).toEqual(['Is comp', 'Comp reason', 'Comp total']);
    expect(said('es')).toEqual(['Es invitación', 'Motivo de la invitación', 'Total invitado']);
  });

  it('who wrote a WhatsApp message and where it came from go by a name each', () => {
    const step = STEPS['a WhatsApp to a customer'];
    expect(names(step, 'es')).toEqual(expect.arrayContaining(['1. Enviar un WhatsApp a un cliente › Quién lo escribió', '1. Enviar un WhatsApp a un cliente › Origen']));
    expect(names(step, 'en')).toEqual(expect.arrayContaining(['1. Send a WhatsApp to a customer › Who wrote it', '1. Send a WhatsApp to a customer › Source']));
  });

  it('a step that goes on after failing offers its error code once, though its action leaves one too', () => {
    const paths = dataChoices([STEPS['a WhatsApp to a customer']], 1, null, CATALOG).map((choice) => choice.path);
    expect(paths).toEqual(['steps.s1.id', 'steps.s1.origin', 'steps.s1.source', 'steps.s1.status', 'steps.s1.error_code', 'steps.s1.skipped', 'steps.s1.failed']);
  });
});

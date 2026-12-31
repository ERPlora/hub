// A WhatsApp template «Try it» says a step would send (WORKBOOK FLOW-F13, F31): the text the customer would read, with
// the data in its blanks, never the template as it is kept («{"name":…,"variables":[…]}»).
import { describe, expect, it } from 'vitest';

import { mountFlow, settle } from '../__tests__/mount-flow';
import TemplateSaid from './TemplateSaid.vue';

const OP = 'whatsapp_inbox.template.list';
const ROW = { id: 't1', name: 'recordatorio', language: 'es', category: 'UTILITY', status: 'APPROVED', body: 'Hola {{1}}, te esperamos {{2}}.', variables: 2 };
const page = (rows: unknown[]) => ({ rows, total: rows.length, limit: 100, offset: 0 });

async function said(value: unknown, rows: unknown[] = [ROW]) {
  const m = await mountFlow(TemplateSaid, { props: { value } });
  await settle();
  await m.live();
  const before = m.wrapper.text();
  await m.result(OP, page(rows));
  return { before, after: m.wrapper.text() };
}

describe('TemplateSaid', () => {
  it('says the text the customer would read, with each datum in its blank', async () => {
    const { before, after } = await said({ name: 'recordatorio', language: 'es', variables: ['Ana', 'mañana'] });
    expect(before).toBe('recordatorio · Ana, mañana');
    expect(after).toBe('Hola Ana, te esperamos mañana.');
  });

  it('tells apart the same template in two languages', async () => {
    const english = { ...ROW, id: 't2', language: 'en', body: 'Hi {{1}}, see you {{2}}.' };
    expect((await said({ name: 'recordatorio', language: 'en', variables: ['Ana', 'tomorrow'] }, [ROW, english])).after).toBe('Hi Ana, see you tomorrow.');
    expect((await said({ name: 'recordatorio', variables: ['Ana', 'mañana'] }, [ROW])).after).toBe('Hola Ana, te esperamos mañana.');
  });

  it('a template no longer among the approved ones is said by its name and its data', async () => {
    expect((await said({ name: 'old_one', language: 'es', variables: ['Ana'] }, [ROW])).after).toBe('old_one · Ana');
    expect((await said({ name: 'promo', language: 'es', variables: [] }, [])).after).toBe('promo');
  });
});

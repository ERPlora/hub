// «Add note» and «Activity» on the card (CUSTOMER-F05, F03): the note goes in with «Add» («Note
// added») and appears at the top of the activity by itself (the live query re-runs); the activity is
// newest first, 50 at a time, each entry with its title in the page language, its text, when and who. An amount
// is in the currency its entry carries, with the decimals the server counts; one without, in the business's
// (customer-business-currency).
import { formatDateTime } from '@erplora/ui/components';
import { toastSuccess } from '@erplora/ui/shell';
import { IonTextarea } from '@ionic/vue';
import { describe, expect, it } from 'vitest';

import { pageOf } from '../__tests__/fixtures';
import {
  business,
  errorFrame,
  flush,
  json,
  type MountOptions,
  mountCustomer,
  POLISH,
  refusal,
  sent,
  subId,
} from '../__tests__/mount-customer';
import en from '../locale/en.json';
import es from '../locale/es.json';
import type { ActivityRow } from '../../../../frontend/generated/operation-types/customer';
import ActivityPanel from './ActivityPanel.vue';

const entry = (id: string, kind: string, extra: Partial<ActivityRow> = {}): ActivityRow => ({
  id,
  customer_id: 'c1',
  kind,
  title: '',
  text: '',
  data: {},
  currency_decimals: null,
  related_id: '',
  related_type: '',
  actor: 'Ana',
  by_platform: false,
  created_at: '2026-10-02T10:00:00Z',
  ...extra,
});
const ACTIVITY = 'customer.activity.list';

async function setup(props: Record<string, unknown> = {}, options: MountOptions = {}) {
  const m = await mountCustomer(ActivityPanel, { props: { customerId: 'c1', canAddNote: true, ...props }, ...options });
  const call = await m.live();
  const note = () => m.wrapper.findComponent(IonTextarea);
  const items = () => m.wrapper.findAll('[data-testid="customer-activity-item"]');
  return { ...m, call, note, items };
}

describe('ActivityPanel: the currency of each amount (customer-business-currency)', () => {
  const texts = (s: Awaited<ReturnType<typeof setup>>) =>
    s.wrapper.findAll('.customer-activity__text').map((t) => t.text().replace(/\s/g, ' '));

  it('in Poland a purchase is in złoty; one recorded in euros keeps its euros; one without a currency, the business\'s', async () => {
    const s = await setup({}, { locale: 'es' });
    await s.result(s.call, 'base.business.get', business(POLISH));
    await s.result(
      s.call,
      ACTIVITY,
      pageOf([
        entry('a1', 'purchase_recorded', { data: { amount: 2550, currency: 'PLN' }, currency_decimals: 2 }),
        entry('a2', 'purchase_recorded', { data: { amount: 1000, currency: 'EUR' }, currency_decimals: 2 }),
        entry('a3', 'purchase_voided', { data: { amount: 1250 } }),
      ]),
    );
    expect(texts(s)).toEqual(['25,50 zł', '10,00 €', '12,50 zł']);
  });

  it('an amount of four figures groups its thousands, in both languages (hub#512)', async () => {
    const rows = pageOf([entry('a1', 'purchase_recorded', { data: { amount: 123456, currency: 'EUR' }, currency_decimals: 2 })]);
    const es = await setup({}, { locale: 'es' });
    await es.result(es.call, ACTIVITY, rows);
    expect(texts(es)).toEqual(['1.234,56 €']);

    const en = await setup();
    await en.result(en.call, ACTIVITY, rows);
    expect(texts(en)).toEqual(['€1,234.56']);
  });
});

describe('ActivityPanel: the activity', () => {
  it('follows the card\'s activity, 50 newest first', async () => {
    const s = await setup();
    expect(s.params(ACTIVITY)).toEqual([{ customer_id: 'c1', limit: 50, offset: 0 }]);
  });

  it('paints each entry with its title in the page language, its text, when and who', async () => {
    const s = await setup();
    await s.result(
      s.call,
      ACTIVITY,
      pageOf([
        entry('a1', 'note_added', { text: 'Prefers mornings' }),
        entry('a2', 'purchase_recorded', { data: { amount: 2550, currency: 'EUR' }, currency_decimals: 2 }),
        entry('a6', 'purchase_refunded', { text: 'One cup back', data: { amount: 1210, currency: 'EUR' }, currency_decimals: 2 }),
        entry('a3', 'consent_granted', { text: 'I want offers' }),
        entry('a4', 'appointment.visit', { title: 'Visit: haircut', actor: 'Luis' }),
        entry('a5', 'note_added', { title: 'From the flow', text: 'Auto', data: { author_name: 'Bot' } }),
      ]),
    );
    const read = (i: number) => s.items()[i];
    expect(read(0).get('.customer-activity__title').text()).toBe('Note added');
    expect(read(0).get('.customer-activity__text').text()).toBe('Prefers mornings');
    expect(read(0).get('.customer-activity__when').text()).toBe(`${formatDateTime('2026-10-02T10:00:00Z', 'en')} · by Ana`);
    expect(read(1).get('.customer-activity__title').text()).toBe('Purchase recorded');
    expect(read(1).get('.customer-activity__text').text()).toBe('€25.50');
    expect(read(2).get('.customer-activity__title').text()).toBe('Purchase refunded');
    expect(read(2).get('.customer-activity__text').text()).toBe('€12.10 · One cup back');
    expect(read(3).get('.customer-activity__title').text()).toBe('Consent given');
    expect(read(4).get('.customer-activity__title').text()).toBe('Visit: haircut');
    expect(read(5).get('.customer-activity__title').text()).toBe('From the flow');
    expect(read(5).get('.customer-activity__when').text()).toContain('by Bot');
  });

  it('a refund says how much came back next to its reason; a void keeps only its reason (hub#4687)', async () => {
    const s = await setup({}, { locale: 'es' });
    await s.result(
      s.call,
      ACTIVITY,
      pageOf([
        entry('a1', 'purchase_refunded', { text: 'Estaba frío', data: { amount: 950, currency: 'EUR' }, currency_decimals: 2 }),
        entry('a2', 'purchase_refunded', { data: { amount: 300, currency: 'EUR' }, currency_decimals: 2 }),
        entry('a3', 'purchase_voided', { text: 'Cobrada dos veces', data: { amount: 1750, currency: 'EUR' }, currency_decimals: 2 }),
      ]),
    );
    expect(s.wrapper.findAll('.customer-activity__text').map((t) => t.text().replace(/\s/g, ' '))).toEqual([
      '9,50 € · Estaba frío',
      '3,00 €',
      'Cobrada dos veces',
    ]);
  });

  it('names the health steps in the page language, never by their key (hub#2049)', async () => {
    const rows = pageOf([
      entry('a1', 'health_consent_granted'),
      entry('a2', 'health_updated'),
      entry('a3', 'health_consent_withdrawn'),
    ]);
    const titles = (s: Awaited<ReturnType<typeof setup>>) => s.items().map((i) => i.get('.customer-activity__title').text());

    const es = await setup({}, { locale: 'es' });
    await es.result(es.call, ACTIVITY, rows);
    expect(titles(es)).toEqual([
      'Permiso para guardar datos de salud dado',
      'Datos de salud actualizados',
      'Permiso para guardar datos de salud retirado: datos de salud borrados',
    ]);

    const en = await setup();
    await en.result(en.call, ACTIVITY, rows);
    expect(titles(en)).toEqual([
      'Permission to keep health data given',
      'Health data updated',
      'Permission to keep health data withdrawn: health data erased',
    ]);
  });

  it('every kind the app has a text for is shown with that text, in both languages; another app\'s kind without a title keeps its key', async () => {
    for (const [locale, catalog] of [['en', en], ['es', es]] as const) {
      const kinds = catalog.customer.activity.kinds as Record<string, string>;
      const s = await setup({}, { locale });
      const own = Object.keys(kinds).map((kind, i) => entry(`a${i}`, kind));
      await s.result(s.call, ACTIVITY, pageOf([...own, entry('x1', 'appointment.visit')]));
      expect(s.items().map((i) => i.get('.customer-activity__title').text())).toEqual([...Object.values(kinds), 'appointment.visit']);
    }
  });

  it('what the platform did says so instead of its own mark; a person, an API key and a named author keep their name (hub#1445)', async () => {
    const run = 'flow_run:0199e7a0-0000-7000-8000-000000000001';
    const rows = pageOf([
      entry('a1', 'purchase_recorded', { actor: 'system', by_platform: true, data: { amount: 1250, currency: 'EUR' }, currency_decimals: 2 }),
      entry('a2', 'note_added', { actor: run, by_platform: true, text: 'Big sale' }),
      entry('a3', 'note_added', { actor: 'copy_recovery:0199e7a0-0000-7000-8000-000000000002', by_platform: true }),
      entry('a4', 'note_added', { actor: '', by_platform: true }),
      entry('a5', 'note_added', { actor: 'Ana' }),
      entry('a6', 'note_added', { actor: 'API · Zapier' }),
      entry('a7', 'note_added', { actor: run, by_platform: true, data: { author_name: 'Automatizaciones' } }),
    ]);
    const who = (s: Awaited<ReturnType<typeof setup>>, locale: string) =>
      s.wrapper.findAll('.customer-activity__when').map((w) => w.text().replace(`${formatDateTime('2026-10-02T10:00:00Z', locale)} · `, ''));

    const es = await setup({}, { locale: 'es' });
    await es.result(es.call, ACTIVITY, rows);
    expect(who(es, 'es')).toEqual([
      'Lo hizo la plataforma',
      'Lo hizo la plataforma',
      'Lo hizo la plataforma',
      'Lo hizo la plataforma',
      'por Ana',
      'por API · Zapier',
      'por Automatizaciones',
    ]);

    const en = await setup();
    await en.result(en.call, ACTIVITY, rows);
    expect(who(en, 'en')[0]).toBe('Done by the platform');
  });

  it('«Show more» grows by 50 while there are more, never asking for more than 100 at once', async () => {
    const s = await setup();
    await s.result(s.call, ACTIVITY, { ...pageOf([entry('a1', 'note_added')]), total: 220 });
    await s.wrapper.get('[data-testid="customer-activity-more"]').trigger('click');
    await flush();
    expect(s.params(ACTIVITY)).toEqual([{ customer_id: 'c1', limit: 100, offset: 0 }]);
    await s.wrapper.get('[data-testid="customer-activity-more"]').trigger('click');
    await flush();
    const windows = s.params(ACTIVITY) as { limit: number; offset: number }[];
    expect(windows.map((w) => [w.offset, w.limit]).sort((a, b) => a[0] - b[0])).toEqual([
      [0, 100],
      [100, 50],
    ]);
    for (const w of windows) expect(w.limit).toBeLessThanOrEqual(100);
  });

  it('with nothing recorded says «No activity recorded.»; a failed load says so', async () => {
    const s = await setup();
    await s.result(s.call, ACTIVITY, pageOf([]));
    expect(s.wrapper.get('[data-testid="customer-activity-empty"]').text()).toBe('No activity recorded.');
    s.call.push(errorFrame(subId(s.client, ACTIVITY), 'boom'));
    await flush();
    expect(s.wrapper.get('[data-testid="customer-activity-error"]').text()).toContain('The activity could not be loaded');
  });
});

describe('ActivityPanel: adding a note (F05)', () => {
  it('«Add» waits for some text, sends the note and says «Note added»; the field empties', async () => {
    const s = await setup();
    await s.result(s.call, ACTIVITY, pageOf([]));
    const add = () => s.wrapper.get('[data-testid="customer-note-add"]').element as HTMLElement & { disabled?: boolean };
    expect(s.wrapper.get('h3').text()).toBe('Add note');
    expect(add().disabled).toBe(true);
    await s.note().setValue('  Prefers mornings ');
    expect(add().disabled).toBe(false);
    s.net.onApi(() => json(entry('n1', 'note_added'), 201));
    await s.wrapper.get('[data-testid="customer-note-form"]').trigger('submit');
    await flush();
    expect(sent(s.net.api[0])).toMatchObject({ path: '/api/customer/notes', body: { customer_id: 'c1', content: 'Prefers mornings' } });
    expect(toastSuccess).toHaveBeenCalledWith('Note added');
    expect(s.note().props('modelValue')).toBe('');
  });

  it.each([
    ['of the note', refusal(422, 'invalid_payload', 'Too long', { content: 'Too long' }), 'Too long'],
    ['that names no field', refusal(409, 'base.hub_busy', 'The business is busy. Try again.'), 'The business is busy. Try again.'],
  ])('a refusal %s stays under it, with the text, until it is typed again (hub#3322)', async (_, answer, reason) => {
    const s = await setup();
    s.net.onApi(() => answer);
    await s.note().setValue('x');
    await s.wrapper.get('[data-testid="customer-note-form"]').trigger('submit');
    await flush();
    expect(s.note().props('errorText')).toBe(reason);
    expect(s.note().props('modelValue')).toBe('x');
    s.note().element.dispatchEvent(new Event('input', { bubbles: true }));
    await flush();
    expect(s.note().props('errorText') || '').toBe('');
  });

  it('a note whose answer was lost says so and keeps its text; «Add» again is the same attempt, the next note another (hub#4538)', async () => {
    const s = await setup({}, { locale: 'es' });
    const keys = () => s.net.api.map((call) => (sent(call).body as { attempt_key: string }).attempt_key);
    const add = async () => {
      await s.wrapper.get('[data-testid="customer-note-form"]').trigger('submit');
      await flush();
    };
    s.net.onApi(() => Promise.reject(new TypeError('Failed to fetch')));
    await s.note().setValue('Prefers mornings');
    await add();
    expect(s.note().props('errorText')).toBe('No hemos podido confirmar si la nota se añadió. Si vuelves a añadirla no se duplicará.');
    expect(s.note().props('modelValue')).toBe('Prefers mornings');
    s.net.onApi(() => json(entry('n1', 'note_added'), 201));
    await add();
    expect(s.note().props('modelValue')).toBe('');
    await s.note().setValue('Likes black coffee');
    await add();

    const [lost, retry, next] = keys();
    expect(lost).toMatch(/^note-[\w-]{36}$/);
    expect(retry).toBe(lost);
    expect(next).not.toBe(lost);
  });

  it('a note of another card is another attempt, without the notice of the one before (hub#4538)', async () => {
    const s = await setup({}, { locale: 'es' });
    const keys = () => s.net.api.map((call) => (sent(call).body as { attempt_key: string }).attempt_key);
    s.net.onApi(() => Promise.reject(new TypeError('Failed to fetch')));
    await s.note().setValue('Prefers mornings');
    await s.wrapper.get('[data-testid="customer-note-form"]').trigger('submit');
    await flush();
    await s.wrapper.setProps({ customerId: 'c2' });
    await flush();
    expect(s.note().props('errorText') || '').toBe('');
    s.net.onApi(() => json(entry('n2', 'note_added', { customer_id: 'c2' }), 201));
    await s.wrapper.get('[data-testid="customer-note-form"]').trigger('submit');
    await flush();

    const [first, other] = keys();
    expect(other).not.toBe(first);
    expect(sent(s.net.api[1]).body).toMatchObject({ customer_id: 'c2', content: 'Prefers mornings' });
  });

  it('who cannot manage cards sees the activity without the note form', async () => {
    const s = await setup({ canAddNote: false });
    expect(s.wrapper.find('[data-testid="customer-note-form"]').exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const s = await setup({}, { locale: 'es' });
    await s.result(s.call, ACTIVITY, pageOf([entry('a1', 'merged')]));
    expect(s.wrapper.get('h3').text()).toBe('Añadir nota');
    expect(s.items()[0].get('.customer-activity__title').text()).toBe('Ficha duplicada fusionada en esta');
  });
});

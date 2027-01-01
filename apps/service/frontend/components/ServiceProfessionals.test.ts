// SERVICE-F31, F32 «Profesionales que lo hacen», inside «Editing service»: the live list of who performs
// the service (`service.assignment.list`), each with what it lasts and costs with them, their main
// service marked with a filled star, as the old Staff record; whoever may edit services assigns someone of
// Staff (searched), with their own minutes and price, changes those, marks the main service (the empty
// star of a row), switches one off or removes it. Nobody assigned
// says the whole bookable team may do it. Refusals are said above the list; while the list has not
// arrived it says it is loading, and a list that cannot be read says so with «Retry».
import { Combo, InlineFeedback } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { expectTheCorrectedFieldAloneLosesItsMark, refusedWithTheSameWords } from '../../../../base/frontend/__tests__/same-words-refusal';
import { expectAmountLeftWaitsForMoney, expectSaveWaitsForMoney } from '../../../../base/frontend/__tests__/save-waits-for-money';
import { itKeepsWhatIsTypedWhileSaving } from '../../../../base/frontend/__tests__/typed-while-saving';
import type { AssignmentOut } from '../../../../frontend/generated/operation-types/service';
import type { BusinessOut } from '../../../../frontend/generated/operation-types/base';
import { business, click, errorFrame, flush, ionChecked, ionValue, JAPANESE, mountService, page, POLISH } from '../__tests__/mount-service';
import ServiceProfessionals from './ServiceProfessionals.vue';

const OP = 'service.assignment.list';
const row = (id: string, over: Partial<AssignmentOut> = {}): AssignmentOut => ({
  id,
  service_id: 's1',
  service_name: 'Cut',
  member_id: `m-${id}`,
  member_name: 'Ana López',
  custom_duration: null,
  custom_price: null,
  is_primary: false,
  is_active: true,
  duration: 30,
  price: 2000,
  ...over,
});
const ROWS = [row('a1', { is_primary: true }), row('a2', { member_name: 'Bea Ruiz', custom_duration: 40, custom_price: 2500, duration: 40, price: 2500 })];

type Control = HTMLElement & { value?: unknown; checked?: boolean; disabled?: boolean; label?: string; errorText?: string };

async function setup(options: { canChange?: boolean; locale?: 'en' | 'es'; business?: BusinessOut | null } = {}) {
  const m = await mountService(ServiceProfessionals, {
    props: { serviceId: 's1', canChange: options.canChange ?? true },
    locale: options.locale,
    business: options.business,
  });
  await m.live();
  const el = (testid: string) => m.inDoc(testid) as Control;
  const member = () => m.wrapper.findComponent(Combo);
  /** The star of a row: its icon, and what it says to a screen reader (`null` = decorative). */
  const star = (id: string) => {
    const icon = m.find(`service-professionals-row-${id}`).findComponent(HubIcon);
    return [icon.props('name'), icon.props('label') ?? null];
  };
  return { ...m, el, member, star, show: (data: unknown) => m.result(OP, data) };
}

// flow service-business-currency: a professional's own price is the business's currency, in its minor units.
describe('ServiceProfessionals: in the business currency (service-business-currency)', () => {
  it('paints each price in złoty for a business in Poland and names the field «Price (PLN, optional)»', async () => {
    const s = await setup({ business: business(POLISH) });
    await s.show(page(ROWS));
    expect(s.el('service-professionals-row-a2')?.textContent?.replace(/\s/g, ' ')).toContain('40 min · zł 25.00');
    expect(s.el('service-professionals-row-a2')?.textContent).not.toContain('€');
    expect(s.el('service-professionals-price-a2').label).toBe('Price (PLN, optional)');
  });

  it('a business in Japan assigns someone at «3000»: 3000 yen', async () => {
    const s = await setup({ business: business(JAPANESE) });
    await s.show(page([]));
    s.answer(201, ROWS[0]);
    s.member().vm.$emit('update:modelValue', { id: 'm9', label: 'Carla' });
    await ionValue(s.el('service-professionals-price'), '3000', 'ionInput');
    await click(s.el('service-professionals-assign'));
    expect(s.sent().map((call) => call.body)).toEqual([{ service_id: 's1', member_id: 'm9', custom_price: 3000 }]);
  });

  it('the business answers late: an own price nobody touched is rewritten in its decimals and Save stays off', async () => {
    const s = await setup({ business: null });
    await s.show(page([row('a2', { custom_price: 2500, price: 2500 })]));
    expect(s.el('service-professionals-price-a2').value).toBe('25.00');
    await s.result('base.business.get', business(JAPANESE));
    expect(s.el('service-professionals-price-a2').value).toBe('2500');
    expect(s.el('service-professionals-save-a2').disabled).toBe(true);
  });

  // SERVICE-F31, F32, hub#924: an own price is judged in the business's money: a euro one is no złoty amount in Poland.
  it.each([
    { field: 'service-professionals-price', save: 'service-professionals-assign', rows: [] },
    { field: 'service-professionals-price-a2', save: 'service-professionals-save-a2', rows: [row('a2', { custom_price: 2500, price: 2500 })] },
  ] as const)('in Poland «13,50 €» in $field says it is not an amount once left, and nothing is sent', async ({ field, save, rows }) => {
    const s = await setup({ business: business(POLISH) });
    await s.show(page([...rows]));
    if (rows.length === 0) s.member().vm.$emit('update:modelValue', { id: 'm9', label: 'Carla' });
    await ionValue(s.el(field), '13,50 €', 'ionInput');
    s.el(field).dispatchEvent(new CustomEvent('ionBlur'));
    await flush();
    await click(s.el(save));
    expect([s.el(field).errorText, s.sent()]).toEqual(['This is not an amount. Type a figure, for example 12.50.', []]);
  });
});

// hub#946 (SERVICE-F31, F32): an own price is read in the business's money, never before it answers: «1500» would be read
// with two decimals and saved as 150000 yen. «Assign» and a row's «Save» wait in grey (a click on them reaches nothing
// either), then the own price is 1500 yen.
describe('ServiceProfessionals: an own price typed before the business answers (hub#946)', () => {
  const window = (s: Awaited<ReturnType<typeof setup>>, save: string, amount: string) => ({
    wrapper: s.wrapper,
    save: () => s.el(save),
    amount: () => s.el(amount),
    sent: () => s.sent(),
    settle: flush,
    submit: null,
  });

  // hub#945: an own price typed with its currency's sign and left before the business answers is neither rewritten nor
  // called «not an amount»; once it answers, it is read in its money. Assigning someone and a row's own price alike.
  it.each([
    {
      window: 'assigning someone',
      rows: [],
      field: 'service-professionals-price',
      typed: '¥1500',
      money: JAPANESE,
      save: 'service-professionals-assign',
      status: 201,
      answer: ROWS[0],
      body: { service_id: 's1', member_id: 'm9', custom_price: 1500 },
    },
    {
      window: 'someone’s own price',
      rows: [row('a2', { custom_price: 2500, price: 2500 })],
      field: 'service-professionals-price-a2',
      typed: '12,50 zł',
      money: POLISH,
      save: 'service-professionals-save-a2',
      status: 200,
      answer: row('a2', { custom_price: 1250, price: 1250 }),
      body: { id: 'a2', custom_price: 1250 },
    },
  ] as const)('$window: «$typed» left before the business says its currency stays as typed and unmarked, then is read in it (hub#945)', async (left) => {
    const s = await setup({ business: null });
    await s.show(page([...left.rows]));
    if (left.rows.length === 0) s.member().vm.$emit('update:modelValue', { id: 'm9', label: 'Carla' });
    await flush();
    await expectAmountLeftWaitsForMoney({ amount: () => s.el(left.field), settle: flush }, left.typed, () => s.result('base.business.get', business(left.money)));
    s.answer(left.status, left.answer);
    await click(s.el(left.save));
    expect(s.sent().map((call) => call.body)).toEqual([left.body]);
  });

  it.each(['1500', '¥1500'])('assigning someone at «%s»: «Assign» waits in grey, then 1500 yen', async (typed) => {
    const s = await setup({ business: null });
    await s.show(page([]));
    s.answer(201, ROWS[0]);
    s.member().vm.$emit('update:modelValue', { id: 'm9', label: 'Carla' });
    await ionValue(s.el('service-professionals-price'), typed, 'ionInput');
    await expectSaveWaitsForMoney(window(s, 'service-professionals-assign', 'service-professionals-price'), () => s.result('base.business.get', business(JAPANESE)));
    await click(s.el('service-professionals-assign'));
    expect(s.sent().map((call) => call.body)).toEqual([{ service_id: 's1', member_id: 'm9', custom_price: 1500 }]);
  });

  it('changing someone’s own price to «1500»: their «Save» waits in grey, then 1500 yen', async () => {
    const s = await setup({ business: null });
    await s.show(page([row('a2', { custom_price: 2500, price: 2500 })]));
    s.answer(200, row('a2', { custom_price: 1500, price: 1500 }));
    await ionValue(s.el('service-professionals-price-a2'), '1500', 'ionInput');
    await expectSaveWaitsForMoney(window(s, 'service-professionals-save-a2', 'service-professionals-price-a2'), () => s.result('base.business.get', business(JAPANESE)));
    await click(s.el('service-professionals-save-a2'));
    expect(s.sent().map((call) => call.body)).toEqual([{ id: 'a2', custom_price: 1500 }]);
  });
});

describe('ServiceProfessionals', () => {
  it('follows who performs the service, main service first, with their time and price', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ service_id: 's1', limit: 100 }]);
    await s.show(page(ROWS));
    expect(s.el('service-professionals-row-a1')?.textContent).toContain('Ana López');
    expect(s.el('service-professionals-row-a1')?.textContent).toContain('30 min · €20.00');
    expect(s.el('service-professionals-primary-a1')).not.toBeNull();
    expect(s.el('service-professionals-row-a2')?.textContent).toContain('40 min · €25.00');
    expect([s.el('service-professionals-minutes-a2').value, s.el('service-professionals-price-a2').value]).toEqual(['40', '25.00']);
  });

  it('says it is loading until the list arrives, and never «nobody assigned» meanwhile', async () => {
    const s = await setup();
    expect(s.el('service-professionals-loading')?.textContent).toContain('Loading…');
    expect(s.el('service-professionals-empty')).toBeNull();
    await s.show(page(ROWS));
    expect(s.el('service-professionals-loading')).toBeNull();
    expect(s.el('service-professionals-row-a1')).not.toBeNull();
  });

  it('a list that cannot be read says so with the reason and «Retry», which reads it again', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'internal_error'));
    await flush();
    const failed = s.el('service-professionals-load-error');
    expect(failed?.textContent).toContain('The professionals could not be loaded.');
    expect(failed?.textContent).toContain('msg internal_error');
    expect([s.el('service-professionals-loading'), s.el('service-professionals-empty')]).toEqual([null, null]);
    const streams = s.net.streams.length;
    await click(s.el('service-professionals-retry'));
    await s.reopen();
    expect(s.net.streams.length).toBeGreaterThan(streams);
    await s.show(page(ROWS));
    expect(s.el('service-professionals-load-error')).toBeNull();
    expect(s.el('service-professionals-row-a1')?.textContent).toContain('Ana López');
  });

  it('says the whole bookable team may perform it while nobody is assigned', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.el('service-professionals-empty')?.textContent).toContain('Nobody assigned yet: the whole bookable team may perform it.');
  });

  it('assigns someone of Staff with their own minutes and price, and clears the row', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.el('service-professionals-assign').disabled).toBe(true);
    s.answer(200, row('a3'));
    s.member().vm.$emit('update:modelValue', { id: 'm9', label: 'Cris Gil' });
    await ionValue(s.el('service-professionals-minutes'), '45', 'ionInput');
    await ionValue(s.el('service-professionals-price'), '30', 'ionInput');
    await click(s.el('service-professionals-assign'));
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/service/assignments/assign',
        query: {},
        body: { service_id: 's1', member_id: 'm9', custom_duration: 45, custom_price: 3000 },
      },
    ]);
    expect(s.member().props('modelValue')).toBeNull();
  });

  it('offers only the people of Staff who do not perform it yet', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.answerBy({
      '/api/staff/members': [
        200,
        page([
          { id: 'm-a1', full_name: 'Ana López', role_name: null },
          { id: 'm9', full_name: 'Cris Gil', role_name: 'Stylist' },
        ]),
      ],
    });
    const options = await (s.member().props('search') as (q: string) => Promise<unknown[]>)('');
    expect(options).toEqual([{ id: 'm9', label: 'Cris Gil', hint: 'Stylist' }]);
  });

  it('stars the main service and offers the empty star of the others, as the old Staff record', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    // The main one: a filled star that says what it is, and nothing to press (it already is).
    expect(s.star('a1')).toEqual(['ion:star', 'Main service']);
    expect(s.el('service-professionals-primary-a1')?.getAttribute('aria-label')).toBe('Main service');
    expect(s.el('service-professionals-make-primary-a1')).toBeNull();
    // Another one: an empty star, the button that makes it theirs, named on the button.
    expect(s.star('a2')).toEqual(['ion:star-outline', null]);
    expect(s.el('service-professionals-primary-a2')).toBeNull();
    const make = s.el('service-professionals-make-primary-a2');
    expect([make?.tagName, make?.getAttribute('aria-label'), make?.getAttribute('title')]).toEqual([
      'ION-BUTTON',
      'Make it their main service',
      'Make it their main service',
    ]);
    // No label or text button any more: the star says it.
    expect(s.el('service-professionals-row-a1')?.textContent).not.toContain('Main service');
    expect(s.el('service-professionals-row-a2')?.textContent).not.toContain('Make it their main service');
  });

  it('marks the main service, switches one off and removes one', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.answer(200, ROWS[1]);
    await click(s.el('service-professionals-make-primary-a2'));
    await ionChecked(s.el('service-professionals-active-a2'), false);
    await click(s.el('service-professionals-remove-a1'));
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([
      ['/api/service/assignments/update', { id: 'a2', is_primary: true }],
      ['/api/service/assignments/update', { id: 'a2', is_active: false }],
      ['/api/service/assignments/remove', { id: 'a1' }],
    ]);
  });

  it('a refused switch goes back to what the assignment is', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.answer(404, { error: { code: 'not_found', message: 'That assignment does not exist.' } });
    await ionChecked(s.el('service-professionals-active-a2'), false);
    expect(s.el('service-professionals-active-a2').checked).toBe(true);
  });

  it('changes someone’s own minutes and price; empty brings back the service’s', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(s.el('service-professionals-save-a2').disabled).toBe(true);
    s.answer(200, ROWS[1]);
    await ionValue(s.el('service-professionals-minutes-a2'), '', 'ionInput');
    await ionValue(s.el('service-professionals-price-a2'), '27,50', 'ionInput');
    await click(s.el('service-professionals-save-a2'));
    expect(s.sent()).toEqual([
      { method: 'POST', path: '/api/service/assignments/update', query: {}, body: { id: 'a2', custom_duration: null, custom_price: 2750 } },
    ]);
  });

  itKeepsWhatIsTypedWhileSaving(async () => {
    const s = await setup();
    await s.show(page(ROWS));
    await ionValue(s.el('service-professionals-minutes-a2'), '50', 'ionInput');
    const saved = { ...ROWS[1], custom_duration: 50, duration: 50 };
    return {
      ...s,
      answer: saved,
      save: () => click(s.el('service-professionals-save-a2')),
      type: () => ionValue(s.el('service-professionals-price-a2'), '30.00', 'ionInput'),
      live: () => s.result(OP, page([ROWS[0], saved]), {}, 2),
      shown: () => [s.el('service-professionals-minutes-a2').value, s.el('service-professionals-price-a2').value],
      typed: ['50', '30.00'],
    };
  });

  it('says a refusal above the list', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.answer(404, { error: { code: 'service.assignment_not_found', message: 'That assignment does not exist in this business.' } });
    await click(s.el('service-professionals-remove-a1'));
    const banner = s.wrapper.findAllComponents(InlineFeedback).find((b) => b.attributes('data-testid') === 'service-professionals-error');
    expect([banner?.props('heading'), banner?.text()]).toEqual([
      'The professionals could not be updated',
      expect.stringContaining('That assignment does not exist in this business.'),
    ]);
    s.el('service-professionals-minutes-a2').dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(s.el('service-professionals-minutes-a2'), '40', 'ionInput');
    expect(s.wrapper.find('[data-testid="service-professionals-error"]').exists()).toBe(false);
  });

  it('whoever may not edit services only reads', async () => {
    const s = await setup({ canChange: false });
    await s.show(page(ROWS));
    expect(s.el('service-professionals-row-a1')?.textContent).toContain('Ana López');
    expect(s.el('service-professionals-assign')).toBeNull();
    expect(s.el('service-professionals-remove-a1')).toBeNull();
    // The star still says which one is the main service, but nobody can move it from here.
    expect(s.star('a1')).toEqual(['ion:star', 'Main service']);
    expect(s.star('a2')).toEqual(['ion:star-outline', null]);
    expect(s.el('service-professionals-make-primary-a2')).toBeNull();
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(page(ROWS));
    expect(s.el('service-professionals')?.textContent).toContain('Profesionales que lo hacen');
    expect(s.el('service-professionals-primary-a1')?.getAttribute('aria-label')).toBe('Servicio principal');
    expect(s.el('service-professionals-make-primary-a2')?.getAttribute('aria-label')).toBe('Hacerlo su servicio principal');
    expect(s.member().props('label')).toBe('Añadir profesional…');
  });

  it('says loading and the failed read in Spanish too', async () => {
    const s = await setup({ locale: 'es' });
    expect(s.el('service-professionals-loading')?.textContent).toContain('Cargando…');
    s.net.lastStream().push(errorFrame(s.subId(OP), 'internal_error'));
    await flush();
    expect(s.el('service-professionals-load-error')?.textContent).toContain('No se han podido cargar los profesionales.');
    expect(s.el('service-professionals-retry')?.textContent).toContain('Reintentar');
  });
});

// hub#4767 (SERVICE-F31, F32): what the server refuses of a professional's own minutes or price is said under that field,
// in the row it was sent for or in «Add professional…», and not only «Check the highlighted details.» above the list.
describe('ServiceProfessionals: a field the server refuses', () => {
  const AT_LEAST_ONE = 'Ensure this value is greater than or equal to 1.';
  const refused = (fields: Record<string, string>) => ({ error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields } });
  const said = (s: Awaited<ReturnType<typeof setup>>, ...testids: string[]) => testids.map((testid) => s.el(testid).errorText || '');

  /** Carla chosen in «Add professional…» with 0 minutes, and «Assign» answered with the refusal `answer`. */
  async function carlaAtZero(answer: unknown) {
    const s = await setup();
    await s.show(page(ROWS));
    s.member().vm.$emit('update:modelValue', { id: 'm9', label: 'Carla' });
    await ionValue(s.el('service-professionals-minutes'), '0', 'ionInput');
    s.answer(422, answer);
    return s;
  }

  /** Bea's row with `typed` in its `field`, its «Save» refused with `fields`. */
  async function beaRefused(field: 'minutes' | 'price', typed: string, fields: Record<string, string>) {
    const s = await setup();
    await s.show(page(ROWS));
    await ionValue(s.el(`service-professionals-${field}-a2`), typed, 'ionInput');
    s.answer(422, refused(fields));
    await click(s.el('service-professionals-save-a2'));
    return s;
  }

  it('«Assign» with 0 minutes says why under the minutes of «Add professional…», and under no row', async () => {
    const s = await carlaAtZero(refused({ custom_duration: AT_LEAST_ONE }));
    await click(s.el('service-professionals-assign'));
    expect(said(s, 'service-professionals-minutes', 'service-professionals-minutes-a1', 'service-professionals-minutes-a2')).toEqual([AT_LEAST_ONE, '', '']);
    expect(s.el('service-professionals-error')?.textContent).toContain('Check the highlighted details.');
  });

  it('a row’s «Save» with 0 minutes says why under that row’s minutes only', async () => {
    const s = await beaRefused('minutes', '0', { custom_duration: AT_LEAST_ONE });
    expect(said(s, 'service-professionals-minutes-a2', 'service-professionals-minutes-a1', 'service-professionals-minutes')).toEqual([AT_LEAST_ONE, '', '']);
  });

  it('a refused own price is said under that row’s price', async () => {
    const tooBig = 'Ensure this value is less than or equal to 99999999.';
    const s = await beaRefused('price', '99999999', { custom_price: tooBig });
    expect(said(s, 'service-professionals-price-a2', 'service-professionals-minutes-a2', 'service-professionals-price')).toEqual([tooBig, '', '']);
  });

  it.each(['custom_duration', 'custom_price'])('%s of «Add professional…», corrected, alone loses the words both were refused with', async (corrected) => {
    const keys = ['custom_duration', 'custom_price'];
    const s = await carlaAtZero(refusedWithTheSameWords(keys));
    const fieldOf: Record<string, string> = { custom_duration: 'service-professionals-minutes', custom_price: 'service-professionals-price' };
    const window = { field: (key: string) => s.el(fieldOf[key]), send: () => click(s.el('service-professionals-assign')), settle: flush };
    await expectTheCorrectedFieldAloneLosesItsMark(window, keys, corrected);
  });

  it('typing in another row leaves the refused row’s reason', async () => {
    const s = await beaRefused('minutes', '0', { custom_duration: AT_LEAST_ONE });
    s.el('service-professionals-minutes-a1').dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(s.el('service-professionals-minutes-a1'), '35', 'ionInput');
    expect(said(s, 'service-professionals-minutes-a2', 'service-professionals-minutes-a1')).toEqual([AT_LEAST_ONE, '']);
  });
});

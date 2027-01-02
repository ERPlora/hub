// SERVICE-F02, F32: what is typed in a row of «Professionals who do it» belongs to «Editing service» as much as its
// fields (hub#4539: a stylist's new own price was lost on «Save changes», and «Cancel» or the «×» dropped it without
// asking). «Save changes» saves it with the rest, and closing with it typed asks «Discard changes?». SERVICE-F31: so does
// whoever is chosen in «Add professional…» and not assigned yet, with their minutes and price (hub#4694).
import { Combo, InlineFeedback } from '@erplora/ui/components';
import { describe, expect, it, vi } from 'vitest';

import { leaveOf } from '../../../../base/frontend/__tests__/leaving-window';
import type { AssignmentOut } from '../../../../frontend/generated/operation-types/service';
import { click, ionValue, mountOpen, page, settle } from '../__tests__/mount-service';
import { service } from '../__tests__/service';
import ImageField from '../../../../base/frontend/components/ImageField.vue';
import ServiceFormModal from './ServiceFormModal.vue';

const CUT = service('s1', { name: 'Men’s cut', price: 1800 });
const PAULA: AssignmentOut = {
  id: 'a2',
  service_id: 's1',
  service_name: 'Men’s cut',
  member_id: 'm2',
  member_name: 'Paula',
  custom_duration: null,
  custom_price: 1950,
  is_primary: false,
  is_active: true,
  duration: 30,
  price: 1950,
};
const ANA: AssignmentOut = { ...PAULA, id: 'a1', member_id: 'm1', member_name: 'Ana', custom_price: null, price: 1800 };

const UPDATE_SERVICE = '/api/service/services/update';
const UPDATE_ROW = '/api/service/assignments/update';
const ASSIGN = '/api/service/assignments/assign';
const CARLA = { id: 'm3', label: 'Carla' };
const CARLA_ASSIGNED: AssignmentOut = { ...PAULA, id: 'a3', member_id: 'm3', member_name: 'Carla', custom_duration: 45, custom_price: 10000 };

async function setup() {
  const m = await mountOpen(ServiceFormModal, { props: { open: false, service: CUT, canChange: true } });
  await m.live();
  await m.result('service.assignment.list', page([ANA, PAULA]));
  const el = (testid: string) => m.inDoc(testid) as HTMLElement & { value?: unknown };
  const saveChanges = async () => {
    await click(el('service-form-submit'));
    await settle();
  };
  const writes = () => m.sent().filter((call) => call.method === 'POST');
  const closed = () => m.wrapper.emitted('update:open')?.at(-1)?.[0] === false;
  const member = () => m.wrapper.findAllComponents(Combo).find((combo) => combo.props('testid') === 'service-professionals-member')!;
  const choose = async (person: typeof CARLA | null) => {
    member().vm.$emit('update:modelValue', person);
    await settle();
  };
  const refusal = () => m.wrapper.findAllComponents(InlineFeedback).find((b) => b.attributes('data-testid') === 'service-professionals-error');
  return { ...m, el, saveChanges, writes, closed, member, choose, refusal };
}

describe('ServiceFormModal: «Save changes» saves what is typed in a professional’s row (hub#4539)', () => {
  it('saves Paula’s new own price and minutes with the window, and closes it', async () => {
    const s = await setup();
    s.answerBy({ [UPDATE_SERVICE]: [200, CUT], [UPDATE_ROW]: [200, { ...PAULA, custom_price: 3300, price: 3300 }] });
    await ionValue(s.el('service-professionals-price-a2'), '33', 'ionInput');
    await ionValue(s.el('service-professionals-minutes-a2'), '45', 'ionInput');
    await s.saveChanges();
    expect(s.writes().filter((call) => call.path === UPDATE_ROW)).toEqual([
      { method: 'POST', path: UPDATE_ROW, query: {}, body: { id: 'a2', custom_duration: 45, custom_price: 3300 } },
    ]);
    expect(s.closed()).toBe(true);
  });

  it('saves the window’s own fields too, and leaves the rows nobody touched alone', async () => {
    const s = await setup();
    s.answerBy({ [UPDATE_SERVICE]: [200, CUT], [UPDATE_ROW]: [200, PAULA] });
    await ionValue(s.el('service-form-name'), 'Men’s cut and wash', 'ionInput');
    await ionValue(s.el('service-professionals-price-a2'), '33', 'ionInput');
    await s.saveChanges();
    expect(s.writes().map((call) => [call.path, call.body])).toEqual([
      [UPDATE_ROW, { id: 'a2', custom_price: 3300 }],
      [UPDATE_SERVICE, { id: 's1', name: 'Men’s cut and wash' }],
    ]);
  });

  it('a row’s price that is not an amount sends nothing and keeps the window open', async () => {
    const s = await setup();
    s.answerBy({ [UPDATE_SERVICE]: [200, CUT], [UPDATE_ROW]: [200, PAULA] });
    await ionValue(s.el('service-form-name'), 'Men’s cut and wash', 'ionInput');
    await ionValue(s.el('service-professionals-price-a2'), 'abc', 'ionInput');
    await s.saveChanges();
    expect(s.writes()).toEqual([]);
    expect(s.closed()).toBe(false);
  });

  it('a row the server refuses keeps the window open, says why above the list and keeps what was typed', async () => {
    const s = await setup();
    const message = 'That assignment does not exist in this business.';
    s.answerBy({ [UPDATE_SERVICE]: [200, CUT], [UPDATE_ROW]: [404, { error: { code: 'service.assignment_not_found', message } }] });
    await ionValue(s.el('service-professionals-price-a2'), '33', 'ionInput');
    await s.saveChanges();
    expect(s.writes().map((call) => call.path)).toEqual([UPDATE_ROW]);
    expect(s.closed()).toBe(false);
    expect(s.refusal()?.text()).toContain(message);
    expect(s.el('service-professionals-price-a2').value).toBe('33');
  });

  it('whoever is chosen with 0 minutes, refused by the server, has the reason under their minutes (hub#4767)', async () => {
    const s = await setup();
    const reason = 'Ensure this value is greater than or equal to 1.';
    s.answerBy({ [UPDATE_SERVICE]: [200, CUT], [ASSIGN]: [422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { custom_duration: reason } } }] });
    await s.choose(CARLA);
    await ionValue(s.el('service-professionals-minutes'), '0', 'ionInput');
    await s.saveChanges();
    expect(s.closed()).toBe(false);
    expect((s.el('service-professionals-minutes') as HTMLElement & { errorText?: string }).errorText).toBe(reason);
  });

  it('while a row is on its way, «Save changes» waits: pressed again, the row is not sent twice', async () => {
    const s = await setup();
    let answerRow: (answer: Response) => void = () => {};
    const row = new Promise<Response>((resolve) => (answerRow = resolve));
    s.answerBy({ [UPDATE_SERVICE]: [200, CUT], [UPDATE_ROW]: () => row });
    await ionValue(s.el('service-professionals-price-a2'), '33', 'ionInput');
    await s.saveChanges();
    await s.saveChanges();
    expect(s.writes().map((call) => call.path)).toEqual([UPDATE_ROW]);
    answerRow(Response.json({ ...PAULA, custom_price: 3300, price: 3300 }));
    await settle();
    expect(s.writes().map((call) => call.path)).toEqual([UPDATE_ROW, UPDATE_SERVICE]);
    expect(s.closed()).toBe(true);
  });
});

describe('ServiceFormModal: a professional’s row typed and not saved asks before closing (hub#4539, BASE-F05)', () => {
  it('Back, «Cancel», the «×», Escape and a tap outside ask «Discard changes?»; restored, they close', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('service-form'),
      change: () => ionValue(s.el('service-professionals-price-a2'), '33', 'ionInput'),
      restore: () => ionValue(s.el('service-professionals-price-a2'), '19.50', 'ionInput'),
    });
  });

  // The rows live in the window: closing it drops them, so the window opened again starts from what is saved.
  it('closed with «Discard changes», opened again: the row and whoever was chosen are as saved, and nothing asks', async () => {
    const s = await setup();
    const { answerUnsavedQuestion } = await import('../../../../base/frontend/__tests__/unsaved-form');
    const { unsavedChangesIn } = await import('../../../../base/frontend/lib/system-back');
    const shown = () => [s.el('service-professionals-price-a2')?.value, s.member().props('modelValue') ?? null];
    const saved = shown();
    await ionValue(s.el('service-professionals-price-a2'), '33', 'ionInput');
    await s.choose(CARLA);
    expect(shown()).not.toEqual(saved);

    await click(s.inDoc('service-form')!.querySelector<HTMLElement>('.ep-form-modal__close')!);
    await answerUnsavedQuestion('discard');
    expect(s.closed()).toBe(true);
    await s.wrapper.setProps({ open: true });
    await settle();
    await s.result('service.assignment.list', page([ANA, PAULA]));

    expect(shown()).toEqual(saved);
    expect(unsavedChangesIn(s.inDoc('service-form')!)).toBeUndefined();
  });
});

describe('ServiceFormModal: «Save changes» assigns whoever is chosen in «Add professional…» (hub#4694)', () => {
  const chooseCarla = async (s: Awaited<ReturnType<typeof setup>>) => {
    await s.choose(CARLA);
    await ionValue(s.el('service-professionals-minutes'), '45', 'ionInput');
    await ionValue(s.el('service-professionals-price'), '100', 'ionInput');
  };
  const BODY = { service_id: 's1', member_id: 'm3', custom_duration: 45, custom_price: 10000 };

  it('assigns Carla with her minutes and price, then saves the service and closes', async () => {
    const s = await setup();
    s.answerBy({ [UPDATE_SERVICE]: [200, CUT], [ASSIGN]: [200, CARLA_ASSIGNED] });
    await chooseCarla(s);
    await s.saveChanges();
    expect(s.writes().map((call) => [call.path, call.body])).toEqual([
      [ASSIGN, BODY],
      [UPDATE_SERVICE, { id: 's1' }],
    ]);
    expect(s.closed()).toBe(true);
    // Ionic paints the window while it leaves: «Add professional…» still says Carla, never empty (hub#4973).
    const leave = leaveOf('service-form');
    expect(leave?.leaving.fields).toContain('service-professionals-member Add professional…=Carla');
    expect(leave?.leaving).toEqual(leave?.pressed);
  });

  it('assigned but its photo refused: the window stays with «Add professional…» empty, and Carla is not assigned twice', async () => {
    const s = await setup();
    const UPLOAD = '/api/service/services/image/upload';
    s.answerBy({ [UPDATE_SERVICE]: [200, CUT], [ASSIGN]: [200, CARLA_ASSIGNED], [UPLOAD]: [422, { error: { code: 'invalid', message: 'No.' } }] });
    s.wrapper.findComponent(ImageField).vm.$emit('update:modelValue', { reference: '', url: 'data:image/png;base64,QUJD', data: 'QUJD' });
    await chooseCarla(s);
    await s.saveChanges();
    expect([s.closed(), s.member().props('modelValue'), s.el('service-professionals-minutes').value]).toEqual([false, null, '']);
    s.answerBy({ [UPDATE_SERVICE]: [200, CUT], [ASSIGN]: [200, CARLA_ASSIGNED], [UPLOAD]: [200, CUT] });
    await s.saveChanges();
    expect(s.writes().map((call) => call.path)).toEqual([ASSIGN, UPDATE_SERVICE, UPLOAD, UPDATE_SERVICE, UPLOAD]);
    expect(s.closed()).toBe(true);
  });

  it('a refused assignment keeps the window open, says why above the list and keeps the person, minutes and price', async () => {
    const s = await setup();
    const message = 'That staff member does not exist in this business.';
    s.answerBy({ [UPDATE_SERVICE]: [200, CUT], [ASSIGN]: [404, { error: { code: 'service.member_not_found', message } }] });
    await chooseCarla(s);
    await s.saveChanges();
    expect(s.writes().map((call) => call.path)).toEqual([ASSIGN]);
    expect(s.closed()).toBe(false);
    expect(s.refusal()?.text()).toContain(message);
    expect([s.member().props('modelValue'), s.el('service-professionals-minutes').value, s.el('service-professionals-price').value]).toEqual([
      CARLA,
      '45',
      '100',
    ]);
  });

  it('assigned but the service refused: saved again, Carla is not assigned twice', async () => {
    const s = await setup();
    s.answerBy({ [UPDATE_SERVICE]: [422, { error: { code: 'invalid', message: 'No.' } }], [ASSIGN]: [200, CARLA_ASSIGNED] });
    await chooseCarla(s);
    await s.saveChanges();
    expect(s.closed()).toBe(false);
    s.answerBy({ [UPDATE_SERVICE]: [200, CUT], [ASSIGN]: [200, CARLA_ASSIGNED] });
    await s.saveChanges();
    expect(s.writes().map((call) => call.path)).toEqual([ASSIGN, UPDATE_SERVICE, UPDATE_SERVICE]);
    expect(s.closed()).toBe(true);
  });

  it('while «Assign» is on its way «Save changes» waits, and then does not assign her again', async () => {
    const s = await setup();
    let answerAssign: (answer: Response) => void = () => {};
    const assigned = new Promise<Response>((resolve) => (answerAssign = resolve));
    s.answerBy({ [UPDATE_SERVICE]: [200, CUT], [ASSIGN]: () => assigned });
    await chooseCarla(s);
    await click(s.el('service-professionals-assign'));
    await s.saveChanges();
    expect(s.writes().map((call) => call.path)).toEqual([ASSIGN]);
    answerAssign(Response.json(CARLA_ASSIGNED));
    await settle();
    await s.saveChanges();
    expect(s.writes().map((call) => call.path)).toEqual([ASSIGN, UPDATE_SERVICE]);
  });

  it('while «Save changes» sends a row, «Assign» waits: Carla is assigned once', async () => {
    const s = await setup();
    let answerRow: (answer: Response) => void = () => {};
    const row = new Promise<Response>((resolve) => (answerRow = resolve));
    s.answerBy({ [UPDATE_SERVICE]: [200, CUT], [UPDATE_ROW]: () => row, [ASSIGN]: [200, CARLA_ASSIGNED] });
    await ionValue(s.el('service-professionals-price-a2'), '33', 'ionInput');
    await chooseCarla(s);
    await s.saveChanges();
    await click(s.el('service-professionals-assign'));
    answerRow(Response.json({ ...PAULA, custom_price: 3300, price: 3300 }));
    await settle();
    expect(s.writes().map((call) => call.path)).toEqual([UPDATE_ROW, ASSIGN, UPDATE_SERVICE]);
  });

  it('a price that is not an amount sends nothing, not even a row that could be saved', async () => {
    const s = await setup();
    s.answerBy({ [UPDATE_SERVICE]: [200, CUT], [UPDATE_ROW]: [200, PAULA], [ASSIGN]: [200, CARLA_ASSIGNED] });
    await ionValue(s.el('service-professionals-price-a2'), '33', 'ionInput');
    await s.choose(CARLA);
    await ionValue(s.el('service-professionals-price'), 'abc', 'ionInput');
    await s.saveChanges();
    expect(s.writes()).toEqual([]);
    expect(s.closed()).toBe(false);
  });

  it.each(['minutes', 'price'])('%s typed with nobody chosen: it asks who, sends nothing, and saves once emptied', async (field) => {
    const s = await setup();
    s.answerBy({ [UPDATE_SERVICE]: [200, CUT] });
    await ionValue(s.el(`service-professionals-${field}`), '45', 'ionInput');
    expect(s.member().props('errorText')).toBeFalsy();
    await s.saveChanges();
    expect(s.writes()).toEqual([]);
    expect(s.closed()).toBe(false);
    expect(s.member().props('errorText')).toBe('Choose the professional, or clear their minutes and price.');
    await ionValue(s.el(`service-professionals-${field}`), '', 'ionInput');
    expect(s.member().props('errorText')).toBeFalsy();
    await s.saveChanges();
    expect(s.writes().map((call) => call.path)).toEqual([UPDATE_SERVICE]);
    expect(s.closed()).toBe(true);
  });

  it('«Retry» of a photo that did not upload asks who too, instead of closing without the minutes', async () => {
    const s = await setup();
    s.answerBy({
      [UPDATE_SERVICE]: [200, CUT],
      '/api/service/services/image/upload': [422, { error: { code: 'invalid', message: 'No.' } }],
    });
    s.wrapper.findComponent(ImageField).vm.$emit('update:modelValue', { reference: '', url: 'data:image/png;base64,QUJD', data: 'QUJD' });
    await s.saveChanges();
    await ionValue(s.el('service-professionals-minutes'), '45', 'ionInput');
    const before = s.writes().length;
    const inView: Element[] = [];
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
      inView.push(this);
    });
    await click(s.el('service-form-photo-retry'));
    await settle();
    expect(s.writes()).toHaveLength(before);
    expect(s.closed()).toBe(false);
    expect(s.member().props('errorText')).toBe('Choose the professional, or clear their minutes and price.');
    // «Retry» is at the top of the window and the question far below it: out of sight, nothing seems to happen.
    expect(inView.some((el) => s.member().element.contains(el))).toBe(true);
  });

  it.each([
    { typed: 'someone chosen', change: (s: Awaited<ReturnType<typeof setup>>) => s.choose(CARLA), restore: (s: Awaited<ReturnType<typeof setup>>) => s.choose(null) },
    {
      typed: 'minutes typed with nobody chosen',
      change: (s: Awaited<ReturnType<typeof setup>>) => ionValue(s.el('service-professionals-minutes'), '45', 'ionInput'),
      restore: (s: Awaited<ReturnType<typeof setup>>) => ionValue(s.el('service-professionals-minutes'), '', 'ionInput'),
    },
  ])('$typed asks «Discard changes?» on every way out; emptied, it closes', async ({ change, restore }) => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({ overlay: () => s.inDoc('service-form'), change: () => change(s), restore: () => restore(s) });
  });
});

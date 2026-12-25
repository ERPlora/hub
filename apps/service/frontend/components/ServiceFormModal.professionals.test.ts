// SERVICE-F02, F32: what is typed in a row of «Professionals who do it» belongs to «Editing service» as much as its
// fields (hub#4539: a stylist's new own price was lost on «Save changes», and «Cancel» or the «×» dropped it without
// asking). «Save changes» saves it with the rest, and closing with it typed asks «Discard changes?».
import { InlineFeedback } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import type { AssignmentOut } from '../operations/assignments';
import { click, ionValue, mountOpen, page, settle } from '../__tests__/mount-service';
import { service } from '../__tests__/service';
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
  return { ...m, el, saveChanges, writes, closed };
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
    const banner = s.wrapper.findAllComponents(InlineFeedback).find((b) => b.attributes('data-testid') === 'service-professionals-error');
    expect(banner?.text()).toContain(message);
    expect(s.el('service-professionals-price-a2').value).toBe('33');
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
});

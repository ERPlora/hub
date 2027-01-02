// A course in the menu's builder (WORKBOOK «Constructor del menú»; COMBO-F05, F06, F12, F19): its name and
// rule («Compulsory · pick 1 · up to 1 · no repeats»), and with the right to manage the handle, «Move
// up», «Move down», «Edit details» and «Withdraw» (the page acts on them). Inside, «Choices»: a row per
// product with its supplement, why it is not offered and «Always on the menu», and per row the handle, up, down,
// «Sold out» / «Available», the «Always on the menu» pin, edit and remove (after its confirmation); below, the product picker, «Supplement», «Add
// choice» and «Add several». A refusal is said inside the course. Every amount is the business's currency: the
// supplement on the row, the field («Supplement (PLN)») and the price in the picker; a dash until it answers.
import { Combo, ConfirmDialog, StatusPill } from '@erplora/ui/components';
import { describe, expect, it, vi } from 'vitest';

import { expectAmountLeftWaitsForMoney, expectSaveWaitsForMoney } from '../../../../base/frontend/__tests__/save-waits-for-money';
import { choice as option } from '../__tests__/menu-view';
import { business, click, EMPLOYEE, ionValue, JAPANESE, type MountOptions, mountCombo, page, POLISH, settle } from '../__tests__/mount-combo';
import type { GroupOut } from '../../../../frontend/generated/operation-types/combo';
import BulkAddModal from './BulkAddModal.vue';
import CourseCard from './CourseCard.vue';

const COURSE: GroupOut = {
  id: 'g1',
  combo_id: 'm1',
  name: 'Mains',
  min_choices: 1,
  max_choices: 1,
  allow_repeat: false,
  sort_order: 0,
  options: [
    option({ id: 'o1', product_id: 'p1', product_name: 'Hake', price_delta: 200 }),
    option({ id: 'o2', product_id: 'p2', product_name: 'Chicken', sku: 'CHI', sort_order: 1, is_available: false, status: 'sold_out' }),
    option({ id: 'o3', product_id: 'p3', product_name: 'Pork', sku: 'POR', sort_order: 2, status: 'product_inactive' }),
  ],
};

async function setup(course: GroupOut = COURSE, options: MountOptions = {}) {
  const m = await mountCombo(CourseCard, { props: { course, index: 0, count: 2 }, ...options });
  await m.live();
  const el = (testid: string) => m.inDoc(testid) as HTMLElement & { disabled?: boolean; errorText?: string; label?: string; value?: unknown };
  const picker = () => m.wrapper.findComponent(Combo);
  const posts = () => m.sent().filter((call) => call.method === 'POST');
  /** What a choice's row reads (the label; the row's own buttons come after it). */
  const label = (id: string) =>
    el(`combo-choice-${id}`)
      .querySelector('.combo-course__choice')
      ?.innerHTML.replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;|\s+/g, ' ')
      .trim();
  return { ...m, el, picker, posts, label };
}

describe('CourseCard: the course', () => {
  it('says its name and its rule, and offers its actions to whoever manages', async () => {
    const s = await setup();
    expect(s.el('combo-course-g1-name').textContent).toBe('Mains');
    expect(s.el('combo-course-g1-rule').textContent?.trim()).toBe('Compulsory · pick 1 · up to 1 · no repeats');
    expect(s.el('combo-course-g1-up').disabled).toBe(true);
    expect(s.el('combo-course-g1-down').disabled).toBe(false);
    await click(s.el('combo-course-g1-down'));
    await click(s.el('combo-course-g1-edit'));
    await click(s.el('combo-course-g1-delete'));
    expect([s.wrapper.emitted('move'), s.wrapper.emitted('edit'), s.wrapper.emitted('remove')]).toEqual([[[1]], [[]], [[]]]);
  });

  it('an employee only reads it', async () => {
    const s = await setup(COURSE, { session: EMPLOYEE });
    expect(s.inDoc('combo-course-g1-edit')).toBeNull();
    expect(s.inDoc('combo-choice-o1-delete')).toBeNull();
    expect(s.picker().exists()).toBe(false);
  });
});

describe('CourseCard: its choices', () => {
  it('a row per product, with its supplement and why it is not offered', async () => {
    const s = await setup();
    expect(s.label('o1')).toBe('Hake +€2.00');
    expect(s.label('o2')).toContain('Chicken');
    expect(s.el('combo-choice-o2-status').textContent?.trim()).toBe('Sold out');
    expect(s.el('combo-choice-o3-status').textContent?.trim()).toBe('Deactivated in Inventory');
    expect(s.inDoc('combo-choice-o1-status')).toBeNull();
  });

  it('INVENTORY-F29: a product sold out in Inventory says so, a warning like the course\'s own sold out (it comes back)', async () => {
    const s = await setup({ ...COURSE, options: [option({ id: 'o4', product_id: 'p4', product_name: 'Flan', sku: 'FLA', status: 'product_sold_out' })] });
    expect(s.el('combo-choice-o4-status').textContent?.trim()).toBe('Sold out in Inventory');
    const pill = s.wrapper.findAllComponents(StatusPill).find((found) => found.attributes('data-testid') === 'combo-choice-o4-status');
    expect(pill?.props('tone')).toBe('warning');
  });

  it('a course without choices says nobody can resolve it', async () => {
    const s = await setup({ ...COURSE, options: [] });
    expect(s.el('combo-course-g1-empty').textContent).toContain('No choices yet: nobody can resolve this course.');
  });

  it('«Sold out» and «Available» switch the choice on the server', async () => {
    const s = await setup();
    s.answer(200, option({}));
    await click(s.el('combo-choice-o1-availability'));
    await click(s.el('combo-choice-o2-availability'));
    expect(s.posts().map((call) => call.body)).toEqual([
      { id: 'o1', is_available: false },
      { id: 'o2', is_available: true },
    ]);
    expect(s.el('combo-choice-o2-availability').textContent).toContain('Available');
  });

  it('COMBO-F19: the pin marks a choice always on the menu on the server, and takes the mark off', async () => {
    const s = await setup({ ...COURSE, options: [COURSE.options[0], option({ id: 'o5', product_id: 'p5', product_name: 'Salad', always_on_menu: true })] });
    expect(s.el('combo-choice-o5-always').textContent?.trim()).toBe('Always on the menu');
    expect(s.inDoc('combo-choice-o1-always')).toBeNull();
    s.answer(200, option({}));
    await click(s.el('combo-choice-o1-always-toggle'));
    await click(s.el('combo-choice-o5-always-toggle'));
    expect(s.posts().map((call) => [call.path, call.body])).toEqual([
      ['/api/combo/options/update', { id: 'o1', always_on_menu: true }],
      ['/api/combo/options/update', { id: 'o5', always_on_menu: false }],
    ]);
  });

  it('COMBO-F19: a refused mark is said inside the course', async () => {
    const s = await setup();
    const message = 'This choice does not exist in this menu.';
    s.answer(404, { error: { code: 'combo.option_not_found', message } });
    await click(s.el('combo-choice-o1-always-toggle'));
    expect(s.el('combo-course-g1-error').textContent).toContain(message);
  });

  it('COMBO-F19: an employee reads «Always on the menu» but has no pin', async () => {
    const s = await setup({ ...COURSE, options: [option({ id: 'o5', always_on_menu: true })] }, { session: EMPLOYEE });
    expect(s.el('combo-choice-o5-always').textContent?.trim()).toBe('Always on the menu');
    expect(s.inDoc('combo-choice-o5-always-toggle')).toBeNull();
  });

  it('up and down save the whole new order at once', async () => {
    const s = await setup();
    s.answer(200, COURSE);
    expect(s.el('combo-choice-o1-up').disabled).toBe(true);
    await click(s.el('combo-choice-o1-down'));
    expect(s.posts()).toEqual([
      { method: 'POST', path: '/api/combo/options/reorder', query: {}, body: { group_id: 'g1', option_ids: ['o2', 'o1', 'o3'] } },
    ]);
  });

  it('dragging a row saves the order it was dropped in', async () => {
    const s = await setup();
    s.answer(200, COURSE);
    const complete = vi.fn();
    s.el('combo-course-g1-choices').dispatchEvent(new CustomEvent('ionItemReorder', { detail: { from: 2, to: 0, complete } }));
    await settle();
    expect(complete).toHaveBeenCalled();
    expect(s.posts().map((call) => call.body)).toEqual([{ group_id: 'g1', option_ids: ['o3', 'o1', 'o2'] }]);
  });

  it('removes a choice after its confirmation', async () => {
    const s = await setup();
    await click(s.el('combo-choice-o2-delete'));
    const dialog = s.wrapper.findComponent(ConfirmDialog);
    expect([dialog.props('title'), dialog.props('message')]).toEqual(['Remove this choice?', 'Remove “Chicken” from the course “Mains”?']);
    s.answer(200, { id: 'o2' });
    dialog.vm.$emit('confirm');
    await settle();
    expect(s.posts().map((call) => [call.path, call.body])).toEqual([['/api/combo/options/delete', { id: 'o2' }]]);
  });
});

describe('CourseCard: adding and editing a choice', () => {
  it('adds the product picked with its supplement, last', async () => {
    const s = await setup();
    expect(s.picker().props('label')).toBe('Catalogue product');
    s.answer(201, option({ id: 'o9' }));
    s.picker().vm.$emit('update:modelValue', { id: 'p9', label: 'Sole' });
    await settle();
    await ionValue(s.el('combo-course-g1-delta'), '1,50', 'ionInput');
    await click(s.el('combo-course-g1-save'));
    expect(s.posts()).toEqual([
      { method: 'POST', path: '/api/combo/options', query: {}, body: { group_id: 'g1', product_id: 'p9', price_delta: 150 } },
    ]);
    // The form is empty again for the next one.
    expect(s.picker().props('modelValue')).toBeNull();
  });

  it('a supplement may be negative', async () => {
    const s = await setup();
    s.answer(201, option({ id: 'o9' }));
    s.picker().vm.$emit('update:modelValue', { id: 'p9', label: 'Sole' });
    await ionValue(s.el('combo-course-g1-delta'), '-0.5', 'ionInput');
    await click(s.el('combo-course-g1-save'));
    expect(s.posts()[0].body).toEqual({ group_id: 'g1', product_id: 'p9', price_delta: -50 });
  });

  it('answers why before sending, under the product until another is picked: none picked, or one the course already offers', async () => {
    const s = await setup();
    const said = () => s.picker().props('errorText') || '';
    const saidOnSaving = async () => {
      await click(s.el('combo-course-g1-save'));
      return said();
    };
    const pickHake = async () => {
      s.picker().element.dispatchEvent(new Event('input', { bubbles: true }));
      s.picker().vm.$emit('update:modelValue', { id: 'p1', label: 'Hake' });
      await settle();
    };
    expect(await saidOnSaving()).toBe('Pick a catalogue product first.');
    // Refused, picked again and refused the same way: it is said again.
    for (let tries = 0; tries < 2; tries++) {
      await pickHake();
      expect(said()).toBe('');
      expect(await saidOnSaving()).toContain('This course already offers that product.');
    }
    expect(s.posts()).toEqual([]);
  });

  it('the server’s refusal is said inside the course', async () => {
    const s = await setup();
    const message = '“Sole” is deactivated in Inventory: activate it before putting it in a menu.';
    s.answer(409, { error: { code: 'combo.product_inactive', message, fields: { product_id: message } } });
    s.picker().vm.$emit('update:modelValue', { id: 'p9', label: 'Sole' });
    await click(s.el('combo-course-g1-save'));
    expect(s.picker().props('errorText')).toBe(message);
  });

  it('the server’s reason under the supplement goes as soon as it is typed again; the product keeps its own (COMBO-F06)', async () => {
    const s = await setup();
    const product = '“Sole” is deactivated in Inventory: activate it before putting it in a menu.';
    const supplement = 'Enter an amount.';
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { product_id: product, price_delta: supplement } } });
    s.picker().vm.$emit('update:modelValue', { id: 'p9', label: 'Sole' });
    await ionValue(s.el('combo-course-g1-delta'), '1,50', 'ionInput');
    await click(s.el('combo-course-g1-save'));
    expect([s.picker().props('errorText'), s.el('combo-course-g1-delta').errorText]).toEqual([product, supplement]);

    s.el('combo-course-g1-delta').dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(s.el('combo-course-g1-delta'), '2', 'ionInput');
    expect([s.picker().props('errorText'), s.el('combo-course-g1-delta').errorText || '']).toEqual([product, '']);
  });

  it('a refusal of no field goes from the course as soon as the supplement or the product changes', async () => {
    const s = await setup();
    const busy = 'The business is busy. Try again.';
    s.answer(409, { error: { code: 'base.hub_busy', message: busy } });
    s.picker().vm.$emit('update:modelValue', { id: 'p9', label: 'Sole' });
    await click(s.el('combo-course-g1-save'));
    expect(s.el('combo-course-g1-error').textContent).toContain(busy);
    await ionValue(s.el('combo-course-g1-delta'), '2', 'ionInput');
    expect(s.inDoc('combo-course-g1-error')).toBeNull();
    await click(s.el('combo-course-g1-save'));
    expect(s.el('combo-course-g1-error').textContent).toContain(busy);
    s.picker().vm.$emit('update:modelValue', { id: 'p8', label: 'Hake' });
    await click(document.body);
    expect(s.inDoc('combo-course-g1-error')).toBeNull();
  });

  it('«Edit» on a choice brings its form into view, below every choice of the course (COMBO-F05)', async () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    try {
      const s = await setup();
      await click(s.el('combo-choice-o1-edit'));
      await settle();
      const brought = scrolled.mock.contexts.map((element) => element as Element);
      expect(brought.some((element) => element.contains(s.el('combo-course-g1-editing')) && element.contains(s.el('combo-course-g1-delta')))).toBe(true);
    } finally {
      scrolled.mockRestore();
    }
  });

  it('editing a choice keeps its place and sends only what changed', async () => {
    const s = await setup();
    await click(s.el('combo-choice-o1-edit'));
    expect(s.el('combo-course-g1-editing').textContent).toContain('Editing “Hake”. It keeps its position in the course.');
    expect(s.picker().props('modelValue')).toEqual({ id: 'p1', label: 'Hake' });
    expect(s.el('combo-course-g1-delta').value).toBe('2.00');
    s.answer(200, option({}));
    await ionValue(s.el('combo-course-g1-delta'), '2,50', 'ionInput');
    await click(s.el('combo-course-g1-save'));
    expect(s.posts()).toEqual([{ method: 'POST', path: '/api/combo/options/update', query: {}, body: { id: 'o1', price_delta: 250 } }]);
  });

  it('«Add several» opens the picker of the catalogue for this course', async () => {
    const s = await setup();
    await click(s.el('combo-course-g1-bulk'));
    expect([s.wrapper.findComponent(BulkAddModal).props('open'), s.wrapper.findComponent(BulkAddModal).props('course')]).toEqual([true, COURSE]);
  });

  it('speaks Spanish', async () => {
    const s = await setup(COURSE, { locale: 'es' });
    expect(s.el('combo-course-g1-rule').textContent?.trim()).toBe('Obligatorio · elige 1 · hasta 1 · sin repetir');
    expect(s.el('combo-choice-o3-status').textContent?.trim()).toBe('Desactivado en Inventario');
    expect(s.el('combo-course-g1-save').textContent).toContain('Añadir elección');
    const sold = await setup({ ...COURSE, options: [option({ id: 'o4', product_id: 'p4', product_name: 'Flan', status: 'product_sold_out' })] }, { locale: 'es' });
    expect(sold.el('combo-choice-o4-status').textContent?.trim()).toBe('Agotado en Inventario');
  });
});

describe('CourseCard: in the business’s currency', () => {
  const HAKE = { id: 'p1', name: 'Hake', sku: 'HAK', price: 1400, unit: 'ud', pricing_unit: 'ud', price_quantity: '1' };

  it('in Poland the supplement is in złoty: on the row, in the field «Supplement (PLN)», in the picker and when saved', async () => {
    const s = await setup(COURSE, { business: business(POLISH), locale: 'es' });
    expect(s.label('o1')).toBe('Hake +2,00 zł');
    expect(s.el('combo-course-g1-delta').label).toBe('Suplemento (PLN)');
    s.answerBy({ '/api/inventory/products': [200, page([HAKE])] });
    const options = await (s.picker().props('search') as (query: string) => Promise<Array<{ hint?: string }>>)('');
    expect(options.map((o) => o.hint?.replace(/[\u00a0\u202f]/g, ' '))).toEqual(['HAK · 14,00 zł']);
    s.answer(201, option({ id: 'o9' }));
    s.picker().vm.$emit('update:modelValue', { id: 'p9', label: 'Sole' });
    await ionValue(s.el('combo-course-g1-delta'), '1,50 zł', 'ionInput');
    await click(s.el('combo-course-g1-save'));
    expect(s.posts().at(-1)?.body).toEqual({ group_id: 'g1', product_id: 'p9', price_delta: 150 });
  });

  it('a euro amount is never read as złoty: the field says it is not an amount and nothing is sent', async () => {
    const s = await setup(COURSE, { business: business(POLISH) });
    s.picker().vm.$emit('update:modelValue', { id: 'p9', label: 'Sole' });
    await ionValue(s.el('combo-course-g1-delta'), '1,50 €', 'ionInput');
    await click(s.el('combo-course-g1-save'));
    // The platform's signed money field (hub#924, as in Modifiers): it says how a discount is written too.
    expect(s.el('combo-course-g1-delta').errorText).toBe('This is not an amount. Type a figure, for example 1.50, or -0.50 for a discount.');
    expect(s.posts()).toEqual([]);
  });

  it('in yen a supplement has no decimals: editing shows «200» and «250» is saved as 250', async () => {
    const s = await setup(COURSE, { business: business(JAPANESE) });
    expect(s.label('o1')).toBe('Hake +¥200');
    await click(s.el('combo-choice-o1-edit'));
    expect(s.el('combo-course-g1-delta').value).toBe('200');
    s.answer(200, option({}));
    await ionValue(s.el('combo-course-g1-delta'), '250', 'ionInput');
    await click(s.el('combo-course-g1-save'));
    expect(s.posts()).toHaveLength(1);
    expect(s.posts()[0]).toEqual({ method: 'POST', path: '/api/combo/options/update', query: {}, body: { id: 'o1', price_delta: 250 } });
  });

  it('until the business answers, a dash and «Supplement»; an edit opened then follows the currency when it arrives', async () => {
    const s = await setup(COURSE, { business: null });
    expect(s.label('o1')).toBe('Hake —');
    expect(s.el('combo-course-g1-delta').label).toBe('Supplement');
    await click(s.el('combo-choice-o1-edit'));
    expect(s.el('combo-course-g1-delta').value).toBe('2.00');
    await s.result('base.business.get', business(JAPANESE));
    expect(s.label('o1')).toBe('Hake +¥200');
    expect(s.el('combo-course-g1-delta').label).toBe('Supplement (JPY)');
    // Untouched, the field is rewritten from the choice with the yen's decimals: saving changes nothing.
    expect(s.el('combo-course-g1-delta').value).toBe('200');
    await click(s.el('combo-course-g1-save'));
    expect(s.posts()).toEqual([]);
  });

  // hub#946 (COMBO-F06): the supplement is read in the business's money, never before it answers: «1500» would be read
  // with two decimals and saved as 150000 yen. «Add choice» waits in grey (a click on it reaches nothing either, and the
  // field says nothing meanwhile, also with the yen's symbol), then the supplement is 1500 yen.
  it.each(['1500', '¥1500'])('a supplement «%s» typed before the business answers: «Add choice» waits in grey, then 1500 yen (hub#946)', async (typed) => {
    const s = await setup(COURSE, { business: null });
    s.answer(201, option({ id: 'o9' }));
    s.picker().vm.$emit('update:modelValue', { id: 'p9', label: 'Sole' });
    await settle();
    await ionValue(s.el('combo-course-g1-delta'), typed, 'ionInput');
    const window = { wrapper: s.wrapper, save: () => s.el('combo-course-g1-save'), amount: () => s.el('combo-course-g1-delta'), sent: s.posts, settle, submit: null };
    await expectSaveWaitsForMoney(window, () => s.result('base.business.get', business(JAPANESE)));
    await click(s.el('combo-course-g1-save'));
    expect(s.posts()).toEqual([{ method: 'POST', path: '/api/combo/options', query: {}, body: { group_id: 'g1', product_id: 'p9', price_delta: 1500 } }]);
  });

  it('what the person typed before the business answers stays as typed, and is read in its currency', async () => {
    const s = await setup(COURSE, { business: null });
    await click(s.el('combo-choice-o1-edit'));
    await ionValue(s.el('combo-course-g1-delta'), '350', 'ionInput');
    await s.result('base.business.get', business(JAPANESE));
    expect(s.el('combo-course-g1-delta').value).toBe('350');
    s.answer(200, option({}));
    await click(s.el('combo-course-g1-save'));
    expect(s.posts()).toEqual([{ method: 'POST', path: '/api/combo/options/update', query: {}, body: { id: 'o1', price_delta: 350 } }]);
  });

  // hub#945 (COMBO-F06): a supplement typed with its sign and left before the business answers is neither rewritten
  // nor called «not an amount»; once it answers, it is read in its money.
  it.each([
    ['¥150', JAPANESE, 150],
    ['-0,50 zł', POLISH, -50],
  ] as const)('«%s» left before the business says its currency stays as typed and unmarked, then is read in it (hub#945)', async (typed, money, delta) => {
    const s = await setup(COURSE, { business: null });
    s.picker().vm.$emit('update:modelValue', { id: 'p9', label: 'Sole' });
    await settle();
    await expectAmountLeftWaitsForMoney({ amount: () => s.el('combo-course-g1-delta'), settle }, typed, () => s.result('base.business.get', business(money)));
    s.answer(201, option({ id: 'o9' }));
    await click(s.el('combo-course-g1-save'));
    expect(s.posts()).toEqual([{ method: 'POST', path: '/api/combo/options', query: {}, body: { group_id: 'g1', product_id: 'p9', price_delta: delta } }]);
  });

  // COMBO-F06, hub#924: the supplement is the platform's money field with a sign, as in Modifiers: a phone's decimal
  // keyboard has no minus, so «±» at the end of the field turns it into a discount (a cheaper choice) and back.
  it('«±» turns a supplement into a discount and back; the discount is saved negative', async () => {
    const s = await setup(COURSE, { business: business(POLISH) });
    s.picker().vm.$emit('update:modelValue', { id: 'p9', label: 'Sole' });
    await ionValue(s.el('combo-course-g1-delta'), '1,50', 'ionInput');
    const sign = s.el('combo-course-g1-delta-sign');
    await click(sign);
    const discount = s.el('combo-course-g1-delta').value;
    await click(sign);
    const back = s.el('combo-course-g1-delta').value;
    await click(sign);
    s.answer(201, option({ id: 'o9' }));
    await click(s.el('combo-course-g1-save'));
    expect({ discount, back, sent: s.posts().at(-1)?.body }).toEqual({
      discount: '-1,50',
      back: '1,50',
      sent: { group_id: 'g1', product_id: 'p9', price_delta: -150 },
    });
  });
});

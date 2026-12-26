import { describe, expect, it } from 'vitest';
import { ref } from 'vue';

import { COLA, customerRow, LOIN, orderOut, productRow, lineOut, unpricedRow } from '../__tests__/mount-sales-order';
import { nextWeekday, useOrderDraft } from './useOrderDraft';

const BEER = productRow();

describe('the order on screen (SALES_ORDER-F02, F04)', () => {
  it('adds a product with its boxes, changes them and drops it at zero, in the order they were added', () => {
    const draft = useOrderDraft('2026-12-10');
    draft.setBoxes(BEER, 10);
    draft.setBoxes(COLA, 4);
    draft.setBoxes(BEER, 12);
    expect(draft.items.value.map((item) => [item.name, item.boxes])).toEqual([
      ['Cerveza rubia caja 24 × 33 cl', 12],
      ['Refresco de cola caja 24 × 33 cl', 4],
    ]);
    expect(draft.boxesOf('p1')).toBe(12);
    draft.setBoxes(BEER, 0);
    expect(draft.items.value.map((item) => item.productId)).toEqual(['p5']);
    expect(draft.boxesOf('p1')).toBe(0);
  });

  it('adds up without VAT, with each line’s discount, and estimates the lines sold by weight', () => {
    const draft = useOrderDraft('2026-12-10');
    draft.setBoxes(BEER, 10);
    draft.setBoxes(LOIN, 2);
    expect(draft.setDiscount('p1', '5')).toBe(true);
    expect([draft.figures.value.base, draft.figures.value.estimated, draft.figures.value.toWeigh]).toEqual([15160 + 8100, true, 1]);
    draft.setKilos('p17', '10.35');
    expect([draft.figures.value.base, draft.figures.value.estimated]).toEqual([15160 + 8384, false]);
  });

  it('refuses a discount that is not from 0 to 100 with two decimals at most, and reads a comma', () => {
    const draft = useOrderDraft('2026-12-10');
    draft.setBoxes(BEER, 1);
    expect([draft.setDiscount('p1', '101'), draft.setDiscount('p1', '5,555'), draft.setDiscount('p1', 'mucho')]).toEqual([false, false, false]);
    expect(draft.setDiscount('p1', '7,5')).toBe(true);
    expect(draft.linesIn()).toEqual([{ product_id: 'p1', boxes: 1, discount: '7.5' }]);
    expect(draft.setDiscount('p1', '')).toBe(true);
    // Nothing typed: the line goes with its Price lists rule's discount, if any.
    expect(draft.linesIn()).toEqual([{ product_id: 'p1', boxes: 1, discount: null }]);
  });

  it('keeps a refused discount as typed until it is put right or its line goes, and names the first line with one', () => {
    const draft = useOrderDraft('2026-12-10');
    draft.setBoxes(BEER, 1);
    draft.setBoxes(COLA, 1);
    draft.setDiscount('p1', '10');
    draft.setDiscount('p5', '5,555');
    draft.setDiscount('p1', '101');
    expect([draft.refusedDiscounts.value, draft.refusedLine.value]).toEqual([{ p5: '5,555', p1: '101' }, 'p1']);
    draft.setDiscount('p1', '10');
    expect([draft.refusedDiscounts.value, draft.refusedLine.value]).toEqual([{ p5: '5,555' }, 'p5']);
    draft.setLineBoxes('p5', 0);
    expect([draft.refusedDiscounts.value, draft.refusedLine.value]).toEqual([{}, null]);
    draft.setDiscount('p1', '101');
    draft.setBoxes(BEER, 0);
    expect(draft.refusedLine.value).toBeNull();
  });

  it('forgets the refused discounts of the order it leaves', () => {
    const draft = useOrderDraft('2026-12-10');
    draft.setBoxes(BEER, 1);
    draft.setDiscount('p1', '101');
    draft.reset();
    expect(draft.refusedDiscounts.value).toEqual({});
    draft.setBoxes(BEER, 1);
    draft.setDiscount('p1', '101');
    draft.load(orderOut({ lines: [lineOut()] }), customerRow());
    expect(draft.refusedDiscounts.value).toEqual({});
  });

  it('repeats an order’s boxes at today’s prices, without its discounts, leaving out what is no longer sold', () => {
    const draft = useOrderDraft('2026-12-10');
    draft.setBoxes(BEER, 1);
    draft.setDiscount('p1', '10');
    draft.repeat([{ product_id: 'p1', boxes: 10 }, { product_id: 'gone', boxes: 3 }, { product_id: 'p5', boxes: 4 }], [BEER, COLA]);
    expect(draft.linesIn()).toEqual([
      { product_id: 'p1', boxes: 10, discount: null },
      { product_id: 'p5', boxes: 4, discount: null },
    ]);
  });

  it('leaves out of a repeated order, and keeps the price of, a product that cannot be priced yet', () => {
    const unpriced = unpricedRow({ product_id: 'p5' });
    const draft = useOrderDraft('2026-12-10');
    draft.setBoxes(BEER, 10);
    draft.repeat([{ product_id: 'p1', boxes: 10 }, { product_id: 'p5', boxes: 4 }], [BEER, unpriced]);
    expect(draft.linesIn()).toEqual([{ product_id: 'p1', boxes: 10, discount: null }]);
    draft.reprice([unpricedRow()]);
    expect([draft.items.value[0].price, draft.figures.value.base]).toEqual([1596, 15960]);
  });

  it('prices its lines again from the rows of another customer, keeping their boxes and discounts', () => {
    const draft = useOrderDraft('2026-12-10');
    draft.setBoxes(BEER, 10);
    draft.setBoxes(COLA, 4);
    draft.setDiscount('p1', '5');
    draft.reprice([productRow({ price: 1680, tax_rate: '10.00', out_of_stock: true })]);
    expect(draft.items.value.map((item) => [item.productId, item.boxes, item.price, item.taxRate, item.discount, item.outOfStock])).toEqual([
      ['p1', 10, 1680, '10.00', '5', true],
      ['p5', 4, 1368, '21.00', '0', false],
    ]);
    expect(draft.figures.value.base).toBe(15960 + 5472);
  });

  it('closes the equivalence surcharge of a product apart from its VAT, from the catalog and from a saved order', () => {
    const hinge = productRow({ product_id: 'p8', name: 'Bisagra', price: 237, surcharge_rate: '5.20' });
    const draft = useOrderDraft('2026-12-10');
    draft.setBoxes(hinge, 20);
    expect([draft.figures.value.rates.map((rate) => [rate.tax, rate.surcharge]), draft.figures.value.total]).toEqual([[[995, 246]], 5981]);
    draft.load(orderOut({ lines: [lineOut({ product_id: 'p8', boxes: 20, unit_price: 237, surcharge_rate: '5.20' })] }), customerRow());
    expect(draft.figures.value.total).toBe(5981);
    draft.reprice([productRow({ product_id: 'p8', price: 237, surcharge_rate: '0.00' })]);
    expect(draft.figures.value.total).toBe(5735);
  });

  it('keeps a price for a hundred units as it is set, from the catalog, a new price or a saved order', () => {
    const screws = productRow({ product_id: 'p9', name: 'Tornillo', price: 350, price_quantity: '100.000' });
    const draft = useOrderDraft('2026-12-10');
    draft.setBoxes(screws, 250);
    expect(draft.figures.value.base).toBe(875);
    draft.reprice([productRow({ product_id: 'p9', price: 3000, price_quantity: '1000.000' })]);
    expect(draft.figures.value.base).toBe(750);
    draft.load(orderOut({ lines: [lineOut({ product_id: 'p9', boxes: 250, unit_price: 350, price_quantity: '100.000' })] }), customerRow());
    expect(draft.figures.value.base).toBe(875);
  });

  it('takes a pending order to change it, with its discounts, its delivery and its note', () => {
    const draft = useOrderDraft('2026-12-10');
    const order = orderOut({ note: 'Por la tarde', delivery_date: '2026-12-14', lines: [lineOut({ discount: '5.00', discount_typed: true })] });
    draft.load(order, customerRow());
    expect([draft.editing.value?.number, draft.delivery.value, draft.note.value, draft.customer.value?.name]).toEqual([
      'P-2026-0142',
      '2026-12-14',
      'Por la tarde',
      'Bar La Plaza',
    ]);
    expect(draft.linesIn()).toEqual([{ product_id: 'p1', boxes: 10, discount: '5' }]);
    draft.reset();
    expect([draft.items.value, draft.editing.value, draft.note.value, draft.customer.value]).toEqual([[], null, '', null]);
  });

  it('sends the real kilos of the lines sold by weight only', () => {
    const draft = useOrderDraft('2026-12-10');
    draft.setBoxes(BEER, 1);
    draft.setBoxes(LOIN, 2);
    draft.setKilos('p17', '10.35');
    expect(draft.weightsIn()).toEqual([{ product_id: 'p17', kilos: '10.35' }]);
  });

  it('takes a weighed line back to be weighed when its boxes change, and keeps its kilos while they do not (SALES_ORDER-F07)', () => {
    const draft = useOrderDraft('2026-12-10');
    draft.setBoxes(LOIN, 2);
    draft.setKilos('p17', '9.12');
    draft.setBoxes(LOIN, 2);
    draft.setLineBoxes('p17', 2);
    expect([draft.weightsIn(), draft.figures.value.estimated]).toEqual([[{ product_id: 'p17', kilos: '9.12' }], false]);
    // Two more boxes on the line: the 9,12 kg were those of two; four go unweighed, an estimate, until they are weighed.
    draft.setLineBoxes('p17', 4);
    expect([draft.weightsIn(), draft.figures.value.estimated, draft.figures.value.toWeigh, draft.figures.value.base]).toEqual([[], true, 1, 4 * 5 * 810]);
    draft.setKilos('p17', '18.40');
    draft.setBoxes(LOIN, 3);
    expect([draft.weightsIn(), draft.figures.value.toWeigh]).toEqual([[], 1]);
  });

  it('is delivered the next weekday unless another day is chosen', () => {
    expect([nextWeekday('2026-12-10'), nextWeekday('2026-12-11'), nextWeekday('2026-12-12')]).toEqual(['2026-12-11', '2026-12-14', '2026-12-14']);
  });
});

describe('what the order on screen has not saved yet (BASE-F05)', () => {
  it('a new order holds nothing until a line goes in, and nothing again once emptied', () => {
    const draft = useOrderDraft('2026-12-10');
    expect(draft.unsaved.value).toBe(false);
    draft.customer.value = customerRow();
    expect(draft.unsaved.value).toBe(false);
    draft.setBoxes(BEER, 3);
    expect(draft.unsaved.value).toBe(true);
    draft.reset();
    expect(draft.unsaved.value).toBe(false);
  });

  it('a pending order taken to change holds nothing as it came, and holds a change of its note or its delivery', () => {
    const draft = useOrderDraft('2026-12-10');
    draft.load(orderOut({ note: 'Por la tarde', delivery_date: '2026-12-14', lines: [lineOut()] }), customerRow());
    expect(draft.unsaved.value).toBe(false);
    draft.setNote('Por la mañana');
    expect(draft.unsaved.value).toBe(true);
    draft.setNote('Por la tarde');
    draft.setDelivery('2026-12-15');
    expect(draft.unsaved.value).toBe(true);
  });

  it('today’s prices of a pending order taken to change are nothing the person wrote, and what they wrote is still held', () => {
    const draft = useOrderDraft('2026-12-10');
    draft.load(orderOut({ lines: [lineOut()] }), customerRow());
    draft.reprice([productRow({ price: 1680 })]);
    expect([draft.items.value[0].price, draft.unsaved.value]).toEqual([1680, false]);
    draft.setNote('Por la mañana');
    draft.reprice([productRow({ price: 1700 })]);
    expect([draft.items.value[0].price, draft.unsaved.value]).toEqual([1700, true]);
  });

  it('a pending order taken to change holds nothing once saved and emptied', () => {
    const draft = useOrderDraft('2026-12-10');
    draft.load(orderOut({ note: 'Por la tarde', delivery_date: '2026-12-14', lines: [lineOut()] }), customerRow());
    draft.setNote('Por la mañana');
    draft.reset();
    expect(draft.unsaved.value).toBe(false);
  });
});

describe('the discount of a Price lists rule (PRICING-F13)', () => {
  const THREE_FOR_TWO = { discount: '28.57', rule: 'Compra 2, llévate 1' };

  it('a line takes its rule’s discount until one is typed, which prevails, also 0; emptying it gives the rule back', () => {
    const draft = useOrderDraft('2026-12-10');
    draft.setBoxes(COLA, 7);
    draft.reprice([{ ...COLA, ...THREE_FOR_TWO }]);
    expect(draft.items.value.map((item) => [item.discount, item.typed, item.offer])).toEqual([['28.57', false, THREE_FOR_TWO]]);
    expect(draft.figures.value.base).toBe(7 * 977);
    expect(draft.linesIn()).toEqual([{ product_id: 'p5', boxes: 7, discount: null }]);
    expect(draft.setDiscount('p5', '0')).toBe(true);
    draft.reprice([{ ...COLA, discount: '33.33', rule: 'Compra 2, llévate 1' }]);
    expect([draft.items.value[0].discount, draft.linesIn()[0].discount]).toEqual(['0', '0']);
    expect(draft.setDiscount('p5', ' ')).toBe(true);
    expect([draft.items.value[0].discount, draft.linesIn()[0].discount]).toEqual(['33.33', null]);
  });

  it('a pending order taken to change keeps its typed discounts and leaves its rules’ to today’s prices', () => {
    const draft = useOrderDraft('2026-12-10');
    const lines = [lineOut({ discount: '28.57', rule: 'Compra 2, llévate 1' }), lineOut({ product_id: 'p5', discount: '5.00', rule: '', discount_typed: true })];
    draft.load(orderOut({ lines }), customerRow());
    expect(draft.items.value.map((item) => [item.discount, item.typed, item.offer])).toEqual([
      ['28.57', false, THREE_FOR_TWO],
      ['5', true, null],
    ]);
    draft.reprice([productRow()]);
    expect(draft.linesIn().map((line) => line.discount)).toEqual([null, '5']);
    expect(draft.items.value[0].discount).toBe('0');
  });

  it('a typed 0 taken to change stays typed, and today’s rule does not come back over it', () => {
    const draft = useOrderDraft('2026-12-10');
    draft.load(orderOut({ lines: [lineOut({ product_id: 'p5', discount: '0.00', rule: '', discount_typed: true })] }), customerRow());
    expect(draft.items.value.map((item) => [item.discount, item.typed])).toEqual([['0', true]]);
    draft.reprice([{ ...COLA, discount: '10.00', rule: '10 % desde 5' }]);
    expect([draft.items.value[0].discount, draft.linesIn()[0].discount]).toEqual(['0', '0']);
  });
});

describe('an order left on screen from one day to the next (SALES_ORDER-F04)', () => {
  // Thursday to Friday: the weekday after moves from the Friday to the Monday.
  const THURSDAY = '2026-12-10';
  const FRIDAY = '2026-12-11';

  it('delivers the weekday after the new day while nobody chose one, with nothing to save because of it', () => {
    const today = ref(THURSDAY);
    const draft = useOrderDraft(today);
    expect(draft.delivery.value).toBe('2026-12-11');
    today.value = FRIDAY;
    expect(draft.delivery.value).toBe('2026-12-14');
    expect(draft.unsaved.value).toBe(false);
  });

  it('starts the next order from the day it is, not from the one the screen opened on', () => {
    const today = ref(THURSDAY);
    const draft = useOrderDraft(today);
    draft.setDelivery('2026-12-22');
    today.value = FRIDAY;
    draft.reset();
    expect(draft.delivery.value).toBe('2026-12-14');
  });

  it('keeps the day the person chose, and the one of an order being changed', () => {
    const today = ref(THURSDAY);
    const draft = useOrderDraft(today);
    draft.setDelivery('2026-12-15');
    today.value = FRIDAY;
    expect(draft.delivery.value).toBe('2026-12-15');
    draft.load(orderOut({ delivery_date: '2026-12-14' }), customerRow());
    today.value = '2026-12-14';
    expect(draft.delivery.value).toBe('2026-12-14');
  });

  it('keeps the day chosen for an order being changed, also when it is the one a new order would offer', () => {
    const today = ref(THURSDAY);
    const draft = useOrderDraft(today);
    draft.load(orderOut({ delivery_date: '2026-12-15' }), customerRow());
    draft.setDelivery('2026-12-11');
    expect(draft.unsaved.value).toBe(true);
    today.value = FRIDAY;
    expect(draft.delivery.value).toBe('2026-12-11');
  });

  it('choosing the day it offered again leaves nothing to save', () => {
    const draft = useOrderDraft(THURSDAY);
    draft.setDelivery('2026-12-15');
    expect(draft.unsaved.value).toBe(true);
    draft.setDelivery('2026-12-11');
    expect(draft.unsaved.value).toBe(false);
  });
});

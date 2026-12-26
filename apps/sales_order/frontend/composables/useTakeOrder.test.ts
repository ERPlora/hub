import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { type Answers, COLA, customerRow, flush, lineOut, LOIN, mountSalesOrder, orderOut, page, productRow } from '../__tests__/mount-sales-order';
import { useOrderDraft } from './useOrderDraft';
import { useTakeOrder } from './useTakeOrder';

/** What the lines are priced at once their boxes are put down. */
const PRICES: Answers = { '/api/sales_order/prices': [200, { rows: [productRow(), LOIN] }] };

/** The keys of writes whose first answer was lost: its retry goes as the same attempt, and every other write as another. */
function sameAttemptOnlyOnRetry([lost, retry, ...others]: string[]): void {
  expect(retry).toBe(lost);
  expect(new Set([lost, ...others]).size).toBe(others.length + 1);
}

async function setup(answers: Answers = {}) {
  let draft!: ReturnType<typeof useOrderDraft>;
  let take!: ReturnType<typeof useTakeOrder>;
  const Host = defineComponent({
    setup() {
      draft = useOrderDraft('2026-12-10');
      take = useTakeOrder(draft);
      return () => h('div');
    },
  });
  const m = await mountSalesOrder(Host, { answers, locale: 'es' });
  await flush();
  return { ...m, draft: () => draft, take: () => take };
}

describe('useTakeOrder (SALES_ORDER-F05, F06, F10, F12)', () => {
  it('saves a new order and starts again with another customer', async () => {
    const s = await setup({ '/api/sales_order/orders': [201, orderOut({ number: 'P-2026-0143' })], ...PRICES });
    s.draft().customer.value = customerRow();
    s.draft().setBoxes(productRow(), 10);
    s.draft().setDiscount('p1', '5');
    await flush();

    expect(await s.take().save()).toBe('P-2026-0143');
    expect(s.sent().at(-1)?.body).toEqual({
      customer_id: 'c1',
      lines: [{ product_id: 'p1', boxes: 10, discount: '5' }],
      delivery_date: '2026-12-11',
      note: '',
      attempt_key: expect.stringMatching(/^sales-order-new-[\w-]{36}$/),
    });
    expect([s.draft().customer.value, s.draft().items.value]).toEqual([null, []]);
  });

  it('an order whose answer was lost says so, and saving it again is the same attempt; the next order is another (hub#4538)', async () => {
    const s = await setup(PRICES);
    const save = async (answer: Answers[string]) => {
      s.answerBy({ '/api/sales_order/orders': answer });
      s.draft().customer.value = customerRow();
      s.draft().setBoxes(productRow(), 10);
      return s.take().save();
    };
    const keys = () => s.sent().filter((sent) => sent.path === '/api/sales_order/orders').map((sent) => (sent.body as { attempt_key: string }).attempt_key);
    const saved: Answers[string] = [201, orderOut({ number: 'P-2026-0143' })];
    const said = () => [s.take().failure.value, s.take().unconfirmed.value];

    expect(await save([502, 'Bad gateway'])).toBeNull();
    expect(said()).toEqual(['No hemos podido confirmar si el pedido se guardó. Si vuelves a guardarlo no se duplicará.', true]);
    expect(await save(saved)).toBe('P-2026-0143');
    expect(await save(saved)).toBe('P-2026-0143');
    expect(await save([409, { error: { code: 'sales_order.attempt_key_reused', message: 'Ya está guardado.' } }])).toBeNull();
    expect(said()).toEqual(['Ya está guardado.', false]);
    await save(saved);

    sameAttemptOnlyOnRetry(keys());
  });

  it('keeps the order on screen and says why when it could not be saved', async () => {
    const s = await setup({ '/api/sales_order/orders': [409, { error: { code: 'sales_order.product_gone', message: '«Tónica» ya no se vende.' } }] });
    s.draft().customer.value = customerRow();
    s.draft().setBoxes(productRow(), 10);
    expect(await s.take().save()).toBeNull();
    expect(s.take().failure.value).toBe('«Tónica» ya no se vende.');
    expect(s.draft().items.value).toHaveLength(1);
    s.draft().setBoxes(productRow(), 9);
    await flush();
    expect(s.take().failure.value).toBeNull();
  });

  it('delivers and invoices the order on screen in one step, with its kilos and how it is paid', async () => {
    const s = await setup({ '/api/sales_order/orders/deliver': [200, orderOut({ status: 'invoiced', invoice_number: 'FACT-2026-000871' })], ...PRICES });
    s.draft().customer.value = customerRow();
    s.draft().setBoxes(LOIN, 2);
    s.draft().setKilos('p17', '10,35');
    await flush();

    expect(await s.take().deliver({ payment: 'credit', days: 30 })).toBe('FACT-2026-000871');
    expect(s.sent().at(-1)?.body).toEqual({
      customer_id: 'c1',
      lines: [{ product_id: 'p17', boxes: 2, discount: null }],
      delivery_date: '2026-12-11',
      note: '',
      weights: [{ product_id: 'p17', kilos: '10.35' }],
      payment: 'credit',
      days: 30,
      attempt_key: expect.stringMatching(/^sales-order-[\w-]{36}$/),
    });
  });

  it('a delivery whose answer was lost goes again as the same attempt; the next order is another (hub#4292)', async () => {
    const s = await setup({ '/api/sales_order/orders/deliver': [502, 'Bad gateway'] });
    const deliver = async (answer: Answers[string]) => {
      s.answerBy({ '/api/sales_order/orders/deliver': answer });
      s.draft().customer.value = customerRow();
      s.draft().setBoxes(productRow(), 10);
      return s.take().deliver({ payment: 'cash', days: 30 });
    };
    const keys = () => s.sent().filter((sent) => sent.path.endsWith('/deliver')).map((sent) => (sent.body as { attempt_key: string }).attempt_key);
    const invoiced: Answers[string] = [200, orderOut({ status: 'invoiced', invoice_number: 'FACT-2026-000871' })];

    expect(await deliver([502, 'Bad gateway'])).toBeNull();
    expect(s.take().refusal.value?.message).toBe('No hemos podido confirmar si la factura se emitió. Si vuelves a pulsar Emitir factura no se duplicará.');
    expect(await deliver(invoiced)).toBe('FACT-2026-000871');
    expect(await deliver(invoiced)).toBe('FACT-2026-000871');
    expect(await deliver([409, { error: { code: 'sales_order.attempt_key_reused', message: 'Ya se entregó.' } }])).toBeNull();
    expect(s.take().refusal.value?.message).toBe('Ya se entregó.');
    await deliver(invoiced);

    sameAttemptOnlyOnRetry(keys());
  });

  it('changes a pending order by its id, and delivers it the same way', async () => {
    const order = orderOut({ lines: [lineOut()] });
    const s = await setup({
      '/api/sales_order/orders/detail': [200, order],
      '/api/sales_order/customers': [200, { ...page([customerRow()]), recent: [] }],
      '/api/sales_order/orders/update': [200, order],
    });
    await s.take().change('o142');
    expect([s.draft().editing.value?.number, s.draft().customer.value?.name, s.draft().items.value.length]).toEqual(['P-2026-0142', 'Bar La Plaza', 1]);
    expect(await s.take().save()).toBe('P-2026-0142');
    expect(s.sent().at(-1)).toMatchObject({ path: '/api/sales_order/orders/update', body: { id: 'o142', lines: [{ product_id: 'p1', boxes: 10, discount: null }] } });
  });

  it.each([
    ['at today’s prices, the ones it is saved with', [200, { rows: [productRow({ price: 1680 })] }], [1680, 'ready', null]],
    ['held while today’s prices could not be read', [500, { error: { code: 'server_error', message: 'Inténtalo de nuevo.' } }], [1596, 'error', 'Inténtalo de nuevo.']],
  ] as const)('takes a pending order to change it %s, with nothing to save yet', async (_said, prices, shown) => {
    const s = await setup({
      '/api/sales_order/orders/detail': [200, orderOut()],
      '/api/sales_order/customers': [200, { ...page([customerRow()]), recent: [] }],
      '/api/sales_order/prices': [...prices],
    });
    await s.take().change('o142');
    expect(s.sent().at(-1)).toMatchObject({ path: '/api/sales_order/prices', query: { customer_id: 'c1', product_ids: 'p1' } });
    expect([s.draft().items.value[0].price, s.take().pricing.value, s.take().pricingFailure.value]).toEqual(shown);
    expect(s.draft().unsaved.value).toBe(false);
  });

  it('repeats an order for its customer at today’s prices for its boxes, asking for them once', async () => {
    const order = orderOut({ number: 'P-2026-0137', lines: [lineOut(), lineOut({ id: 'l2', product_id: 'p5', boxes: 4 })] });
    const s = await setup({
      '/api/sales_order/orders/detail': [200, order],
      '/api/sales_order/customers': [200, { ...page([customerRow()]), recent: [] }],
      '/api/sales_order/prices': [200, { rows: [productRow({ price: 1500 }), COLA] }],
    });
    expect(await s.take().repeat('o137')).toBe('P-2026-0137');
    await flush();
    expect(s.sent().filter((call) => call.path === '/api/sales_order/prices')).toMatchObject([{ query: { customer_id: 'c1', product_ids: 'p5', boxes: '4' } }]);
    expect(s.sent().filter((call) => call.path === '/api/sales_order/usual')).toEqual([]);
    expect([s.draft().editing.value, s.draft().items.value.map((item) => [item.productId, item.boxes, item.price])]).toEqual([
      null,
      [
        ['p1', 10, 1500],
        ['p5', 4, 1368],
      ],
    ]);
  });

  it('prices the lines on screen again for the customer chosen instead, the way the order will be saved', async () => {
    const s = await setup({ '/api/sales_order/prices': [200, { rows: [productRow({ price: 1680 })] }] });
    s.draft().customer.value = customerRow();
    s.draft().setBoxes(productRow(), 10);
    s.draft().customer.value = customerRow({ id: 'c2', name: 'Bar Los Arcos' });

    const pricing = s.take().reprice();
    expect(s.take().pricing.value).toBe('loading');
    await pricing;

    expect(s.sent().at(-1)).toMatchObject({ path: '/api/sales_order/prices', query: { customer_id: 'c2', product_ids: 'p1' } });
    expect([s.take().pricing.value, s.draft().items.value[0].price]).toEqual(['ready', 1680]);
  });

  it('prices the lines again for their boxes when the boxes change, at the volume price they reach', async () => {
    const s = await setup({ '/api/sales_order/prices': [200, { rows: [productRow({ price: 1490 })] }] });
    s.draft().customer.value = customerRow();
    s.draft().setBoxes(productRow(), 12);
    await flush();

    expect(s.sent().filter((call) => call.path === '/api/sales_order/prices')).toMatchObject([{ query: { customer_id: 'c1', product_ids: 'p1', boxes: '12' } }]);
    expect([s.take().pricing.value, s.draft().items.value[0].price]).toEqual(['ready', 1490]);

    s.draft().setLineBoxes('p1', 9);
    await flush();
    const asked = () => s.sent().filter((call) => call.path === '/api/sales_order/prices');
    expect(asked().at(-1)).toMatchObject({ query: { boxes: '9' } });

    s.draft().setLineBoxes('p1', 9);
    await flush();
    expect(asked()).toHaveLength(2);
  });

  it('says when the lines could not be priced for the customer chosen instead, until they are', async () => {
    const s = await setup({ '/api/sales_order/prices': [500, { error: { code: 'server_error', message: 'Inténtalo de nuevo.' } }] });
    s.draft().customer.value = customerRow({ id: 'c2' });
    s.draft().setBoxes(productRow(), 10);

    await s.take().reprice();

    expect([s.take().pricing.value, s.take().pricingFailure.value, s.draft().items.value[0].price]).toEqual(['error', 'Inténtalo de nuevo.', 1596]);
  });

  it('asks for no prices without lines on screen', async () => {
    const s = await setup();
    s.draft().customer.value = customerRow();
    await s.take().reprice();
    expect([s.sent().filter((call) => call.path === '/api/sales_order/prices'), s.take().pricing.value]).toEqual([[], 'ready']);
  });

  it.each([
    ['prices', () => Response.json({ rows: [productRow({ price: 1500 })] })],
    ['failure', () => Response.json({ error: { code: 'server_error', message: 'Inténtalo de nuevo.' } }, { status: 500 })],
  ])('keeps the prices of the last customer chosen when the %s for the one before comes later', async (_said, before) => {
    let late!: (answer: Response) => void;
    const answers = [
      () => Promise.resolve(Response.json({ rows: [productRow()] })),
      () => new Promise<Response>((resolve) => (late = resolve)),
      () => Promise.resolve(Response.json({ rows: [productRow({ price: 1680 })] })),
    ];
    const s = await setup({ '/api/sales_order/prices': () => answers.shift()!() });
    s.draft().customer.value = customerRow({ id: 'c2' });
    s.draft().setBoxes(productRow(), 10);
    await flush();
    const first = s.take().reprice();
    s.draft().customer.value = customerRow({ id: 'c3' });
    await s.take().reprice();
    late(before());
    await first;
    expect([s.draft().items.value[0].price, s.take().pricing.value, s.take().pricingFailure.value]).toEqual([1680, 'ready', null]);
  });
});

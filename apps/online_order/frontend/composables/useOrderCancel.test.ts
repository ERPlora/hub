// `useOrderCancel(cancel, restore)` (ONLINE_ORDER-F19): the customer cancels, from «Your orders», a table's order
// nobody has decided yet. It asks first; cancelled, what the order had goes back to the basket. While it goes, it says
// which order it is cancelling and a second one waits; a refusal is said in the server's words, and one that never
// reached the restaurant says there is no connection.
import { ApiError } from '@erplora/ui/sdk';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { mountInShell } from '../__tests__/mount-online-order';
import { CROQUETTES_SENT, VISITOR } from '../__tests__/table-page';
import type { BasketLine } from '../lib/basket';
import en from '../locale/en.json';
import es from '../locale/es.json';
import { useOrderCancel } from './useOrderCancel';

const confirm = vi.hoisted(() => vi.fn<(options: object) => Promise<boolean>>());
vi.mock('@erplora/ui/components', async (original) => (await import('../__tests__/confirm')).componentsConfirmingWith(original, confirm));

const COLA: BasketLine = { key: 1, kind: 'dish', ref: 'cola', name: 'Cola', price: 250, picks: [], quantity: 1, notes: '', unit: 'ud', ratio: [1, 1] };

async function host(cancel: (id: string) => Promise<BasketLine[]>) {
  const restore = vi.fn();
  let cancelling!: ReturnType<typeof useOrderCancel>;
  const Host = defineComponent({
    setup() {
      cancelling = useOrderCancel(cancel, restore);
      return () => h('div');
    },
  });
  await mountInShell(Host, { locale: 'en', session: VISITOR }, { path: '/p/casa-pepe/order/code', session: VISITOR, messages: { en, es } });
  return { cancelling, restore };
}

beforeEach(() => {
  confirm.mockReset();
  confirm.mockResolvedValue(true);
});

describe('useOrderCancel', () => {
  it('asks first, then cancels the order and puts what it had back in the basket', async () => {
    const cancel = vi.fn(async () => [COLA]);
    const { cancelling, restore } = await host(cancel);
    await cancelling.ask(CROQUETTES_SENT);
    expect(confirm).toHaveBeenCalledWith({
      title: 'Cancel this order?',
      message: 'What you ordered goes back to your order, to change it or send it again.',
      tone: 'danger',
      confirmLabel: 'Cancel order',
      cancelLabel: 'Keep it',
    });
    expect(cancel).toHaveBeenCalledWith('order-1');
    expect(restore).toHaveBeenCalledWith([COLA]);
    expect([cancelling.pending.value, cancelling.failure.value]).toEqual([null, null]);
  });

  it('cancels nothing when the customer keeps it', async () => {
    confirm.mockResolvedValue(false);
    const cancel = vi.fn(async () => [COLA]);
    const { cancelling, restore } = await host(cancel);
    await cancelling.ask(CROQUETTES_SENT);
    expect(cancel).not.toHaveBeenCalled();
    expect(restore).not.toHaveBeenCalled();
  });

  it('says which order it is cancelling while it goes, and a second one waits', async () => {
    let done!: (lines: BasketLine[]) => void;
    const cancel = vi.fn(() => new Promise<BasketLine[]>((resolve) => (done = resolve)));
    const { cancelling } = await host(cancel);
    const first = cancelling.ask(CROQUETTES_SENT);
    await vi.waitFor(() => expect(cancelling.pending.value).toBe('order-1'));
    await cancelling.ask({ ...CROQUETTES_SENT, id: 'order-2' });
    done([]);
    await first;
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(cancelling.pending.value).toBeNull();
  });

  it('says the server’s reason, and that there is no connection when it never got there', async () => {
    const decided = new ApiError(409, 'online_order.order_decided', 'This order has already been decided.');
    const refused = await host(vi.fn(async () => Promise.reject(decided)));
    await refused.cancelling.ask(CROQUETTES_SENT);
    expect(refused.cancelling.failure.value).toBe('This order has already been decided.');
    expect(refused.restore).not.toHaveBeenCalled();
    const offline = await host(vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    await offline.cancelling.ask(CROQUETTES_SENT);
    expect(offline.cancelling.failure.value).toBe('No connection. Check it and try again.');
  });
});

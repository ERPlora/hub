// `useQrPrint(ready)`: prints the QR cards a hidden sheet holds, once every QR is drawn and its image decoded, with the
// paper's title; while it prints, `printing` says so, and a print that fails rejects for the page to say why.
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';

import { type QrCard, useQrPrint } from './useQrPrint';

const mocks = vi.hoisted(() => ({ print: vi.fn() }));
vi.mock('../../../../base/frontend/lib/print', () => ({ printPaper: mocks.print }));

const CARD: QrCard = { key: 'pickup', url: 'https://a.erplora.com/p/a/order', title: 'Pickup', alt: 'QR code' };

function host(drawn = true) {
  const ready = ref(drawn);
  let printer!: ReturnType<typeof useQrPrint>;
  mount(
    defineComponent({
      setup() {
        printer = useQrPrint(ready);
        return () => h('div', { ref: printer.holder }, h('section', printer.cards.value.map((card) => h('p', card.title))));
      },
    }),
  );
  return { ready, printer };
}

afterEach(() => mocks.print.mockReset());

describe('useQrPrint', () => {
  it('prints the cards it is given, with the paper’s title', async () => {
    const { printer } = host();
    await printer.print([CARD], 'Pickup QR');
    const [paper, options] = mocks.print.mock.calls[0] as [HTMLElement, { title: string }];
    expect(paper.textContent).toBe('Pickup');
    expect(options).toEqual({ title: 'Pickup QR' });
    expect(printer.printing.value).toBe(false);
  });

  it('waits for every QR to be drawn before it prints', async () => {
    const { ready, printer } = host(false);
    const done = printer.print([CARD], 'Pickup QR');
    await flushPromises();
    await nextTick();
    expect(printer.printing.value).toBe(true);
    expect(mocks.print).not.toHaveBeenCalled();
    ready.value = true;
    await done;
    expect(mocks.print).toHaveBeenCalledOnce();
  });

  it('a print that fails rejects, and it can print again', async () => {
    const { printer } = host();
    mocks.print.mockRejectedValueOnce(new Error('blocked'));
    await expect(printer.print([CARD], 'Pickup QR')).rejects.toThrow('blocked');
    expect(printer.printing.value).toBe(false);
    await printer.print([CARD], 'Pickup QR');
    expect(mocks.print).toHaveBeenCalledTimes(2);
  });
});

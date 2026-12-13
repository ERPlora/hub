// `useTableCheck(api, code)` (ONLINE_ORDER-F06): the table's check as its page reads it through the public door. Read as
// the page opens and kept up to date on its own every few seconds without saying it reads it; a reading that fails
// leaves what it shows and says it may be behind; a QR that no longer opens the table leaves no check, nor more reads.
import { ApiError, type ApiClient } from '@erplora/ui/sdk';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { CHECK, notOffered, shownOnly } from '../__tests__/table-check';
import { REREAD_MS } from './rereadWhile';
import { useTableCheck } from './useTableCheck';

const CODE = 'c'.repeat(22);
const GONE = new ApiError(404, 'online_order.qr_not_active', 'This QR is no longer active; ask the staff for help.');

function host(...answers: unknown[]) {
  const call = vi.fn(async () => {
    const answer = answers.length > 1 ? answers.shift() : answers[0];
    if (answer instanceof Error) throw answer;
    return answer;
  });
  let read!: ReturnType<typeof useTableCheck>;
  mount(
    defineComponent({
      setup() {
        read = useTableCheck({ call } as unknown as ApiClient, CODE);
        return () => h('div');
      },
    }),
  );
  return { read, call };
}

async function tick(times = 1): Promise<void> {
  for (let n = 0; n < times; n += 1) {
    vi.advanceTimersByTime(REREAD_MS);
    await vi.waitFor(() => Promise.resolve());
  }
}

afterEach(() => vi.useRealTimers());

describe('useTableCheck', () => {
  it('reads the check by the table’s code as the page opens; a check with lines is shown, one to pay is offered', async () => {
    const s = host(shownOnly('off'));
    await vi.waitFor(() => expect(s.read.check.value).toEqual(shownOnly('off')));
    expect(s.call).toHaveBeenCalledWith('online_order.public.check', { code: CODE });
    expect([s.read.shown.value, s.read.offered.value]).toEqual([shownOnly('off'), null]);
  });

  it('shows no check with nothing on it', async () => {
    const s = host(notOffered('no_check'));
    await vi.waitFor(() => expect(s.read.check.value).toEqual(notOffered('no_check')));
    expect(s.read.shown.value).toBeNull();
  });

  it('reads it again every few seconds, quietly, and says it may be behind while it cannot', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const s = host(notOffered('no_check'), new TypeError('Failed to fetch'), CHECK);
    await vi.waitFor(() => expect(s.read.check.value).toEqual(notOffered('no_check')));
    await tick();
    await vi.waitFor(() => expect(s.read.stale.value).toBe(true));
    expect([s.read.check.value, s.read.loading.value, s.read.failed.value]).toEqual([notOffered('no_check'), false, false]);
    await tick();
    await vi.waitFor(() => expect(s.read.check.value).toEqual(CHECK));
    expect(s.read.stale.value).toBe(false);
  });

  it('leaves no check, nor more reads, once the QR no longer opens the table', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const s = host(CHECK, GONE);
    await vi.waitFor(() => expect(s.read.check.value).toEqual(CHECK));
    await tick();
    await vi.waitFor(() => expect(s.read.check.value).toBeNull());
    await tick(3);
    expect(s.call).toHaveBeenCalledTimes(2);
    expect([s.read.failed.value, s.read.stale.value]).toEqual([false, false]);
  });
});

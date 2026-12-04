import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { click, mountInvoice } from '../__tests__/mount-invoice';
import SheetStartFailure from './SheetStartFailure.vue';

describe('SheetStartFailure', () => {
  it('says the templates could not be read, why, and offers «Retry»', async () => {
    let retried = 0;
    const m = await mountInvoice(defineComponent(() => () => h(SheetStartFailure, { reason: 'The business is busy.', onRetry: () => (retried += 1) })));
    expect(m.find('sheet-start-failure').text()).toContain('The templates could not be read');
    expect(m.find('sheet-start-failure').text()).toContain('The business is busy.');
    await click(m.find('sheet-start-retry').element);
    expect(retried).toBe(1);
  });
});

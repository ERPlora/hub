import { describe, expect, it, vi } from 'vitest';

import { mountInvoice } from '../__tests__/mount-invoice';
import { plain } from '../lib/format';
import SheetFailure from './SheetFailure.vue';

const HEADING = 'The quote could not be saved';

async function setup(failure: { message: string; retry: boolean }) {
  return mountInvoice(SheetFailure, { props: { failure, heading: HEADING, testid: 'quote-sheet' } });
}

describe('SheetFailure', () => {
  it('a refusal says what the server said, with nothing to retry', async () => {
    const m = await setup({ message: 'This quote can no longer be changed.', retry: false });
    expect(plain(m.find('quote-sheet-failure').text())).toBe('This quote can no longer be changed.');
    expect(m.find('quote-sheet-retry').exists()).toBe(false);
  });

  it('what may work again says it was not done, why, that what was written stays, and offers Retry', async () => {
    const m = await setup({ message: 'The server is busy.', retry: true });
    const text = plain(m.find('quote-sheet-failure').text());
    expect(text).toContain(HEADING);
    expect(text).toContain('The server is busy. Your changes are still on the sheet.');
    await m.find('quote-sheet-retry').trigger('click');
    expect(m.wrapper.emitted('retry')).toHaveLength(1);
  });

  it('comes into view at each try, also when it stops for the same reason', async () => {
    const seen = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    const m = await setup({ message: 'Fix what is marked.', retry: false });
    await vi.waitFor(() => expect(seen).toHaveBeenCalledTimes(1));
    await m.wrapper.setProps({ failure: { message: 'Fix what is marked.', retry: false } });
    await vi.waitFor(() => expect(seen).toHaveBeenCalledTimes(2));
    seen.mockRestore();
  });

  it('does not repeat its heading when the server said nothing else', async () => {
    const m = await setup({ message: HEADING, retry: true });
    expect(plain(m.find('quote-sheet-failure').text()).split(HEADING)).toHaveLength(2);
  });
});

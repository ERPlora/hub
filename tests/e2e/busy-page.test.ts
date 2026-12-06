import { describe, expect, it, vi } from 'vitest';

import { openWhenFree } from './busy-page';

const answer = (status: number, type: string) => ({ status: () => status, headers: () => ({ 'content-type': type }) });
const BUSY = answer(503, 'text/plain; charset=utf-8');
const SHELL = answer(200, 'text/html; charset=utf-8');
const sleep = (): Promise<void> => Promise.resolve();

describe('openWhenFree', () => {
  it('opens the page again while the business answers it is busy, and gives the answer that came', async () => {
    const goto = vi.fn().mockResolvedValueOnce(BUSY).mockResolvedValueOnce(BUSY).mockResolvedValueOnce(SHELL);
    expect(await openWhenFree({ goto }, 'http://a.localhost/x', { sleep })).toBe(SHELL);
    expect(goto).toHaveBeenCalledTimes(3);
  });

  it('fails, saying so, when the business stays busy', async () => {
    const goto = vi.fn().mockResolvedValue(BUSY);
    await expect(openWhenFree({ goto }, 'http://a.localhost/x', { sleep })).rejects.toThrow(
      'http://a.localhost/x: the hub was still busy after 6 tries',
    );
    expect(goto).toHaveBeenCalledTimes(6);
  });

  it('never opens again another answer, also a 503 that reloads by itself (a business being prepared)', async () => {
    const preparing = answer(503, 'text/html; charset=utf-8');
    const goto = vi.fn().mockResolvedValue(preparing);
    expect(await openWhenFree({ goto }, 'http://a.localhost/x', { sleep })).toBe(preparing);
    expect(goto).toHaveBeenCalledTimes(1);
  });
});

// A write of Automations whose answer may be lost: pressed again for the same automation or card it is the same attempt,
// for another one it is another, and a lost answer fails with the sentence that says so, as `wording` shows it.
import { ApiError } from '@erplora/ui/sdk';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { shallowRef } from 'vue';

import { wording } from '../lib/refusal';
import { useAttempted } from './useAttempted';

const command = vi.hoisted(() => ({ run: vi.fn(), error: { value: null as unknown } }));

vi.mock('@erplora/ui/sdk', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/sdk')>()),
  useCommand: () => ({ ...command, pending: shallowRef(false) }),
}));

const UNCONFIRMED = 'We couldn’t confirm whether the copy was made. Copying again won’t make it twice.';
const lost = () => Promise.reject(new TypeError('Failed to fetch'));
const made = () => Promise.resolve({ id: 'f3' });

function setup() {
  const write = useAttempted('flow.flow.duplicate', 'flow-copy', () => UNCONFIRMED);
  const failure = async (on: string, answer: () => Promise<unknown>) => {
    command.run.mockImplementationOnce(answer);
    return write.run({ id: on }, on).then(
      () => null,
      (reason: unknown) => reason,
    );
  };
  const keys = () => command.run.mock.calls.map(([sent]) => (sent as { attempt_key: string }).attempt_key);
  return { write, failure, keys };
}

beforeEach(() => {
  command.run.mockReset();
  command.error.value = null;
});

describe('useAttempted', () => {
  it('a lost answer fails with the sentence that says it could not be confirmed', async () => {
    const reason = await setup().failure('f1', lost);
    expect(reason).toBeInstanceOf(ApiError);
    expect(wording(reason, 'Could not do it now.')).toBe(UNCONFIRMED);
  });

  it('a refusal fails as the server said it', async () => {
    const refusal = new ApiError(404, 'not_found', 'That automation does not exist in this business.');
    command.error.value = refusal;
    expect(await setup().failure('f1', () => Promise.reject(refusal))).toBe(refusal);
  });

  it('pressed again for the same one after a lost answer, it is the same attempt', async () => {
    const s = setup();
    await s.failure('f1', lost);
    await s.failure('f1', made);
    const [first, again] = s.keys();
    expect(first).toMatch(/^flow-copy-[0-9a-f-]{36}$/);
    expect(again).toBe(first);
  });

  it('for another one after a lost answer, or for the same one after it was made, it is another attempt', async () => {
    const s = setup();
    await s.failure('f1', lost);
    await s.failure('f2', made);
    await s.failure('f2', made);
    expect(new Set(s.keys()).size).toBe(3);
  });
});

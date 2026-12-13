import { describe, expect, it } from 'vitest';
import { nextTick, shallowRef } from 'vue';

import { useRequiredReason } from './required-reason';

const REQUIRED = 'Write a reason.';

describe('useRequiredReason', () => {
  it('takes the reason typed, trimmed, and judges nothing wrong', () => {
    const asked = useRequiredReason(() => REQUIRED);
    asked.reason.value = '  Wrong table ';
    expect([asked.take(), asked.judgement.value]).toEqual(['Wrong table', null]);
  });

  it('without one it gives nothing and says so under the field named reason', () => {
    const asked = useRequiredReason(() => REQUIRED);
    asked.reason.value = '   ';
    expect(asked.take()).toBeNull();
    expect(asked.judgement.value).toEqual({ message: REQUIRED, fields: { reason: REQUIRED } });
  });

  it('a change of the reason takes it away until the next press, which says it again', async () => {
    const asked = useRequiredReason(() => REQUIRED);
    asked.take();
    asked.reason.value = 'W';
    await nextTick();
    expect(asked.judgement.value).toBeNull();
    asked.reason.value = '';
    await nextTick();
    expect(asked.judgement.value).toBeNull();
    asked.take();
    expect(asked.judgement.value?.fields).toEqual({ reason: REQUIRED });
  });

  it('each opening of its window starts with no reason, nothing judged and no refusal of its command', async () => {
    const open = shallowRef(true);
    const command = { error: shallowRef<unknown>({ message: 'Already voided.' }) };
    const asked = useRequiredReason(() => REQUIRED, { open, command });
    expect(command.error.value).toBeNull();
    asked.reason.value = 'x';
    await nextTick();
    asked.reason.value = '';
    await nextTick();
    asked.take();
    command.error.value = { message: 'Already voided.' };
    open.value = false;
    await nextTick();
    open.value = true;
    await nextTick();
    expect([asked.reason.value, asked.judgement.value, command.error.value]).toEqual(['', null, null]);
  });
});

import { describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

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

  it('starts afresh: no reason and nothing judged', async () => {
    const asked = useRequiredReason(() => REQUIRED);
    asked.reason.value = 'x';
    await nextTick();
    asked.reason.value = '';
    await nextTick();
    asked.take();
    asked.reset();
    await nextTick();
    expect([asked.reason.value, asked.judgement.value]).toEqual(['', null]);
  });
});

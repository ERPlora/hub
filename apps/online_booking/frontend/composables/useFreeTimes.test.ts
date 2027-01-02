import { ApiError, type ApiClient } from '@erplora/ui/sdk';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { effectScope, ref } from 'vue';

import type { PublicSlotsOut } from '../../../../frontend/generated/operation-types/online_booking';
import { useFreeTimes } from './useFreeTimes';

const at = (...hours: string[]): PublicSlotsOut => ({
  date: '2030-03-05',
  timezone: 'Europe/Madrid',
  duration_minutes: 30,
  slots: hours.map((hour) => ({ start: `2030-03-05T${hour}:00+01:00`, end: `2030-03-05T${hour}:00+01:00`, professionals: [] })),
});

function setup() {
  const answers: { resolve: (answer: PublicSlotsOut) => void; reject: (failure: unknown) => void }[] = [];
  const call = vi.fn(() => new Promise<PublicSlotsOut>((resolve, reject) => answers.push({ resolve, reject })));
  const day = ref('');
  const times = effectScope().run(() =>
    useFreeTimes({ call } as unknown as Pick<ApiClient, 'call'>, () => (day.value ? { service_ids: ['v1'], date: day.value } : null)),
  )!;
  const hours = () => times.slots.value?.map((slot) => slot.start.slice(11, 16));
  return { answers, call, day, times, hours };
}

describe('useFreeTimes', () => {
  it('keeps the times on screen while it reads them again', async () => {
    const s = setup();
    s.day.value = '2030-03-05';
    await flushPromises();
    expect(s.times.loading.value).toBe(true);
    s.answers[0].resolve(at('10:00', '11:00'));
    await flushPromises();
    void s.times.readAgain();
    expect([s.hours(), s.times.loading.value]).toEqual([['10:00', '11:00'], false]);
    s.answers[1].resolve(at('11:00'));
    await flushPromises();
    expect(s.hours()).toEqual(['11:00']);
  });

  it('a late answer about another day is not painted', async () => {
    const s = setup();
    s.day.value = '2030-03-05';
    await flushPromises();
    s.day.value = '2030-03-06';
    await flushPromises();
    s.answers[1].resolve(at('12:00'));
    s.answers[0].resolve(at('10:00'));
    await flushPromises();
    expect([s.hours(), s.times.loading.value]).toEqual([['12:00'], false]);
  });

  it('when they cannot be read again, it says why and nothing stays chosen', async () => {
    const s = setup();
    s.day.value = '2030-03-05';
    await flushPromises();
    s.answers[0].resolve(at('10:00'));
    await flushPromises();
    s.times.start.value = '2030-03-05T10:00';
    void s.times.readAgain();
    s.answers[1].reject(new ApiError(503, 'unavailable', 'Try again.'));
    await flushPromises();
    expect([s.times.error.value?.message, s.times.slots.value, s.times.start.value]).toEqual(['Try again.', null, '']);
    s.day.value = '2030-03-06';
    await flushPromises();
    expect(s.times.error.value).toBeNull();
  });

  it('with nothing to ask about, it asks nothing', async () => {
    const s = setup();
    await s.times.readAgain();
    expect(s.call).not.toHaveBeenCalled();
  });
});

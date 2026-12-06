// `useClock()`: the reader's language and the business's zone, the two things a time of the time clock is painted in.
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { mountAttendance } from '../__tests__/mount-attendance';
import { useClock } from './useClock';

const Probe = defineComponent({
  setup() {
    const clock = useClock();
    return () => h('p', { 'data-testid': 'clock' }, `${clock.value.locale} ${clock.value.timeZone ?? 'unknown'}`);
  },
});

describe('useClock', () => {
  it("is the app's language and the business's zone, unknown until the business answers", async () => {
    const m = await mountAttendance(Probe, { locale: 'es' });
    await m.live();
    expect(m.find('clock').text()).toBe('es unknown');
    await m.result('base.business.get', { timezone: 'Atlantic/Canary' });
    expect(m.find('clock').text()).toBe('es Atlantic/Canary');
  });
});

import { DateField, FormModal } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { flush, ionValue, mountReports } from '../__tests__/mount-reports';
import PeriodPicker from './PeriodPicker.vue';

async function setup() {
  return mountReports(PeriodPicker, {
    props: { open: true, period: 'this_month', periodFrom: null, periodTo: null, pending: false },
  });
}

describe('PeriodPicker', () => {
  it('offers every relative period and submits the chosen one', async () => {
    const m = await setup();
    expect(m.wrapper.findAll('ion-select-option')).toHaveLength(12);
    await ionValue(m.find('period-select').element, 'last_30_days');
    m.wrapper.getComponent(FormModal).vm.$emit('submit');
    expect(m.wrapper.emitted('submit')).toEqual([[{ period: 'last_30_days', period_from: null, period_to: null }]]);
  });

  it('does not accept an incomplete or reversed custom period', async () => {
    const m = await setup();
    await ionValue(m.find('period-select').element, 'custom');
    m.wrapper.getComponent(FormModal).vm.$emit('submit');
    expect(m.wrapper.emitted('submit')).toBeUndefined();
    expect(m.wrapper.getComponent(FormModal).props('submitDisabled')).toBe(true);
    const days = m.wrapper.findAllComponents(DateField);
    days[0].vm.$emit('update:modelValue', '2026-12-05');
    days[1].vm.$emit('update:modelValue', '2026-12-01');
    await flush();
    expect(m.wrapper.getComponent(FormModal).props('submitDisabled')).toBe(true);
    days[1].vm.$emit('update:modelValue', '2026-12-06');
    await flush();
    m.wrapper.getComponent(FormModal).vm.$emit('submit');
    expect(m.wrapper.emitted('submit')?.[0][0]).toEqual({ period: 'custom', period_from: '2026-12-05', period_to: '2026-12-06' });
  });
});

describe('PeriodPicker: closing with a period chosen and not applied (BASE-F05)', () => {
  it('as opened closes; a change asks «Discard changes?»; back as opened closes again', async () => {
    const m = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => m.inDoc('period-picker'),
      change: () => ionValue(m.find('period-select').element, 'last_30_days'),
      restore: () => ionValue(m.find('period-select').element, 'this_month'),
    });
  });
});

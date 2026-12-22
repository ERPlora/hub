// «Who serves» on the till (SALE-F16, SALE-F26): the picker opens for the check or for a line, and choosing someone closes
// it and hands who was chosen and what for. What it picks for stays while the picker closes, so its content does not
// change as it slides away; the picker stays in the page until Ionic has closed it.
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import { afterIonic } from '../../../../../base/frontend/__tests__/window-leaves';
import { line } from '../../components/pos/__tests__/fixtures';
import { useStaffPicker } from './useStaffPicker';

const LUCIA = { id: 's9', name: 'Lucia' };

describe('useStaffPicker', () => {
  it('opens for the check; choosing closes it and hands the choice, and a second one as it closes hands nothing', async () => {
    const choose = vi.fn();
    const picker = useStaffPicker(choose);
    expect([picker.open.value, picker.mounted.value, picker.picking.value]).toEqual([false, false, null]);
    picker.pick({ mode: 'check' });
    await flushPromises();
    expect([picker.open.value, picker.mounted.value, picker.picking.value]).toEqual([true, true, { mode: 'check' }]);
    picker.chosen(LUCIA);
    expect(choose).toHaveBeenCalledWith({ mode: 'check' }, LUCIA);
    expect([picker.open.value, picker.picking.value]).toEqual([false, { mode: 'check' }]);
    picker.chosen(LUCIA);
    expect(choose).toHaveBeenCalledTimes(1);
  });

  it('opens for a line and hands it with the choice; it leaves the page once Ionic has closed it', async () => {
    const choose = vi.fn();
    const picker = useStaffPicker(choose);
    const haircut = line({ id: 'l7', staff_id: 's1' });
    picker.pick({ mode: 'line', line: haircut });
    await flushPromises();
    picker.chosen({ id: null, name: null });
    expect(choose).toHaveBeenCalledWith({ mode: 'line', line: haircut }, { id: null, name: null });
    await afterIonic();
    expect(picker.mounted.value).toBe(true);
    picker.dismissed();
    await afterIonic();
    expect(picker.mounted.value).toBe(false);
  });

  it('a choice with nothing picked for hands nothing', () => {
    const choose = vi.fn();
    useStaffPicker(choose).chosen(LUCIA);
    expect(choose).not.toHaveBeenCalled();
  });
});

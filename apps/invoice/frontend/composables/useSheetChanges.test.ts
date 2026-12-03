import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, shallowRef } from 'vue';

import { mountComposable } from '../__tests__/mount-invoice';
import { blankLine, type DraftLine } from '../components/lines';
import { useChanges, useSheetLeave } from './useSheetChanges';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) =>
  (await import('../../../../base/frontend/__tests__/confirm')).componentsConfirmingWith(importOriginal, mocks.confirm),
);
beforeEach(() => mocks.confirm.mockReset());

function setup() {
  const contact = shallowRef('');
  const lines = shallowRef<DraftLine[]>([blankLine(1, '21')]);
  const rate = shallowRef('21');
  const changes = useChanges(() => contact.value, lines, rate);
  return { contact, lines, rate, ...changes };
}

describe('useChanges', () => {
  it('tells what differs from the last take, a field or a row', async () => {
    const s = setup();
    expect(s.dirty.value).toBe(false);
    s.contact.value = 'Ana';
    expect(s.dirty.value).toBe(true);
    s.take();
    expect(s.dirty.value).toBe(false);
    s.lines.value = [{ ...s.lines.value[0], description: 'Course' }];
    expect(s.dirty.value).toBe(true);
  });

  it('an untouched row that follows the territory’s new rate is no change', async () => {
    const s = setup();
    s.rate.value = '7';
    s.lines.value = [blankLine(1, '7')];
    await nextTick();
    expect(s.dirty.value).toBe(false);
  });
});

describe('useSheetLeave', () => {
  async function leave(dirty: boolean) {
    let mayLeave!: () => Promise<boolean>;
    await mountComposable(() => {
      mayLeave = useSheetLeave(() => dirty, 'invoice.sheet.unsaved.invoiceMessage').mayLeave;
    });
    return mayLeave;
  }

  it('leaves at once with nothing to lose', async () => {
    expect(await (await leave(false))()).toBe(true);
    expect(mocks.confirm).not.toHaveBeenCalled();
  });

  it('asks first, saying what would be lost', async () => {
    mocks.confirm.mockResolvedValue(true);
    expect(await (await leave(true))()).toBe(true);
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Discard the changes?',
        message: 'What you wrote in this invoice has not been issued.',
        confirmLabel: 'Discard changes',
        cancelLabel: 'Keep editing',
      }),
    );
  });
});

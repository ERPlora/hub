import { HubIcon } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { mountExpense } from '../__tests__/mount-expense';
import ExpenseUpload from './ExpenseUpload.vue';

describe('ExpenseUpload', () => {
  it('offers upload and camera controls with accessible icon-only names', () => {
    const mounted = mountExpense(ExpenseUpload);
    return mounted.then((s) => {
      const upload = s.wrapper.get('[data-testid="expense-upload"]');
      const camera = s.wrapper.get('[data-testid="expense-camera"]');
      expect([upload.text(), upload.attributes('aria-label'), upload.attributes('title')]).toEqual(['', 'Upload documents', 'Upload documents']);
      expect([camera.text(), camera.attributes('aria-label'), camera.attributes('title')]).toEqual(['', 'Take a photo', 'Take a photo']);
      expect(camera.getComponent(HubIcon).props('name')).toBe('lucide:camera');
      expect(s.wrapper.get('[data-testid="expense-file-input"]').attributes('multiple')).toBe('');
      expect(s.wrapper.get('[data-testid="expense-camera-input"]').attributes('capture')).toBe('environment');
    });
  });

  it('emits every picked file and clears the picker so another photo can follow', async () => {
    const s = await mountExpense(ExpenseUpload);
    const input = s.wrapper.get('[data-testid="expense-file-input"]');
    const first = new File(['first'], 'first.pdf', { type: 'application/pdf' });
    const second = new File(['second'], 'second.png', { type: 'image/png' });
    Object.defineProperty(input.element, 'files', { value: [first, second], configurable: true });
    await input.trigger('change');
    expect(s.wrapper.emitted('files')?.[0]).toEqual([[first, second]]);
    expect((input.element as HTMLInputElement).value).toBe('');
  });

  it('shows a floating drop target while files are over the list and emits the drop', async () => {
    const s = await mountExpense(ExpenseUpload);
    const transfer = { types: ['Files'], files: [new File(['pdf'], 'bill.pdf')] };
    await s.wrapper.get('[data-testid="expense-drop-target"]').trigger('dragenter', { dataTransfer: transfer });
    expect(s.wrapper.get('[data-testid="expense-drop-zone"]').classes()).toContain('ep-glass');
    await s.wrapper.get('[data-testid="expense-drop-target"]').trigger('drop', { dataTransfer: transfer });
    expect(s.wrapper.emitted('files')).toHaveLength(1);
    expect(s.wrapper.find('[data-testid="expense-drop-zone"]').exists()).toBe(false);
  });

  it('does not offer controls to a read-only person', async () => {
    const { ACCOUNTANT } = await import('../__tests__/mount-expense');
    const s = await mountExpense(ExpenseUpload, { session: ACCOUNTANT });
    expect(s.wrapper.find('[data-testid="expense-upload"]').exists()).toBe(false);
    expect(s.wrapper.find('[data-testid="expense-camera"]').exists()).toBe(false);
  });
});

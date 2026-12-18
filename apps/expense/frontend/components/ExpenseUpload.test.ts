import { FilePicker } from '@erplora/ui/components';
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

  it('takes the documents and the camera photo through two file pickers named by their buttons', async () => {
    const s = await mountExpense(ExpenseUpload);
    const pickers = s.wrapper.findAllComponents(FilePicker).map((picker) => [
      picker.props('title'), picker.props('accept'), picker.props('multiple'), picker.props('capture'), picker.props('testid'),
    ]);
    expect(pickers).toEqual([
      ['Upload documents', 'application/pdf,image/*', true, undefined, 'expense-file-input'],
      ['Take a photo', 'image/*', false, 'environment', 'expense-camera-input'],
    ]);
  });

  it('opens the picker of each button', async () => {
    const s = await mountExpense(ExpenseUpload);
    const clicks: string[] = [];
    for (const id of ['expense-file-input', 'expense-camera-input']) {
      s.wrapper.get(`[data-testid="${id}"]`).element.addEventListener('click', () => clicks.push(id));
    }
    await s.wrapper.get('[data-testid="expense-upload"]').trigger('click');
    await s.wrapper.get('[data-testid="expense-camera"]').trigger('click');
    expect(clicks).toEqual(['expense-file-input', 'expense-camera-input']);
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

  it('does not offer controls to a read-only person', async () => {
    const { ACCOUNTANT } = await import('../__tests__/mount-expense');
    const s = await mountExpense(ExpenseUpload, { session: ACCOUNTANT });
    expect(s.wrapper.find('[data-testid="expense-upload"]').exists()).toBe(false);
    expect(s.wrapper.find('[data-testid="expense-camera"]').exists()).toBe(false);
  });
});

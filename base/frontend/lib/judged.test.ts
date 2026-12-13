import { FormModal, type FormModalError } from '@erplora/ui/components';
import { IonInput } from '@ionic/vue';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, shallowRef } from 'vue';

import { flush, mountBase } from '../__tests__/mount-base';
import { judged } from './judged';

describe('judged', () => {
  it('says what the screen judged wrong as a refusal by fields, with the first reason as its message', () => {
    expect(judged({ clock_out_at: 'Must be after the clock-in.', reason: 'Write a reason.' })).toEqual({
      message: 'Must be after the clock-in.',
      fields: { clock_out_at: 'Must be after the clock-in.', reason: 'Write a reason.' },
    });
  });

  it('leaves out the fields with nothing wrong; with none, there is no refusal', () => {
    expect(judged({ name: '', reason: 'Write a reason.', when: undefined })?.fields).toEqual({ reason: 'Write a reason.' });
    expect([judged({}), judged({ name: '', when: undefined })]).toEqual([null, null]);
  });
});

// Every window that judges by itself before sending hands FormModal what `judged()` gives, as Control horario's «Correct
// working day» does with a clock-out before the clock-in: the reason goes once its field changes, and each press judges
// again, so the same mistake made again after a correction is said again under its field.
describe('judged, handed to FormModal by a window that judges by itself', () => {
  const AFTER = 'The clock-out must be after the clock-in.';

  async function correctionWindow() {
    const clockOut = shallowRef('08:55');
    const local = shallowRef<FormModalError | null>(null);
    const sent: string[] = [];
    const Window = defineComponent({
      setup() {
        function save(): void {
          local.value = judged({ clock_out_at: clockOut.value < '09:02' ? AFTER : undefined });
          if (!local.value) sent.push(clockOut.value);
        }
        return () =>
          h(
            FormModal,
            { open: true, title: 'Correct working day', testid: 'correct', error: local.value, onSubmit: save },
            {
              default: ({ fieldErrors }: { fieldErrors: Record<string, string> }) => [
                h(IonInput, {
                  'data-testid': 'correct-clock_out',
                  name: 'clock_out_at',
                  label: 'Clock-out',
                  value: clockOut.value,
                  errorText: fieldErrors.clock_out_at,
                  class: fieldErrors.clock_out_at ? 'ion-invalid ion-touched' : undefined,
                  onIonInput: (event: CustomEvent<{ value?: string | null }>) => (clockOut.value = event.detail.value ?? ''),
                }),
              ],
            },
          );
      },
    });
    await mountBase(Window);
    const settle = async () => {
      await nextTick();
      await flush();
      await flush();
    };
    await settle();
    const field = () => document.querySelector('[data-testid="correct-clock_out"]') as HTMLElement & { errorText?: string };
    return {
      said: () => field().errorText || '',
      sent: () => sent,
      async type(value: string) {
        field().dispatchEvent(new Event('input', { bubbles: true }));
        field().dispatchEvent(new CustomEvent('ionInput', { detail: { value }, bubbles: true }));
        await settle();
      },
      async save() {
        (document.querySelector('[data-testid="correct-submit"]') as HTMLElement).click();
        await settle();
      },
    };
  }

  it('says the same mistake again under its field when the next press finds it again after a correction (hub#3322)', async () => {
    const w = await correctionWindow();
    await w.save();
    expect(w.said()).toBe(AFTER);
    await w.type('09:04');
    expect(w.said()).toBe('');
    await w.type('08:45');
    await w.save();
    expect([w.said(), w.sent()]).toEqual([AFTER, []]);
  });
});

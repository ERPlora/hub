// Whether a tool of the screen did something on it, which the chat counts as done under the answer that tells it.
import { IonButton, IonInput } from '@ionic/vue';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';

import { mountScreen, repliedBy } from './__tests__/screen';
import type { ScreenReading } from './reading';
import { screenTools } from './tools';

afterEach(() => {
  document.body.innerHTML = '';
});

/** The tools on a screen with the button «New booking» (1), the box «Time» (2), one that says what is wrong with what
 *  it holds (3) and one only to read (4), all read. */
async function booking() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:any(.*)*', component: defineComponent({ render: () => null }) }] });
  await router.push('/appointment/calendar');
  const [time, phone] = [ref('14:00'), ref('')];
  await mountScreen(() => [
    h(IonButton, { 'aria-label': 'New booking' }),
    h(IonInput, { label: 'Time', modelValue: time.value, 'onUpdate:modelValue': (v: string) => (time.value = v) }),
    h(IonInput, { label: 'Phone', class: phone.value ? 'ion-invalid ion-touched' : '', errorText: 'Too short', modelValue: phone.value, 'onUpdate:modelValue': (v: string) => (phone.value = v) }),
    h(IonInput, { label: 'Code', modelValue: 'B-1', readonly: true }),
  ]);
  router.afterEach((to, from) => {
    if (to.path === from.path) return;
    const page = document.querySelector('[data-testid="shown"]')!;
    page.after(Object.assign(document.createElement('div'), { className: 'ion-page' }));
    page.classList.add('ion-page-hidden');
  });
  const [read, fill] = screenTools(router);
  const { fields = [], buttons } = (await repliedBy(read, {})).answer as ScreenReading;
  const n = (label: string) => [...fields, ...buttons].find((one) => one.label === label)!.n;
  return { read: (args = {}) => repliedBy(read, args), fill: (label: string, value: unknown) => repliedBy(fill, { fields: [{ field: n(label), value }] }), n };
}

const statusOf = ({ answer }: { answer?: unknown }) => (answer as { fields: { status: string }[] }).fields[0].status;

describe('screen_fill', () => {
  it('changed the screen when a field was left with the value, also when the screen then says it is not good', async () => {
    const { fill } = await booking();
    const set = await fill('Time', '15:00');
    expect([statusOf(set), set.changedPage]).toEqual(['set', true]);
    const wrong = await fill('Phone', '12');
    expect([statusOf(wrong), wrong.changedPage]).toEqual(['invalid', true]);
  });

  it('changed nothing when every field was left as it was', async () => {
    const { fill } = await booking();
    const left = await fill('Code', 'B-2');
    expect([statusOf(left), left.changedPage]).toEqual(['read_only', false]);
  });
});

describe('screen_read', () => {
  it('changed the screen when it pressed something or went to another one, and not when it only read', async () => {
    const { read, n } = await booking();
    expect((await read({ press: n('New booking') })).changedPage).toBe(true);
    expect((await read()).changedPage).toBe(false);
    expect((await read({ route: '/appointment/calendar' })).changedPage).toBe(false);
    expect((await read({ route: '/customer/customers' })).changedPage).toBe(true);
  });
});

// What the assistant may press, by class of button: what only opens, moves or closes. Saving, sending, charging,
// deleting, and any button it does not recognise, are the person's. Pressing waits for what it opens.
import { FormModal } from '@erplora/ui/components';
import { IonButton, IonItem, IonList, IonSegment, IonSegmentButton } from '@ionic/vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, ref } from 'vue';

import { mountScreen } from './__tests__/screen';
import { topLayer } from './layer';
import { mayPress, press } from './press';

vi.mock('@ionic/vue', async (importOriginal) => (await import('./__tests__/overlay-elements')).ionicWithOverlayElements(importOriginal));

afterEach(() => vi.useRealTimers());

/** Whether the assistant may press each button of the page, by its test id. */
async function verdicts(...buttons: ReturnType<typeof h>[]) {
  const { page } = await mountScreen(() => buttons);
  return Object.fromEntries([...page.querySelectorAll<HTMLElement>('[data-testid]')].map((el) => [el.dataset.testid, mayPress(el)]));
}

const button = (testid: string, label: string, extra: Record<string, unknown> = {}) => h(IonButton, { 'data-testid': testid, ...extra }, () => label);
const iconOnly = (testid: string, label: string) => h(IonButton, { 'data-testid': testid, 'aria-label': label, title: label });

describe('mayPress', () => {
  it('presses a tab of the app, a row that opens its record, a link inside the app and what unfolds or opens a menu', async () => {
    expect(
      await verdicts(
        h(IonSegment, { class: 'view-tabs', modelValue: 'day' }, () => [h(IonSegmentButton, { value: 'week', 'data-testid': 'tab' }, () => 'Week')]),
        h('table', [h('tbody', [h('tr', { class: 'data-table__row--clickable', 'data-testid': 'row' }, [h('td', 'Marta Ruiz')])])]),
        h('a', { href: '/customer/customers/7', 'data-testid': 'link' }, 'Marta Ruiz'),
        h('details', [h('summary', { 'data-testid': 'more' }, 'More details'), h('p', 'Birthday')]),
        button('menu', 'Actions', { 'aria-expanded': 'false' }),
      ),
    ).toEqual({ tab: true, row: true, link: true, more: true, menu: true });
  });

  it('presses what says it opens a window, a list or a menu, whatever it is called; not what says it opens none', async () => {
    expect(
      await verdicts(
        button('dialog', 'Assign customer', { 'aria-haspopup': 'dialog' }),
        button('listbox', 'Asignar mesa', { 'aria-haspopup': 'listbox' }),
        button('none', 'Assign customer', { 'aria-haspopup': 'false' }),
        button('saves', 'Assign', { 'aria-haspopup': 'dialog', type: 'submit' }),
      ),
    ).toEqual({ dialog: true, listbox: true, none: false, saves: false });
  });

  it('presses what its name says adds, opens, edits or shows, in English and Spanish, also an icon-only one', async () => {
    expect(
      await verdicts(
        iconOnly('add', 'New booking'),
        button('add-es', 'Añadir cliente'),
        button('edit', 'Edit'),
        button('edit-es', 'Editar'),
        button('view', 'Ver planes'),
        button('filters', 'Filtros'),
        button('close', 'Close'),
        button('cancel-es', 'Cancelar'),
      ),
    ).toEqual({ add: true, 'add-es': true, edit: true, 'edit-es': true, view: true, filters: true, close: true, 'cancel-es': true });
  });

  it('leaves to the person what saves, sends, charges or deletes, any button it does not recognise and an option that acts at once', async () => {
    expect(
      await verdicts(
        button('save', 'Save'),
        button('send-es', 'Enviar'),
        button('charge', 'Cobrar'),
        button('delete', 'Delete'),
        button('cancel-booking', 'Cancelar reserva'),
        button('open-till', 'Abrir caja'),
        button('see-danger', 'Ver', { color: 'danger' }),
        button('submit', 'Add', { type: 'submit' }),
        h('a', { href: 'https://example.com', 'data-testid': 'outside' }, 'Help'),
        h('a', { href: '/files/report.pdf', download: '', 'data-testid': 'download' }, 'View report'),
        iconOnly('nameless', ''),
        h(IonSegment, { 'aria-label': 'Status', modelValue: 'open' }, () => [h(IonSegmentButton, { value: 'closed', 'data-testid': 'status' }, () => 'Closed')]),
      ),
    ).toEqual({
      save: false,
      'send-es': false,
      charge: false,
      delete: false,
      'cancel-booking': false,
      'open-till': false,
      'see-danger': false,
      submit: false,
      outside: false,
      download: false,
      nameless: false,
      status: false,
    });
  });

  it('chooses in a window opened from a form with its own Save, as a field of the form, which waits for that Save; not in one opened from elsewhere', async () => {
    const { page } = await mountScreen(() => [
      h(FormModal, { open: true, title: 'New appointment', submitLabel: 'Add', testid: 'appointment' }, () => button('in-form', 'Assign customer')),
      button('outside', 'Assign customer'),
      h(IonList, () => [h(IonItem, { button: true, 'data-testid': 'marta' }, () => 'Marta Ruiz'), h(IonItem, { 'data-testid': 'note' }, () => 'Notes')]),
    ]);
    const el = (testid: string) => page.querySelector<HTMLElement>(`[data-testid="${testid}"]`)!;
    expect([mayPress(el('marta'), el('in-form')), mayPress(el('note'), el('in-form'))]).toEqual([true, false]);
    expect([mayPress(el('marta'), el('outside')), mayPress(el('marta'))]).toEqual([false, false]);
  });

  it('never presses the Save of a window, whatever it is called, and does press its close', async () => {
    const { page } = await mountScreen(() => h(FormModal, { open: true, title: 'New booking', submitLabel: 'Add', testid: 'booking' }, () => h('p', 'Form')));
    const submit = page.querySelector<HTMLElement>('[data-testid="booking-submit"]')!;
    const close = page.querySelector<HTMLElement>('[data-testid="booking-close"]')!;
    expect([mayPress(submit), mayPress(close)]).toEqual([false, true]);
  });
});

describe('press', () => {
  it('presses and waits for the window it opens', async () => {
    const open = ref(false);
    const { page } = await mountScreen(() => [
      iconOnly('add', 'New booking'),
      h(FormModal, { open: open.value, title: 'New booking', testid: 'booking' }, () => h('p', 'The form')),
    ]);
    page.querySelector('[data-testid="add"]')!.addEventListener('click', () => setTimeout(() => (open.value = true), 300));
    await press(page.querySelector('[data-testid="add"]')!);
    expect(topLayer()?.textContent).toContain('The form');
  });

  it.each([
    ['unfolds', 'aria-expanded'],
    ['is selected', 'aria-selected'],
  ])('ends as soon as what it pressed %s in the screen in view, with no wait for a new screen', async (_, state) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    const on = ref(false);
    const { page } = await mountScreen(() =>
      h('button', { type: 'button', 'data-testid': 'notes', [state]: String(on.value), onClick: () => (on.value = !on.value) }, 'Notes'),
    );
    let done = false;
    void press(page.querySelector<HTMLElement>('[data-testid="notes"]')!).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(300);
    expect(done).toBe(true);
    expect(on.value).toBe(true);
  });

  it('ends as soon as the disclosure it pressed opens', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    const { page } = await mountScreen(() => h('details', [h('summary', 'More details'), h('p', 'Birthday')]));
    let done = false;
    void press(page.querySelector('summary')!).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(300);
    expect(done).toBe(true);
    expect(page.querySelector('details')!.open).toBe(true);
  });

  it('gives up waiting after a while when what it pressed shows nothing', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    const { page } = await mountScreen(() => iconOnly('more', 'More'));
    let done = false;
    void press(page.querySelector<HTMLElement>('[data-testid="more"]')!).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(2000);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1500);
    expect(done).toBe(true);
  });
});

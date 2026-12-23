// «Park check» (SALE-F17 step 2): the title is the one the check has, or the time (in the reader's language) when it has
// none, and can be changed («e.g. Ana — terrace»); Enter or «Park this check» confirms, «Cancel» does not. A refusal is
// read in the sheet.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, ref } from 'vue';

import { click, mountSale, settle } from '../../__tests__/mount-sale';
import ParkSheet from './ParkSheet.vue';
import { itAsksBeforeClosingWithSomethingIn, itTakesItsRefusalAwayOnAChange, typeIn, type SheetCase } from './__tests__/unsaved-sheet';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 9, 14, 13, 7));
});
afterEach(() => vi.useRealTimers());

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const open = ref(true);
  const m = await mountSale(
    { setup: () => () => h(ParkSheet, { open: open.value, 'onUpdate:open': (v: boolean) => (open.value = v), label: '', pending: false, error: null, ...props }) },
    { locale },
  );
  await settle();
  const field = () => m.find('pos-park-name').element as HTMLInputElement;
  return { ...m, open, field, sheet: () => m.wrapper.findComponent(ParkSheet) };
}

describe('ParkSheet', () => {
  it('a check with a title keeps it: parked untouched, it is still «Table 6»', async () => {
    const m = await setup({ label: 'Table 6' });
    expect(m.field().value).toBe('Table 6');
    await click(m.find('pos-park-confirm').element);
    expect(m.sheet().emitted('park')).toEqual([['Table 6']]);
  });

  it('is «Park check», with its hint and, for a check without a title, the time', async () => {
    const m = await setup({}, 'es');
    expect(m.find('pos-park-title').text()).toBe('Aparcar cuenta');
    expect(m.find('pos-park-hint').text()).toBe('El título es opcional y solo sirve para reconocer la cuenta cuando quieras retomarla.');
    expect(m.field().value).toBe('13:07');
    expect(m.field().placeholder).toBe('p. ej. Ana — terraza');
    expect(m.field().getAttribute('aria-label')).toBe('Título opcional');
    expect(m.find('pos-park-confirm').text()).toBe('Aparcar esta cuenta');
  });

  it('parks under the title typed, trimmed; with Enter too', async () => {
    const m = await setup();
    m.field().value = '  Ana — terrace ';
    m.field().dispatchEvent(new Event('input'));
    await click(m.find('pos-park-confirm').element);
    m.field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(m.sheet().emitted('park')).toEqual([['Ana — terrace'], ['Ana — terrace']]);
  });

  it('«Cancel» closes it without parking', async () => {
    const m = await setup();
    await click(m.find('pos-park-cancel').element);
    expect(m.open.value).toBe(false);
    expect(m.sheet().emitted('park')).toBeUndefined();
  });

  it('a refusal is read in the sheet; the button waits while parking', async () => {
    const m = await setup({ error: 'The check could not be parked. It is still on screen.', pending: true });
    expect(m.find('pos-park-error').text()).toBe('The check could not be parked. It is still on screen.');
    expect((m.find('pos-park-confirm').element as HTMLElement & { disabled?: boolean }).disabled).toBe(true);
  });
});

describe('ParkSheet: a title typed and not parked asks before the sheet closes (hub#3933, BASE-F05)', () => {
  let opened = '';
  const held: SheetCase = {
    sheet: ParkSheet,
    testid: 'pos-park',
    change: (m) => {
      opened = (m.inDoc('pos-park-name') as HTMLInputElement).value;
      return typeIn(m, 'pos-park-name', 'Ana — terrace');
    },
    restore: (m) => typeIn(m, 'pos-park-name', opened),
  };
  itAsksBeforeClosingWithSomethingIn(held);
  itTakesItsRefusalAwayOnAChange(held, 'pos-park-error');
});

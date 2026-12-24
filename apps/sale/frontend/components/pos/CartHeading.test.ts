// The heading of the check (WORKBOOK «Vender»): the editable title («New check») and the chips of the
// table (SALE-F19), «Online order» (ONLINE_ORDER-F08), the customer, «Served by …» and «Customer required»
// (SALE-F05, F16).
import { describe, expect, it } from 'vitest';

import { click, mountSale } from '../../__tests__/mount-sale';
import CartHeading from './CartHeading.vue';
import source from './CartHeading.vue?raw';

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  return mountSale(CartHeading, {
    props: { label: '', customerName: null, staffId: null, staffName: null, needsCustomer: false, ...props },
    locale,
  });
}

const title = (m: Awaited<ReturnType<typeof setup>>) => m.find('pos-check-title').element as HTMLTextAreaElement;

describe('CartHeading: the title', () => {
  it('is a field with «New check» as placeholder and the check’s title as value', async () => {
    const m = await setup({ label: 'Ana — terrace' }, 'es');
    expect(title(m).value).toBe('Ana — terrace');
    expect(title(m).placeholder).toBe('Cuenta nueva');
    expect(title(m).getAttribute('aria-label')).toBe('Título de la cuenta');
    expect(m.find('pos-check-title-edit').attributes('aria-label')).toBe('Editar título de la cuenta');
  });

  it('a changed title goes up trimmed, once, when the field is left', async () => {
    const m = await setup({ label: 'Old' });
    title(m).value = '  Table 4 ';
    title(m).dispatchEvent(new Event('change'));
    expect(m.wrapper.emitted('rename')).toEqual([['Table 4']]);
    await m.wrapper.setProps({ label: 'Table 4' });
    title(m).dispatchEvent(new Event('change'));
    expect(m.wrapper.emitted('rename')).toHaveLength(1);
  });

  it('takes the lines a long title asks for, and stays one line of text: Enter leaves it, and a pasted break is a space', async () => {
    const m = await setup({ label: 'Old' });
    document.body.append(m.wrapper.element);
    expect([title(m).tagName, title(m).getAttribute('rows')]).toEqual(['TEXTAREA', '1']);
    title(m).focus();
    const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    title(m).dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
    expect(document.activeElement).not.toBe(title(m));
    title(m).value = 'Lucía Fernández\nterrace';
    title(m).dispatchEvent(new Event('change'));
    expect(m.wrapper.emitted('rename')).toEqual([['Lucía Fernández terrace']]);
    m.wrapper.unmount();
  });

  it('follows the title the server keeps', async () => {
    const m = await setup({ label: 'One' });
    await m.wrapper.setProps({ label: 'Two' });
    expect(title(m).value).toBe('Two');
  });
});

describe('CartHeading: the chips', () => {
  it('with nobody chosen it is served by «me» and has no table nor customer', async () => {
    const m = await setup({}, 'es');
    const staff = m.find('pos-staff-chip');
    expect(staff.text()).toBe('Atiende yo');
    expect(staff.attributes('title')).toBe('Quién atiende esta cuenta');
    expect(m.find('pos-check-context-empty').text()).toBe('Cuenta sin mesa ni cliente');
  });

  it('names the chosen professional, or «the assigned professional» while the name is unknown', async () => {
    expect((await setup({ staffId: 's1', staffName: 'Marta' })).find('pos-staff-chip').text()).toBe('Served by Marta');
    expect((await setup({ staffId: 's1' })).find('pos-staff-chip').text()).toBe('Served by the assigned professional');
  });

  it('the staff chip opens the picker', async () => {
    const m = await setup();
    await click(m.find('pos-staff-chip').element);
    expect(m.wrapper.emitted('staff')).toHaveLength(1);
  });

  it('shows the customer', async () => {
    const m = await setup({ customerName: 'Lucía' });
    expect(m.find('pos-customer-chip').text()).toBe('Lucía');
    expect(m.find('pos-check-context-empty').exists()).toBe(false);
  });

  it('shows the check’s table first, and then it is no longer a check without table', async () => {
    const m = await setup({ tableNumber: '4', customerName: 'Lucía' }, 'es');
    const chip = m.find('pos-table-chip');
    expect(chip.text()).toBe('Mesa 4');
    const chips = m.wrapper.findAll('.pos-chip').map((c) => c.attributes('data-testid'));
    expect(chips.slice(0, 2)).toEqual(['pos-table-chip', 'pos-customer-chip']);
    const alone = await setup({ tableNumber: '4' });
    expect(alone.find('pos-table-chip').text()).toBe('Table 4');
    expect(alone.find('pos-check-context-empty').exists()).toBe(false);
  });

  it('without a table there is no table chip', async () => {
    const m = await setup();
    expect(m.find('pos-table-chip').exists()).toBe(false);
  });

  it('a check an online order opened says so after its table; one from the till does not', async () => {
    const m = await setup({ tableNumber: '7', online: true, customerName: 'Lucía' }, 'es');
    expect(m.find('pos-online-chip').text()).toBe('Pedido online');
    const chips = m.wrapper.findAll('.pos-chip').map((c) => c.attributes('data-testid'));
    expect(chips.slice(0, 3)).toEqual(['pos-table-chip', 'pos-online-chip', 'pos-customer-chip']);
    expect((await setup({ online: true })).find('pos-online-chip').text()).toBe('Online order');
    expect((await setup({ tableNumber: '4' })).find('pos-online-chip').exists()).toBe(false);
  });

  it('a business that requires a customer shows «Customer required», which asks for one', async () => {
    const m = await setup({ needsCustomer: true }, 'es');
    const chip = m.find('pos-needs-customer');
    expect(chip.text()).toBe('Falta el cliente');
    expect(chip.attributes('title')).toBe('Este negocio exige un cliente en cada venta. Elige uno para seguir con el cobro.');
    await click(chip.element);
    expect(m.wrapper.emitted('askCustomer')).toHaveLength(1);
    expect(m.find('pos-check-context-empty').exists()).toBe(false);
  });

  // Ionic sets a chip's icon 8px apart from the text on the side the text is: an icon that is the chip's only element,
  // with its text loose beside it, is also its last child and gets pulled 4px over the first letter.
  it.each([
    ['pos-table-chip', { tableNumber: '4' }, 'Mesa 4'],
    ['pos-customer-chip', { customerName: 'Lucía' }, 'Lucía'],
    ['pos-staff-chip', {}, 'Atiende yo'],
    ['pos-needs-customer', { needsCustomer: true }, 'Falta el cliente'],
    ['pos-online-chip', { online: true }, 'Pedido online'],
  ])('%s leads with its icon and keeps its text in an element after it', async (testid, props, text) => {
    const chip = (await setup(props, 'es')).find(testid).element;
    expect(chip.firstElementChild?.tagName).toBe('ION-ICON');
    expect(chip.lastElementChild).not.toBe(chip.firstElementChild);
    expect(chip.lastElementChild?.textContent?.trim()).toBe(text);
    const loose = [...chip.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
    expect(loose).toEqual([]);
  });

  it('gives the title editor a 44px touch target on coarse-pointer devices', () => {
    expect(source).toMatch(
      /@media \(pointer: coarse\)\s*\{\s*\.pos-heading__edit\s*\{[^}]*min-width: 44px;[^}]*min-height: 44px;/s,
    );
  });
});

// «Send the receipt by email» in the footer of a sale's document window (SALE-F45): a button that is only its icon,
// there only while Sales' settings have «Send the receipt by email» on; it opens the window that sends it.
import { describe, expect, it } from 'vitest';

import { iconOnly, iconOnlyNamed } from '../../../../../base/frontend/__tests__/icon-only';
import { flush, type MountOptions, mountSale } from '../../__tests__/mount-sale';
import { settings } from '../pos/__tests__/fixtures';
import ReceiptEmail from './ReceiptEmail.vue';
import ReceiptEmailDialog from './ReceiptEmailDialog.vue';

async function setup(on: boolean, options: MountOptions = {}) {
  const m = await mountSale(ReceiptEmail, { props: { saleId: 's1', duplicate: false }, ...options });
  await m.live();
  await m.result('sale.pos_settings.get', settings({ enable_receipt_email: on }));
  return { ...m, button: () => m.find('sale-document-email') };
}

describe('ReceiptEmail', () => {
  it('with the setting off there is no button and nothing of the emails is read', async () => {
    const s = await setup(false);
    expect(s.button().exists()).toBe(false);
    expect(s.wrapper.findComponent(ReceiptEmailDialog).exists()).toBe(false);
    expect(s.params('sale.email.list')).toEqual([]);
  });

  it('with the setting on, a button that is only its icon', async () => {
    const s = await setup(true);
    expect(iconOnly(s.button())).toEqual(iconOnlyNamed('Send the receipt by email'));
    const spanish = await setup(true, { locale: 'es' });
    expect(iconOnly(spanish.button())).toEqual(iconOnlyNamed('Enviar el tique por correo'));
  });

  it('opens the window of this sale, as the original or the copy the paper is, and reads its emails only then', async () => {
    const s = await setup(true);
    const window = () => s.wrapper.findComponent(ReceiptEmailDialog);
    expect(window().exists()).toBe(false);
    expect(s.params('sale.email.list')).toEqual([]);
    await s.button().trigger('click');
    await flush();
    expect(window().props()).toMatchObject({ open: true, saleId: 's1', duplicate: false });
    await s.clock.advance(150);
    expect(s.params('sale.email.list')).toEqual([{ sale_id: 's1' }]);
  });

  it('waits for the settings before offering anything', async () => {
    const m = await mountSale(ReceiptEmail, { props: { saleId: 's1', duplicate: true } });
    await m.live();
    expect(m.params('sale.pos_settings.get')).toEqual([{}]);
    expect(m.find('sale-document-email').exists()).toBe(false);
  });
});

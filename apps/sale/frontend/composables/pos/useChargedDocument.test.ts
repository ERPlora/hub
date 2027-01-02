// The document of the sale just charged: known from the charge, opened once the checkout sheet is done with it.
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { mountSale } from '../../__tests__/mount-sale';
import type { SaleOut } from '../../../../../frontend/generated/operation-types/sale';
import { useChargedDocument } from './useChargedDocument';

const SALE = { id: 'sale-1', number: '20261222-0001', appointment_id: 'a1' } as SaleOut;
const QUEUED = { ...SALE, printed: { queued: true, job_id: 'j1', printer: 'Till' } } as SaleOut;

async function setup() {
  const Probe = defineComponent({
    setup(_props, { expose }) {
      expose({ charged: useChargedDocument() });
      return () => h('div');
    },
  });
  const m = await mountSale(Probe);
  return (m.wrapper.vm as unknown as { charged: ReturnType<typeof useChargedDocument> }).charged;
}

describe('useChargedDocument', () => {
  it('takes the sale when it is charged and opens its original only when told', async () => {
    const charged = await setup();
    charged.take(SALE, true);
    expect([charged.documentOpen.value, charged.shownSale.value]).toEqual([false, { saleId: 'sale-1', duplicate: false, appointmentId: 'a1' }]);
    charged.show(SALE);
    expect(charged.documentOpen.value).toBe(true);
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('a part charge does not offer the appointment’s next one', async () => {
    const charged = await setup();
    charged.take(SALE, false);
    expect(charged.shownSale.value.appointmentId).toBeNull();
  });

  it('a receipt already queued is said when the document opens, which is then a copy', async () => {
    const charged = await setup();
    charged.take(QUEUED, true);
    expect(toastSuccess).not.toHaveBeenCalled();
    charged.show(QUEUED);
    expect(charged.shownSale.value.duplicate).toBe(true);
    expect(toastSuccess).toHaveBeenCalledWith('Sent to Till.');
  });
});

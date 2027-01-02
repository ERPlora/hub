// The customer card left with changes not saved: Ionic keeps the page mounted under the screen opened over it («My
// apps», a link) and shows that same page when the card is opened again. What «Discard changes» let go on the way out
// is gone by then: the card's edit and the edit of «Health and allergies» (CUSTOMER-F04, F32).
import { AppPage, unsavedOn } from '@erplora/ui/shell';
import { IonTextarea } from '@ionic/vue';
import { afterEach, describe, expect, it } from 'vitest';

import { itReleasesOnLeave, pageEnters, pageLeft } from '../../../../base/frontend/__tests__/page-view';
import { DETAIL } from '../__tests__/fixtures';
import { openCard } from '../__tests__/open-card';
import { flush, refusal } from '../__tests__/mount-customer';
import CustomerForm from '../components/CustomerForm.vue';
import HealthPanel from '../components/HealthPanel.vue';
import type { HealthOut } from '../../../../frontend/generated/operation-types/customer';

afterEach(() => {
  document.body.innerHTML = '';
});

const HEALTH = 'customer.health.detail';
const KEPT: HealthOut = {
  customer_id: 'c1',
  consent: 'granted',
  consent_at: '2026-10-01T10:00:00Z',
  consent_by: 'Clara',
  consent_by_platform: false,
  notice_text: 'I give my permission.',
  allergies: 'PPD (hair dye)',
  sensitivity_test_on: null,
  sensitivity_test_result: '',
  updated_at: null,
  updated_by: '',
  updated_by_platform: false,
};

type Card = Awaited<ReturnType<typeof openCard>>;

/** The card `c1` with its data and its health block on screen. */
async function open(): Promise<Card> {
  const s = await openCard();
  await s.show(DETAIL);
  await s.result(s.call, HEALTH, KEPT);
  return s;
}

async function editCity(s: Card, city: string): Promise<void> {
  await s.click('customer-detail-edit');
  const form = s.wrapper.findComponent(CustomerForm);
  form.vm.$emit('update:modelValue', { ...form.props('modelValue'), city });
  await flush();
}

/** The allergies as «Health and allergies» shows them: in its form while editing, else in its text. */
const allergies = (s: Card) => {
  const field = s.wrapper.findComponent(HealthPanel).findComponent(IonTextarea);
  return field.exists() ? field.props('modelValue') : s.testid('customer-health').text();
};

const holds = (s: Card) => unsavedOn(s.wrapper.findComponent(AppPage).element);

describe('CustomerDetailPage: left with its changes discarded', () => {
  itReleasesOnLeave(async () => {
    const s = await open();
    return { ...s, change: () => editCity(s, 'Sevilla'), shown: () => s.testid('customer-edit-form').exists() };
  }, 'a card whose edit was discarded on the way out opens again to read');

  itReleasesOnLeave(async () => {
    const s = await open();
    const change = async () => {
      await s.click('customer-health-edit');
      await s.wrapper.findComponent(HealthPanel).findComponent(IonTextarea).setValue('Latex');
    };
    // The panel starts again as saved: it reads its block again.
    return { ...s, change, shown: () => allergies(s), returned: () => s.result(s.call, HEALTH, KEPT) };
  }, 'health and allergies whose edit was discarded on the way out open again as saved');

  it('an edit not saved stays when another card opens over it: going to another card asks nothing', async () => {
    const s = await open();
    await editCity(s, 'Sevilla');
    await s.router.push('/customer/customers/c2');
    pageLeft(s.wrapper);
    await s.router.push('/customer/customers/c1');
    pageEnters(s.wrapper);
    await flush();
    expect([s.wrapper.findComponent(CustomerForm).props('modelValue')?.city, holds(s)]).toEqual(['Sevilla', true]);
  });

  // The card on top leaves, to another app or to the list of customers; Ionic tells the card under it nothing.
  it.each(['/tax/settings', '/customer/customers'])(
    'an edit left under another card is gone once that card is left for %s: leaving asked and it was discarded',
    async (away) => {
      const s = await open();
      await editCity(s, 'Sevilla');
      await s.router.push('/customer/customers/c2');
      pageLeft(s.wrapper);
      await flush();
      await s.router.push(away);
      await flush();
      await s.router.push('/customer/customers/c1');
      pageEnters(s.wrapper);
      await flush();
      expect([s.testid('customer-edit-form').exists(), holds(s)]).toEqual([false, false]);
    },
  );

  /** Leaves the card while its save is on its way, refuses it once out of sight and opens the card again. */
  async function refusedOutOfSight(s: Card, submit: string): Promise<void> {
    let answer!: (response: Response) => void;
    s.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
    await s.wrapper.get(`[data-testid="${submit}"]`).trigger('submit');
    await flush();
    await s.router.push('/tax/settings');
    pageLeft(s.wrapper);
    answer(refusal(422, 'invalid_payload', 'Check the highlighted details.'));
    await flush();
    await s.router.push('/customer/customers/c1');
    pageEnters(s.wrapper);
    await flush();
  }

  it('an edit on its way as the page is left is not let go: refused, the card opens again with it, still unsaved', async () => {
    const s = await open();
    await editCity(s, 'Sevilla');
    await refusedOutOfSight(s, 'customer-edit-form');
    expect([s.wrapper.findComponent(CustomerForm).props('modelValue')?.city, holds(s)]).toEqual(['Sevilla', true]);
  });

  it('health and allergies on their way as the page is left are not let go: refused, they open again with what was typed', async () => {
    const s = await open();
    await s.click('customer-health-edit');
    await s.wrapper.findComponent(HealthPanel).findComponent(IonTextarea).setValue('Latex');
    await refusedOutOfSight(s, 'customer-health-form');
    expect([allergies(s), holds(s)]).toEqual(['Latex', true]);
  });
});

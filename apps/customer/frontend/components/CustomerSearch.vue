<script lang="ts">
import { countryName, countryOptions, type CountryOption } from '../lib/countries';
import type { CustomerDetailOut } from '../../../../frontend/generated/operation-types/customer';

/** What the sale receives when a customer is assigned: a COPY of the card's tax details (F17). */
export interface CustomerSnapshot {
  customer_id: string;
  /** The fiscal recipient's name: the company when the card has one, else the person (an F1 to a
   *  company carries the company's name with its CIF). */
  customer_name: string;
  /** The person, as the screens show the customer (the till's button); `snapshotOf` always fills it,
   *  optional so a snapshot kept before it existed still reads (its `customer_name` is shown). */
  display_name?: string;
  customer_tax_id: string;
  /** «street, postal code city, country», as the tax document wants it. */
  customer_address: string;
  /** ISO 3166 alpha-2 code; '' when the card has none. */
  customer_country: string;
}

/** The card fields a snapshot copies. */
export type SnapshotCard = Pick<CustomerDetailOut, 'id' | 'name' | 'tax_id' | 'address' | 'postal_code' | 'city' | 'country'> &
  Partial<Pick<CustomerDetailOut, 'company_name'>>;

/**
 * The tax details as the sale's document wants them: a copy, frozen at the moment of the sale. Public
 * for the sale app, which gets a resumed check's customer back from the card linked to it.
 */
export function snapshotOf(card: SnapshotCard, locale: string): CustomerSnapshot {
  const place = [card.postal_code, card.city].filter((p) => p && p.trim()).join(' ');
  const address = [card.address, place, countryName(card.country, locale)].filter((p) => p && p.trim()).join(', ');
  return {
    customer_id: card.id,
    customer_name: card.company_name?.trim() || card.name,
    display_name: card.name,
    customer_tax_id: card.tax_id,
    customer_address: address,
    customer_country: card.country,
  };
}

/** The customer as the screens name her: the person, not the company the tax documents go to. */
export function personName(snapshot: CustomerSnapshot): string {
  return snapshot.display_name || snapshot.customer_name;
}

/** The countries a sale's recipient picks from (the sale app's invoice details), and the name of one: Customers' own list. */
export { countryName, countryOptions, type CountryOption };
</script>

<script setup lang="ts">
// The till's customer search (WORKBOOK «Buscador de cliente del TPV»; CUSTOMER-F17, F18), the
// product's `erp-customers-pos-search` rebuilt for the Sales app to mount where its sale screen
// keeps the hole (API in WORKBOOK «Buscador de cliente del TPV · API»):
//   <CustomerSearch v-model="sale.customer" v-model:open="choosing" />
// A button «Assign customer» (or the chosen customer's name) opens, in an ion-modal, the search by
// name, phone or email over the first 20 cards (CustomerPicker: searching / no matches / down with
// Retry / no permission). A pick reads the whole card (`customer.customer.detail`) and hands the sale
// a COPY of its tax details; if the card cannot be read the customer is not assigned. «+ New customer
// «…»» (whoever manages cards) creates one with name and phone and assigns it; when live cards already
// have that phone they are shown and the cashier chooses — use one, or create a new one anyway (F12: a
// mother and her daughter share a phone), as Square and Lightspeed ask: never assigned in silence.
// «Remove customer» leaves the sale without one. Linking the
// customer to the open order (F19) is the sale's: `customer.order.link` / `customer.order.customer`.
import { InlineFeedback, missingOf, useFormRefusal, useMissingFields } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { HubIcon, useSession } from '@erplora/ui/shell';
import { IonButton, IonButtons, IonContent, IonHeader, IonInput, IonModal, IonTitle, IonToolbar } from '@ionic/vue';
import { computed, ref, useTemplateRef, watch } from 'vue';

import { useGroupChange } from '../../../../base/frontend/lib/group-change';
import { useSheetWaysOut, useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

import { useCustomerCreate } from '../lib/useCustomerCreate';
import { useCustomerI18n } from '../lib/useCustomerI18n';
import CustomerPicker from './CustomerPicker.vue';

const props = defineProps<{
  /** What the button says while nobody is chosen; by default, «Assign customer». */
  assignLabel?: string;
}>();
const value = defineModel<CustomerSnapshot | null>({ default: null });
const open = defineModel<boolean>('open', { default: false });
/** Ionic has closed the window: a screen that takes the search out with what was picked waits for it (useWindowMount). */
const emit = defineEmits<{ didDismiss: [] }>();

const client = useLiveClient();
const session = useSession();
const canCreate = computed(() => session.can('customer.manage'));
const { t, locale } = useCustomerI18n();
/** What the button says: the chosen customer (the person, F17), or what the screen does with one. */
const triggerLabel = computed(() => (value.value && personName(value.value)) || props.assignLabel || t('customer.pos.assign'));

const term = ref('');
const failure = ref('');
watch(term, () => (failure.value = ''));
const reading = ref(false);

// A term made only of a phone's characters is a phone (the product's rule).
const looksLikePhone = (text: string): boolean => /^[+\d][\d\s().-]{5,}$/.test(text.trim());

// The component stays mounted on the till between sales: each opening starts over the first cards by
// name, never with what the sale before typed (hub#5440).
watch(open, (isOpen) => {
  if (!isOpen) return;
  term.value = '';
  failure.value = '';
  quickOpen.value = false;
});

const changed = useGroupChange('trigger');

function hand(next: CustomerSnapshot | null): void {
  value.value = next;
  open.value = false;
  changed();
}

function assign(card: CustomerDetailOut): void {
  hand(snapshotOf(card, locale.value));
}

async function pick(customer: { id: string; name: string }): Promise<void> {
  failure.value = '';
  reading.value = true;
  try {
    assign(await client.api.call('customer.customer.detail', { id: customer.id }));
  } catch {
    failure.value = t('customer.pos.snapshotError', { name: customer.name });
  } finally {
    reading.value = false;
  }
}

function remove(): void {
  hand(null);
}

// ── «+ New customer «…»» (F18) ───────────────────────────────────────────────────────────────────
const quickOpen = ref(false);
const quickName = ref('');
const quickPhone = ref('');
/** The «×», Escape and a tap outside ask «Discard changes?» while the quick add holds what was typed (hub#1233). */
const { canDismiss, close } = useSheetWaysOut(
  useUnsavedFormOnOpen(
    'customer-search-modal',
    () => ({ name: quickName.value, phone: quickPhone.value }),
    () => open.value && quickOpen.value,
  ),
  open,
);
const create = useCustomerCreate();
/** A field's reason goes as soon as that field is corrected; a refusal of no field, as soon as anything is typed. */
const toCreate = useMissingFields(() => missingOf({ name: quickName.value }), create.error, () => t('base.missing.fillIn'));
const { fieldErrors: refused, refusedFields, showsError, sayItAllAgain } = useFormRefusal(useTemplateRef('quickForm'), toCreate.refusal);
const quickErrors = computed(() => toCreate.stillMissing(refused.value));
const quickFailure = computed(() => (create.error.value && showsError.value && !Object.keys(refusedFields.value).length ? create.error.value.message : ''));
const creating = ref(false);
/** Live cards that already have the phone typed: shown, and nothing happens until a choice. */
const matches = ref<{ id: string; name: string; phone: string | null }[]>([]);
/** The cards found were the ones of the phone asked about: a corrected phone is asked about again. */
watch(quickPhone, () => (matches.value = []));

function openQuickAdd(): void {
  const typed = term.value.trim();
  quickName.value = looksLikePhone(typed) ? '' : typed;
  quickPhone.value = looksLikePhone(typed) ? typed : '';
  create.start();
  toCreate.forget();
  matches.value = [];
  quickOpen.value = true;
}

/** Creates the card and assigns it. */
async function createCard(): Promise<void> {
  creating.value = true;
  try {
    assign(await create.create({ name: quickName.value.trim(), phone: quickPhone.value.trim(), source: 'walk_in' }));
    matches.value = [];
  } catch {
    // `create.error` holds it: the form paints it.
  } finally {
    creating.value = false;
  }
}

async function quickCreate(): Promise<void> {
  const phone = quickPhone.value.trim();
  if (creating.value) return;
  if (toCreate.stops()) return sayItAllAgain();
  // Who has a phone is only asked by whoever sees the customers' contact details; for anyone else the card is
  // created, as when the check fails: it does not block the sale (and is merged later if it was her).
  if (phone && session.can('base.view_customer_contact')) {
    creating.value = true;
    const known = await client.api.call('customer.customer.by_phone', { phone }).catch(() => ({ rows: [] }));
    creating.value = false;
    if (known.rows.length) {
      matches.value = known.rows;
      return;
    }
  }
  await createCard();
}

async function useMatch(match: { id: string; name: string }): Promise<void> {
  await pick(match);
  if (value.value?.customer_id === match.id) matches.value = [];
}
</script>

<template>
  <ion-button
    ref="trigger"
    class="customer-search__trigger"
    fill="outline"
    data-testid="customer-search-trigger"
    :aria-label="triggerLabel"
    aria-haspopup="dialog"
    @click="open = true"
  >
    <HubIcon
      slot="start"
      :name="value ? 'ion:person-outline' : 'ion:person-add-outline'"
    />
    <!-- A label of its own: a narrow bar (the till's on a phone, hub#630) may show only the icon; the button keeps its name. -->
    <span class="customer-search__label">{{ triggerLabel }}</span>
  </ion-button>

  <ion-modal
    :is-open="open"
    :can-dismiss="canDismiss"
    data-testid="customer-search-modal"
    :aria-label="$t('customer.pos.choose')"
    @did-dismiss="open = false; emit('didDismiss')"
  >
    <ion-header>
      <ion-toolbar>
        <ion-title>{{ $t('customer.pos.choose') }}</ion-title>
        <ion-buttons slot="end">
          <ion-button
            data-testid="customer-search-modal-close"
            :aria-label="$t('customer.common.close')"
            :title="$t('customer.common.close')"
            @click="close"
          >
            <HubIcon
              slot="icon-only"
              name="ion:close-outline"
            />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <InlineFeedback
        v-if="failure"
        tone="danger"
        data-testid="customer-search-error"
      >
        {{ failure }}
      </InlineFeedback>
      <CustomerPicker
        v-model:term="term"
        :selected-id="value?.customer_id"
        @pick="pick"
      />
      <ion-button
        v-if="canCreate && term.trim() && !quickOpen"
        class="customer-search__quick-add"
        expand="block"
        fill="clear"
        data-testid="customer-search-quick-add"
        @click="openQuickAdd"
      >
        <HubIcon
          slot="start"
          name="ion:person-add-outline"
        />
        {{ $t('customer.pos.quickAdd', { term: term.trim() }) }}
      </ion-button>
      <form
        v-if="canCreate && quickOpen"
        ref="quickForm"
        class="customer-search__quick"
        data-testid="customer-search-quick-form"
        novalidate
        @submit.prevent="quickCreate"
      >
        <InlineFeedback
          v-if="quickFailure"
          tone="danger"
          data-testid="customer-search-quick-error"
        >
          {{ quickFailure }}
        </InlineFeedback>
        <div class="customer-search__row">
          <ion-input
            v-model="quickName"
            data-testid="customer-search-quick-name"
            name="name"
            :label="$t('customer.pos.quickName')"
            label-placement="floating"
            fill="outline"
            mode="md"
            :maxlength="200"
            :error-text="quickErrors.name"
            :class="{ 'ion-invalid': !!quickErrors.name, 'ion-touched': !!quickErrors.name }"
          />
          <ion-input
            v-model="quickPhone"
            data-testid="customer-search-quick-phone"
            name="phone"
            type="tel"
            inputmode="tel"
            :label="$t('customer.pos.quickPhone')"
            label-placement="floating"
            fill="outline"
            mode="md"
            :maxlength="60"
            :error-text="quickErrors.phone"
            :class="{ 'ion-invalid': !!quickErrors.phone, 'ion-touched': !!quickErrors.phone }"
          />
        </div>
        <div
          v-if="matches.length"
          class="customer-search__matches"
          data-testid="customer-search-phone-taken"
          role="alert"
        >
          <p>
            {{
              matches.length === 1
                ? $t('customer.pos.phoneTaken', { name: matches[0].name })
                : $t('customer.pos.phoneTakenMany')
            }}
          </p>
          <div class="customer-search__row">
            <ion-button
              v-for="match in matches"
              :key="match.id"
              size="small"
              :data-testid="`customer-search-use-${match.id}`"
              :disabled="creating || reading"
              @click="useMatch(match)"
            >
              {{ $t('customer.pos.useMatch', { name: match.name }) }}
            </ion-button>
            <ion-button
              size="small"
              fill="outline"
              data-testid="customer-search-create-anyway"
              :disabled="creating || reading"
              @click="createCard"
            >
              {{ $t('customer.pos.createAnyway') }}
            </ion-button>
          </div>
        </div>
        <div
          v-else
          class="customer-search__row"
        >
          <ion-button
            type="submit"
            size="small"
            data-testid="customer-search-quick-submit"
            :disabled="creating || reading"
          >
            {{ $t('customer.pos.quickCreate') }}
          </ion-button>
          <ion-button
            size="small"
            fill="clear"
            data-testid="customer-search-quick-cancel"
            @click="quickOpen = false"
          >
            {{ $t('customer.common.cancel') }}
          </ion-button>
        </div>
      </form>
      <ion-button
        v-if="value"
        class="customer-search__remove"
        fill="clear"
        color="danger"
        size="small"
        data-testid="customer-search-remove"
        @click="remove"
      >
        {{ $t('customer.pos.remove') }}
      </ion-button>
    </ion-content>
  </ion-modal>
</template>

<style scoped>
.customer-search__trigger {
  margin: 0;
}

.customer-search__quick-add {
  min-height: 44px;
}

.customer-search__quick {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.5rem 0;
}

.customer-search__row {
  display: flex;
  gap: 0.5rem;
  align-items: flex-start;
  flex-wrap: wrap;
}

.customer-search__row ion-input {
  flex: 1 1 10rem;
}

.customer-search__matches p {
  margin: 0.25rem 0 0.5rem;
  font-weight: 600;
}

.customer-search__remove {
  margin-top: 0.75rem;
}
</style>

<script setup lang="ts">
// The window of a table in «Service» (WORKBOOK «Plano de sala»; TABLE-F10 to F17, F21, F28, F32).
// - Free or reserved: the reservation it holds, the customer (Customers' search) and the guests prompt —
//   or, with the room's prompt off, «Seat» with the table's capacity (the reservation's party on a
//   reserved one). Seating opens the table's check (`table.session.open`); a table that cannot
//   be seated says why, in the words of the server, and the window stays open to pick another. At a table its reservations paint Reserved,
//   whose party it is comes first: one of them, or none (TABLE-F28).
// - Blocked: why it cannot be seated.
// - Occupied: what its checks add up to, which the plan says under the table only while it has room for it; with
//   two checks (split), which one first; then its guests, since when, who serves and its
//   customer, Transfer and Merge (the page picks the destination on the plan), Split check (the lines of its
//   check in Sales, marked), Guests, Remove table (parks it) and Close table (asks first; Sales refuses a
//   check with something ordered and the reason shows here).
// Opened to open a check (`intent: 'check'`, a tap on a split table), it only lists the checks and hands the
// order of the one chosen to the page, which takes it to the till.
// The buttons a person may not use are not shown.
import { FLOOR_WALK_IN, FloorPartyChoice, FormModal, InlineFeedback } from '@erplora/ui/components';
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, ref, shallowRef, watch } from 'vue';

import { refusedWith } from '../../../../base/frontend/lib/file-refusal';

import CustomerSearch, { type CustomerSnapshot } from '../../../customer/frontend/components/CustomerSearch.vue';
import { usePartyLines, whoseParty } from '../composables/usePartyLines';
import { useLocale, useT } from '../composables/useT';
import { tableBill } from '../lib/floor-view';
import { clock, minutesSince, useBusinessMoney } from '../lib/format';
import type { PickMode } from '../lib/floor';
import type { ReservationShownOut, TableCheckOut, TableOut } from '../operations/floor';
import type { SettingsOut } from '../operations/settings';
import GuestsPrompt from './GuestsPrompt.vue';
import SplitLines from './SplitLines.vue';

const props = withDefaults(
  defineProps<{
    table: TableOut | null;
    settings: SettingsOut;
    now: Date;
    intent?: 'check' | 'actions';
  }>(),
  { intent: 'actions' },
);

const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{
  pick: [pick: { mode: PickMode; table: TableOut; check: TableCheckOut }];
  check: [orderId: string];
}>();

type Step = 'party' | 'main' | 'guests' | 'split' | 'close';
/** Whose party sits at a table its reservations paint: one of them, or a walk-in. */
type Party = ReservationShownOut | typeof FLOOR_WALK_IN;

const t = useT();
const locale = useLocale();
const session = useSession();
const money = useBusinessMoney();

const step = ref<Step>('main');
const checkId = ref<string | null>(null);
const customer = ref<CustomerSnapshot | null>(null);
const choosingCustomer = ref(false);
const refusal = shallowRef<ApiError | null>(null);
/** Seated, but Customers could not put the customer picked on the check (TABLE-F32). */
const warning = ref('');
const marked = ref<string[]>([]);
/** Null until it is asked (and where it is not). */
const party = ref<Party | null>(null);

const seat = useCommand('table.session.open');
const setGuests = useCommand('table.session.set_guests');
const park = useCommand('table.session.park');
const close = useCommand('table.session.close');
const split = useCommand('table.session.split');
const link = useCommand('customer.order.link');
const pending = computed(() =>
  [seat, setGuests, park, close, split, link].some((command) => command.pending.value),
);

const canSeat = computed(() => session.can('table.add_session'));
const canChange = computed(() => session.can('table.change_session'));
const canMove = computed(() => session.can('table.transfer_session'));

// A table Occupied only by an order from its QR that waits has no check yet: it seats a party as a free one does.
const free = computed(() => {
  const status = props.table?.status;
  return status === 'available' || status === 'reserved' || (status === 'occupied' && !props.table?.checks.length);
});
const check = computed(() => props.table?.checks.find((row) => row.id === checkId.value) ?? null);
const title = computed(() => (props.table ? t('table.sheet.title', { number: props.table.number }) : ''));
const bill = computed(() => props.table && tableBill(props.table, locale.value, money.value));
const asksParty = computed(() => free.value && canSeat.value && !!props.table?.reservations.length);
const startGuests = computed(() => {
  const capacity = props.table?.capacity || 1;
  if (party.value === FLOOR_WALK_IN) return capacity;
  if (party.value) return party.value.party_size || capacity;
  return (props.table?.hold?.reserving && props.table.hold.party_size) || capacity;
});

const { partyLine, partiesAt } = usePartyLines(() => props.settings.timezone);

const holdLine = computed(() => {
  if (party.value === FLOOR_WALK_IN) return '';
  const hold = party.value ?? props.table?.hold;
  return hold ? partyLine(hold) : '';
});

// Two sources, compared one by one: a live repaint of the same table (a new row, same id) keeps the step the
// person is on; opening the window or another table starts over.
watch(
  [open, () => props.table?.id],
  ([isOpen]) => {
    if (!isOpen) return;
    party.value = null;
    step.value = asksParty.value ? 'party' : 'main';
    checkId.value = props.table && props.table.checks.length === 1 ? props.table.checks[0].id : null;
    customer.value = null;
    refusal.value = null;
    warning.value = '';
    marked.value = [];
  },
  { immediate: true },
);

// What was refused in one step says nothing of the next.
watch([step, checkId], () => (refusal.value = null));

const since = computed(() => {
  if (!check.value) return '';
  const minutes = minutesSince(check.value.opened_at, props.now) ?? 0;
  return t('table.sheet.since', { time: clock(check.value.opened_at, locale.value, props.settings.timezone), minutes });
});

/** The customer of the chosen check, as the search paints it. */
const checkCustomer = computed<CustomerSnapshot | null>(() =>
  check.value?.customer_id
    ? {
        customer_id: check.value.customer_id,
        customer_name: check.value.customer_name ?? '',
        customer_tax_id: '',
        customer_address: '',
        customer_country: '',
      }
    : null,
);

// Once the window shows the table as blocked it already says why nobody can sit there: the refusal would repeat it.
const said = computed(() =>
  props.table?.status === 'blocked' && refusal.value?.code === 'table.table_not_available'
    ? null
    : refusedWith(refusal.value, refusal.value?.message || t('table.sheet.error')),
);

async function attempt(work: () => Promise<unknown>, done = true): Promise<boolean> {
  refusal.value = null;
  try {
    await work();
  } catch (error) {
    refusal.value = error as ApiError;
    return false;
  }
  if (done) open.value = false;
  return true;
}

async function seatWith(guests: number | null): Promise<void> {
  const table = props.table;
  if (!table) return;
  const picked = customer.value;
  const asked = party.value;
  refusal.value = null;
  try {
    const seated = await seat.run({
      table_id: table.id,
      ...(guests === null ? {} : { guests_count: guests }),
      ...(picked ? { customer_id: picked.customer_id } : {}),
      ...(asked ? whoseParty(asked === FLOOR_WALK_IN ? asked : asked.reservation_id) : {}),
    });
    if (picked && !seated.customer_id) {
      // Seated all the same: the window stays to say the customer is not on the check.
      warning.value = t('table.sheet.customerError');
      return;
    }
  } catch (error) {
    refusal.value = error as ApiError;
    return;
  }
  open.value = false;
}

const parties = computed(() => partiesAt(props.table));

function pickParty(choice: string): void {
  const reservation = props.table?.reservations.find((row) => row.reservation_id === choice);
  party.value = reservation ?? FLOOR_WALK_IN;
  step.value = 'main';
}

function backFromGuests(): void {
  if (party.value === null) {
    open.value = false;
    return;
  }
  party.value = null;
  step.value = 'party';
}

async function onCheckCustomer(next: CustomerSnapshot | null): Promise<void> {
  const orderId = check.value?.order_id;
  if (!orderId) return;
  await attempt(() => link.run({ order_id: orderId, customer_id: next?.customer_id ?? null }), false);
}

function choose(row: TableCheckOut): void {
  if (props.intent === 'check' && row.order_id) {
    open.value = false;
    emit('check', row.order_id);
    return;
  }
  checkId.value = row.id;
}

function pick(mode: PickMode): void {
  if (!props.table || !check.value) return;
  emit('pick', { mode, table: props.table, check: check.value });
  open.value = false;
}

function saveGuests(guests: number): void {
  const id = check.value?.id;
  if (!id) return;
  void attempt(() => setGuests.run({ id, guests_count: guests }));
}

function parkCheck(): void {
  const id = check.value?.id;
  if (id) void attempt(() => park.run({ id }));
}

function closeCheck(): void {
  const current = check.value;
  if (current) void attempt(() => close.run({ id: current.id, order_id: current.order_id }));
}

// The lines of the check in Sales, read only while splitting.
const orderId = computed(() => check.value?.order_id ?? '');
const splitting = computed(() => step.value === 'split' && !!check.value?.order_id);

function toggle(lineId: string): void {
  marked.value = marked.value.includes(lineId) ? marked.value.filter((id) => id !== lineId) : [...marked.value, lineId];
}

function splitCheck(): void {
  const id = check.value?.id;
  if (id) void attempt(() => split.run({ id, line_ids: marked.value }));
}
</script>

<template>
  <FormModal
    v-model:open="open"
    testid="table-sheet"
    :title="title"
    :pending="pending"
    :error="said"
  >
    <template v-if="table">
      <InlineFeedback
        v-if="warning"
        tone="warning"
        answers
        data-testid="table-sheet-warning"
      >
        {{ warning }}
      </InlineFeedback>

      <!-- Free or reserved: seat a party, first saying whose it is at a table its reservations paint -->
      <FloorPartyChoice
        v-if="free && canSeat && step === 'party'"
        :question="$t('table.sheet.whoseParty')"
        :parties="parties"
        :walk-in="$t('table.sheet.walkIn')"
        testid="table-sheet-party"
        @pick="pickParty"
      />
      <template v-else-if="free && canSeat">
        <p
          v-if="holdLine"
          class="table-sheet__hold"
          data-testid="table-sheet-hold"
        >
          {{ $t('table.sheet.reservation') }}: {{ holdLine }}
        </p>
        <div class="table-sheet__customer">
          <span>{{ $t('table.sheet.customer') }}</span>
          <CustomerSearch
            v-model="customer"
            v-model:open="choosingCustomer"
          />
        </div>
        <GuestsPrompt
          v-if="settings.prompt_guests_on_seat"
          :number="table.number"
          :capacity="table.capacity"
          :initial="startGuests"
          :pending="pending"
          @confirm="seatWith"
          @back="backFromGuests"
        />
        <ion-button
          v-else
          expand="block"
          data-testid="table-sheet-seat"
          :disabled="pending"
          @click="seatWith(null)"
        >
          {{ $t('table.sheet.seatNow') }}
        </ion-button>
      </template>

      <!-- Blocked -->
      <InlineFeedback
        v-else-if="table.status === 'blocked'"
        tone="warning"
        data-testid="table-sheet-blocked"
      >
        {{ $t('table.sheet.blocked') }}
      </InlineFeedback>

      <!-- Occupied -->
      <template v-else-if="table.status === 'occupied'">
        <p
          v-if="bill"
          class="table-sheet__bill"
          data-testid="table-sheet-bill"
        >
          {{ $t('table.floor.bill', { amount: bill }) }}
        </p>
        <p
          v-if="holdLine"
          class="table-sheet__hold"
          data-testid="table-sheet-hold"
        >
          {{ $t('table.sheet.reservation') }}: {{ holdLine }}
        </p>
        <div
          v-if="!check"
          class="table-sheet__checks"
        >
          <p>{{ $t('table.sheet.chooseCheck') }}</p>
          <ion-button
            v-for="(row, index) in table.checks"
            :key="row.id"
            expand="block"
            fill="outline"
            :data-testid="`table-sheet-check-${row.id}`"
            @click="choose(row)"
          >
            {{ $t('table.sheet.check', { n: index + 1 }) }} · {{ $t('table.pax', { count: row.guests_count }) }}{{ row.customer_name ? ` · ${row.customer_name}` : '' }}
          </ion-button>
        </div>
        <template v-else-if="step === 'main'">
          <div
            class="table-sheet__summary"
            data-testid="table-sheet-summary"
          >
            <p>{{ $t('table.guestsCount', { count: check.guests_count }) }} · {{ since }}</p>
            <p v-if="check.waiter_name">
              {{ $t('table.servedBy', { name: check.waiter_name }) }}
            </p>
          </div>
          <div
            v-if="check.order_id && canChange"
            class="table-sheet__customer"
          >
            <span>{{ $t('table.sheet.customer') }}</span>
            <CustomerSearch
              v-model:open="choosingCustomer"
              :model-value="checkCustomer"
              @update:model-value="onCheckCustomer"
            />
          </div>
          <div
            class="table-sheet__actions"
            role="group"
            :aria-label="$t('table.sheet.actions.label')"
          >
            <ion-button
              v-if="canMove"
              fill="outline"
              data-testid="table-sheet-action-transfer"
              @click="pick('transfer')"
            >
              {{ $t('table.sheet.actions.transfer') }}
            </ion-button>
            <ion-button
              v-if="canMove"
              fill="outline"
              data-testid="table-sheet-action-merge"
              @click="pick('merge')"
            >
              {{ $t('table.sheet.actions.merge') }}
            </ion-button>
            <template v-if="canChange">
              <ion-button
                fill="outline"
                data-testid="table-sheet-action-split"
                @click="step = 'split'"
              >
                {{ $t('table.sheet.actions.split') }}
              </ion-button>
              <ion-button
                fill="outline"
                data-testid="table-sheet-action-guests"
                @click="step = 'guests'"
              >
                {{ $t('table.sheet.actions.guests') }}
              </ion-button>
              <ion-button
                fill="outline"
                data-testid="table-sheet-action-park"
                :disabled="pending"
                @click="parkCheck"
              >
                {{ $t('table.sheet.actions.park') }}
              </ion-button>
              <ion-button
                fill="outline"
                color="danger"
                data-testid="table-sheet-action-close"
                @click="step = 'close'"
              >
                {{ $t('table.sheet.actions.close') }}
              </ion-button>
            </template>
          </div>
        </template>
        <GuestsPrompt
          v-else-if="step === 'guests'"
          mode="edit"
          :number="table.number"
          :capacity="table.capacity"
          :initial="check.guests_count"
          :pending="pending"
          @confirm="saveGuests"
          @back="step = 'main'"
        />
        <div
          v-else-if="step === 'close'"
          class="table-sheet__close"
        >
          <p data-testid="table-sheet-close-impact">
            {{ $t('table.sessions.close.impact', { number: table.number, count: check.guests_count }) }}
          </p>
          <div class="table-sheet__row">
            <ion-button
              fill="clear"
              @click="step = 'main'"
            >
              {{ $t('table.back') }}
            </ion-button>
            <ion-button
              color="danger"
              data-testid="table-sheet-close-confirm"
              :disabled="pending"
              @click="closeCheck"
            >
              {{ $t('table.sessions.close.confirm') }}
            </ion-button>
          </div>
        </div>
        <SplitLines
          v-else-if="splitting"
          :order-id="orderId"
          :marked="marked"
          :pending="pending"
          @toggle="toggle"
          @confirm="splitCheck"
          @back="step = 'main'"
        />
      </template>
    </template>
    <template #footer="{ cancel }">
      <ion-button
        fill="clear"
        data-testid="table-sheet-done"
        @click="cancel"
      >
        {{ $t('table.close') }}
      </ion-button>
    </template>
  </FormModal>
</template>

<style scoped>
.table-sheet__bill {
  margin: 0 0 0.6rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.table-sheet__hold {
  margin: 0 0 0.6rem;
  font-weight: 600;
  color: var(--ep-warning-text);
}
.table-sheet__customer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.6rem;
}
.table-sheet__summary p {
  margin: 0 0 0.3rem;
}
.table-sheet__actions {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr));
  gap: 0.5rem;
  margin-top: 0.6rem;
}
.table-sheet__checks {
  display: grid;
  gap: 0.5rem;
}
.table-sheet__actions ion-button,
.table-sheet__checks ion-button {
  min-height: 44px;
  margin: 0;
}
.table-sheet__row {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
}
</style>

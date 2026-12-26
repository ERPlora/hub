<script setup lang="ts">
// «Choose table» (SALE-F19; Tables' TABLE-F10, F12, F13), the product's table sheet of the till: the
// tables in service of one zone at a time, picked in a strip of zone tabs once two zones have tables (the
// check's own zone first), or found in every zone by the search; each tile also names its zone, as numbers
// repeat across zones. The tiles draw each table as the floor plan does, in its colours —
// available green, occupied blue, reserved yellow, blocked grey — with the number, the zone, the seats,
// the status and the reservation's name and time. Only a free or reserved table can be tapped, or one where an order
// from its QR waits (ONLINE_ORDER-F05, with Online orders on): its QR mark blinks until it is tapped here, and the tap
// opens that order to accept or reject it, without leaving the till; once accepted, its check takes the till. Any other tap
// seats the check on screen there (`table.session.open` with its `order_id`, TABLE-F12); with no check
// yet, Tables opens one titled with the table (TABLE-F10) and the page puts it on the till; a check whose
// table was taken away is seated again (`table.session.restore`, TABLE-F24), asking the same. The guests are not asked:
// the server takes the reservation's or the table's seats. At a table its reservations paint Reserved, a window first asks
// whose party it is, one of them or none (TABLE-F28), and the seat says so: only that reservation's hold is spent and
// Reservations marks it Seated. «Remove from table» parks the check's seat (TABLE-F13): the table
// frees, the check stays open. A refusal stays in the sheet in the server's words.
// Sales does not require Tables: it talks to it only through operation names. The page mounts this only
// while someone is choosing, so nothing of Tables is followed otherwise.
import {
  FLOOR_WALK_IN,
  type FloorGlyphTable,
  type FloorParty,
  FloorPartyChoice,
  type FloorZoneTab,
  FloorZoneTabs,
  InlineFeedback,
  TableGlyph,
} from '@erplora/ui/components';
import { type OutputOf, useCommand, useLive } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { IonButton, IonSearchbar } from '@ionic/vue';
import { computed, shallowRef, useTemplateRef, watch } from 'vue';

import { useSearchbarName } from '../../composables/useSearchbarName';
import { useLocale, useT } from '../../composables/useT';
import { refusal } from '../../lib/refusal';
import { useWaitingOrders } from '../../composables/pos/useWaitingOrders';
import PosSheet from './PosSheet.vue';
import PosSheetRefusal from './PosSheetRefusal.vue';
import TableOrderSheet from './TableOrderSheet.vue';
import { shortTime, tableTitle } from './till';
import WaitingMark from './WaitingMark.vue';
import { useBusinessZone } from '../../../../../base/frontend/lib/zone';

type TableRow = OutputOf<'table.table.list'>['rows'][number];
type Reserving = Pick<NonNullable<TableRow['hold']>, 'label' | 'erased' | 'held_from' | 'party_size'>;
type TableCheck = OutputOf<'table.session.by_order'>['rows'][number];
type Seated = OutputOf<'table.session.open'>;

const props = defineProps<{
  /** The check on screen; `null` before its first line (Tables then opens one). */
  orderId: string | null;
  /** The check's open table check with a table, if it has one. */
  seat: TableCheck | null;
  /** The check's parked table check (its table taken away), if it has one. */
  parked: TableCheck | null;
}>();
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ seated: [check: Seated]; accepted: [checkId: string] }>();

const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
const session = useSession();

const query = shallowRef('');
const term = computed(() => query.value.trim());
useSearchbarName(useTemplateRef('bar'), () => t('sale.pos.table.search'));
// Every table in service comes in one list and the zone tabs only filter it, so a tap on a tab is instant.
const list = useLive('table.table.list', () => ({
  search: term.value,
  in_service: true,
  sort: 'number',
  limit: 100,
  offset: 0,
}));
const zoneList = session.can('table.view_zone')
  ? useLive('table.zone.list', { is_active: true, sort: 'sort_order', limit: 100, offset: 0 })
  : null;
const floor = useLive('table.floor.status', {});

const tabs = computed<FloorZoneTab[]>(() => {
  const zones = (zoneList?.data.value?.rows ?? []).filter((zone) => zone.table_count > 0);
  return zones.length > 1 ? zones.map(({ id, name, color }) => ({ id, name, color, testid: `pos-table-zone-${id}` })) : [];
});
const picked = shallowRef<string | null>(null);
const zoneId = computed(() => {
  const ids = tabs.value.map((tab) => tab.id);
  return [picked.value, props.seat?.zone_id].find((id) => !!id && ids.includes(id)) ?? ids[0] ?? null;
});
/** The zone tab marked; none while searching, as the search looks in every zone. */
const shownZone = computed(() => (term.value ? null : zoneId.value));
// The tables on screen are kept until the next answer comes: they are a search's only once one answered.
const answered = shallowRef('');
watch(list.data, () => (answered.value = term.value));
const rows = computed(() => {
  const all = list.data.value?.rows ?? [];
  const zone = term.value && answered.value ? null : zoneId.value;
  return zone ? all.filter((row) => row.zone_id === zone) : all;
});
const unset = computed(() => floor.data.value?.usable_tables === 0);
const loadError = computed(() => list.error.value ?? zoneList?.error.value ?? null);
// The tables wait for the zones, so the tables of every zone never show mixed before the first tab is known.
const loading = computed(
  () => !list.data.value || (!!zoneList && !zoneList.data.value) || (list.status.value === 'loading' && !rows.value.length),
);
const empty = computed(() => (term.value ? t('sale.pos.table.noResults') : t('sale.pos.table.none')));
const canRemove = computed(() => !!props.seat && session.can('table.change_session'));

const open_ = useCommand('table.session.open');
const restore = useCommand('table.session.restore');
const park = useCommand('table.session.park');
const pending = shallowRef(false);
const failure = shallowRef<string | null>(null);
// The refusal was about the table tapped: looking for another takes it away.
watch([query, picked], () => (failure.value = null));

function onInput(event: CustomEvent<{ value?: string | null }>): void {
  query.value = event.detail.value ?? '';
}

function pickZone(id: string): void {
  picked.value = id;
  query.value = '';
}

const waiting = useWaitingOrders();
const ordersAt = (row: TableRow) => waiting.ofTable(row.id);
/** The table whose waiting orders are open on the till, followed live. */
const decidingAt = shallowRef<string | null>(null);
const deciding = computed(() => (decidingAt.value ? waiting.ofTable(decidingAt.value) : []));
const decidingOpen = shallowRef(false);
const tappable = (row: TableRow) => row.status === 'available' || row.status === 'reserved' || ordersAt(row).length > 0;
const isCurrent = (row: TableRow) => props.seat?.table_id === row.id;

/** The table as the floor plan draws it; the till shows no timer, so its arc stays at rest. */
function glyphOf(row: TableRow): FloorGlyphTable {
  const { status, shape, capacity, guests } = row;
  return { status, shape, capacity, guests, ratio: row.width / row.height, tone: 'normal', progress: 0 };
}

/** Whose reservation it is: its name, or «Deleted customer» once her data was erased. */
function holderOf(hold: Reserving | null): string {
  if (!hold) return '';
  return hold.label || (hold.erased ? t('sale.pos.table.erasedCustomer') : '');
}

const holder = (row: TableRow) => holderOf(row.hold);
const timeOf = (hold: Reserving | null) => (hold?.held_from ? shortTime(hold.held_from, locale.value, zone.value) : '');
const holdTime = (row: TableRow) => timeOf(row.hold);

/** Why a table cannot be tapped, or the reservation in full («Marta (4) · 21:00»). */
function titleOf(row: TableRow): string | undefined {
  if (ordersAt(row).length) return t('sale.pos.table.waitingHint');
  if (isCurrent(row)) return t('sale.pos.table.currentHint');
  if (row.status === 'occupied') return t('sale.pos.table.occupiedHint');
  if (row.status === 'blocked') return t('sale.pos.table.blockedHint');
  const name = holder(row);
  if (!name) return undefined;
  const party = row.hold?.party_size ? ` (${row.hold.party_size})` : '';
  const time = holdTime(row);
  return `${name}${party}${time ? ` · ${time}` : ''}`;
}

/** Runs a write of the sheet: closes it when it went, keeps it open with the refusal when not. */
async function write(run: () => Promise<unknown>, fallbackKey: string): Promise<void> {
  if (pending.value) return;
  failure.value = null;
  pending.value = true;
  try {
    await run();
    open.value = false;
  } catch (error) {
    const fallback = t(fallbackKey);
    failure.value = refusal(error, fallback)?.message ?? fallback;
  } finally {
    pending.value = false;
  }
}

/** The table's waiting orders open on the till; with none, the check is seated there. */
function tap(row: TableRow): void {
  const orders = ordersAt(row);
  if (!orders.length) return seatAt(row);
  waiting.see(orders);
  decidingAt.value = row.id;
  decidingOpen.value = true;
}

/** The table's check, opened by its order, takes the till. */
function onAccepted(checkId: string): void {
  open.value = false;
  emit('accepted', checkId);
}

/** The table whose party is being asked, followed live; kept while its window closes. */
const askingAt = shallowRef<TableRow | null>(null);
const asking = computed(() => list.data.value?.rows.find((row) => row.id === askingAt.value?.id) ?? askingAt.value);
const askingOpen = shallowRef(false);
const askingTitle = computed(() => (asking.value ? tableTitle(t, asking.value) : ''));
const parties = computed<FloorParty[]>(() =>
  (asking.value?.reservations ?? []).map((hold) => ({
    id: hold.reservation_id,
    text: [holderOf(hold), timeOf(hold), hold.party_size ? t('sale.pos.table.pax', { count: hold.party_size }) : '']
      .filter(Boolean)
      .join(' · '),
  })),
);
/** The choice whose seat is on its way. */
const picking = shallowRef<string | undefined>(undefined);

function seatAt(row: TableRow): void {
  if (!tappable(row)) return;
  if (row.reservations.length) {
    askingAt.value = row;
    askingOpen.value = true;
    return;
  }
  void seatCheck(row, {});
}

/** Seats the check at `row`, saying whose party it is when it was asked. */
function seatCheck(row: TableRow, whose: { reservation_id: string } | { walk_in: true } | Record<string, never>): Promise<void> {
  return write(async () => {
    const seated = props.parked
      ? await restore.run({ id: props.parked.id, table_id: row.id, ...whose })
      : await open_.run({ table_id: row.id, ...(props.orderId ? { order_id: props.orderId } : {}), ...whose });
    emit('seated', seated);
  }, 'sale.pos.table.seatFailed');
}

async function pickParty(choice: string): Promise<void> {
  const row = asking.value;
  if (!row || picking.value) return;
  picking.value = choice;
  await seatCheck(row, choice === FLOOR_WALK_IN ? { walk_in: true } : { reservation_id: choice });
  picking.value = undefined;
  askingOpen.value = false;
}

function remove(): void {
  const seat = props.seat;
  if (!seat) return;
  void write(() => park.run({ id: seat.id }), 'sale.pos.table.removeFailed');
}
</script>

<template>
  <PosSheet
    v-model:open="open"
    :title="$t('sale.pos.table.choose')"
    testid="pos-table"
    wide
  >
    <p
      v-if="unset"
      class="pos-sheet-hint"
      data-testid="pos-table-unset"
    >
      {{ $t('sale.pos.table.unset') }}
    </p>
    <template v-else>
      <FloorZoneTabs
        v-if="tabs.length"
        data-testid="pos-table-zones"
        :zones="tabs"
        :active="shownZone"
        :label="$t('sale.pos.table.zones')"
        @change="pickZone"
      />
      <ion-searchbar
        ref="bar"
        :value="query"
        :placeholder="$t('sale.pos.table.search')"
        :debounce="250"
        :maxlength="100"
        @ion-input="onInput"
      />
      <InlineFeedback
        v-if="loadError"
        tone="danger"
        data-testid="pos-table-load-error"
      >
        {{ $t('sale.pos.table.loadFailed') }}
        <template #actions>
          <ion-button
            size="small"
            fill="outline"
            data-testid="pos-table-retry"
            @click="list.refresh()"
          >
            {{ $t('sale.live.retry') }}
          </ion-button>
        </template>
      </InlineFeedback>
      <p
        v-else-if="loading"
        class="pos-sheet-hint"
        data-testid="pos-table-loading"
      >
        {{ $t('sale.pos.table.loading') }}
      </p>
      <p
        v-else-if="!rows.length"
        class="pos-sheet-hint"
        data-testid="pos-table-empty"
      >
        {{ empty }}
      </p>
      <div
        v-else
        class="pos-table-grid"
      >
        <button
          v-for="row in rows"
          :key="row.id"
          type="button"
          class="pos-table-tile"
          :data-testid="`pos-table-tile-${row.id}`"
          :disabled="!tappable(row) || pending"
          :aria-pressed="isCurrent(row) ? 'true' : 'false'"
          :title="titleOf(row)"
          @click="tap(row)"
        >
          <WaitingMark
            class="pos-table-tile__glyph"
            :data-shape="row.shape"
            :blink="waiting.blinks(row.id)"
            :waiting="ordersAt(row).length > 0"
            :label="$t('sale.pos.table.waiting')"
          >
            <TableGlyph
              :table="glyphOf(row)"
              variant="mini"
            />
          </WaitingMark>
          <span class="pos-table-tile__number">{{ row.number }}</span>
          <span
            v-if="row.zone_name"
            class="pos-table-tile__zone"
          >{{ row.zone_name }}</span>
          <span class="pos-table-tile__pax">{{ $t('sale.pos.table.pax', { count: row.capacity }) }}</span>
          <span class="pos-table-tile__status">{{ $t(`sale.pos.table.status.${row.status}`) }}</span>
          <span
            v-if="holder(row)"
            class="pos-table-tile__hold"
          >
            <span class="pos-table-tile__holder">{{ holder(row) }}</span>
            <span
              v-if="holdTime(row)"
              class="pos-table-tile__time"
            >{{ holdTime(row) }}</span>
          </span>
        </button>
      </div>
    </template>
    <!-- Inside the sheet, never beside it: the picker keeps one root, which Vue removes with it wherever Ionic moved it. -->
    <TableOrderSheet
      v-model:open="decidingOpen"
      :orders="deciding"
      @accepted="onAccepted"
    />
    <PosSheet
      v-model:open="askingOpen"
      :title="askingTitle"
      testid="pos-table-party"
    >
      <FloorPartyChoice
        :question="$t('sale.pos.table.whoseParty')"
        :parties="parties"
        :walk-in="$t('sale.pos.table.walkIn')"
        testid="pos-table-party"
        :pending="picking"
        @pick="pickParty"
      />
    </PosSheet>
    <template
      v-if="canRemove || failure"
      #foot
    >
      <div class="pos-sheet-foot">
        <PosSheetRefusal
          :error="failure"
          testid="pos-table-error"
        />
        <ion-button
          v-if="canRemove"
          fill="clear"
          color="danger"
          class="pos-table-remove"
          data-testid="pos-table-remove"
          :disabled="pending"
          @click="remove"
        >
          {{ $t('sale.pos.table.remove') }}
        </ion-button>
      </div>
    </template>
  </PosSheet>
</template>

<style>
/* Not scoped: Ionic moves the sheet to ion-app. Every rule hangs from `ion-modal.pos-sheet`. */
ion-modal.pos-sheet .pos-table-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(5rem, 1fr));
  gap: 0.6rem;
  margin-top: 0.6rem;
}
ion-modal.pos-sheet .pos-table-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.1rem;
  min-width: 0;
  min-height: 44px;
  padding: 0.6rem 0.25rem;
  font: inherit;
  text-align: center;
  color: var(--ion-text-color, #1c1b18);
  background: var(--ion-background-color, #fff);
  border: 1px solid var(--ion-border-color);
  border-radius: 12px;
  cursor: pointer;
  container-type: inline-size;
  transition: transform 0.05s;
}
ion-modal.pos-sheet .pos-table-tile:active {
  transform: scale(0.96);
}
ion-modal.pos-sheet .pos-table-tile[disabled] {
  opacity: 0.35;
  cursor: not-allowed;
}
ion-modal.pos-sheet .pos-table-tile[aria-pressed='true'] {
  opacity: 1;
  outline: 3px solid var(--ion-color-primary, #0091ce);
  outline-offset: 1px;
}
/* The drawn table leaves room around it for its seats. */
ion-modal.pos-sheet .pos-table-tile__glyph {
  position: relative;
  width: 2.25rem;
  height: 2.25rem;
  margin: 0.3rem 0 0.45rem;
}
ion-modal.pos-sheet .pos-table-tile__glyph[data-shape='rectangle'] {
  width: 2.75rem;
  height: 1.75rem;
}
ion-modal.pos-sheet .pos-table-tile__number,
ion-modal.pos-sheet .pos-table-tile__zone,
ion-modal.pos-sheet .pos-table-tile__pax {
  max-width: 100%;
  overflow-wrap: break-word;
}
ion-modal.pos-sheet .pos-table-tile__number {
  font-size: 1.05rem;
  font-weight: 700;
}
ion-modal.pos-sheet .pos-table-tile__zone,
ion-modal.pos-sheet .pos-table-tile__pax {
  font-size: 0.75rem;
  color: var(--ion-color-medium, #8b897f);
}
/* The status on one line: the word scales with the tile, the ellipsis only for a longer language. */
ion-modal.pos-sheet .pos-table-tile__status {
  max-width: 100%;
  overflow: hidden;
  font-size: min(0.65rem, 15cqi);
  font-weight: 600;
  color: var(--ep-text-muted);
  text-transform: uppercase;
  white-space: nowrap;
  text-overflow: ellipsis;
}
/* The reservation: the name whole, over the lines it asks for, and the time beside it or under it. */
ion-modal.pos-sheet .pos-table-tile__hold {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0 0.2em;
  max-width: 100%;
  min-width: 0;
  font-size: 0.65rem;
  font-weight: 600;
  color: var(--ep-warning-text);
}
ion-modal.pos-sheet .pos-table-tile__holder {
  min-width: 0;
  overflow-wrap: break-word;
}
ion-modal.pos-sheet .pos-table-tile__time {
  flex: none;
  white-space: nowrap;
}
ion-modal.pos-sheet .pos-table-tile__time::before {
  content: '· ';
}
ion-modal.pos-sheet .pos-table-remove {
  align-self: flex-start;
  font-weight: 700;
  text-transform: none;
}
</style>

<script setup lang="ts">
// Appointments → Agenda (WORKBOOK «Pantallas · Agenda»): the bar (day or week, status filter, «N to
// confirm», «List · By professional · Repeating», «Day · Week») and the view, all live and on the
// business's clock (its zone comes with the settings). The page follows the range's appointments — every
// one of them, in windows of 100 —, the agenda's rows (`appointment.agenda.lanes`), the blocks and the
// bookings to confirm, which «N to confirm» lists instead of the view, of every day. «Add appointment» and a
// tapped slot open the booking panel; an appointment opens its panel (or its history once it can no longer move);
// a drag moves it, a stretch changes its length (a date of a series asks first for which ones); the row actions run (`useAgendaActions`). An employee sees her own
// agenda, and is told when her account has no record. The address may name the day (`?date=YYYY-MM-DD`: a tap on the
// device's notice of a booking, APPOINTMENT-F28), ask for the bookings to confirm (`?to_confirm=1`: the bell's
// «Confirm the appointments», APPOINTMENT-F03) or for the next appointment of the one just charged at the till
// (`?rebook=<id>`, APPOINTMENT-F17). «By professional · Day» zooms in and out, at the size this device keeps (F29).
// Whoever may block time (F16) has «Block time», chooses at a free slot between booking and blocking it, and opens a
// painted block to change or remove it.
import { ConfirmDialog, InlineFeedback, useLiveAllRows } from '@erplora/ui/components';
import { useLive, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, ref, shallowRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import AgendaToolbar, { type AgendaSpan, type AgendaView } from '../components/AgendaToolbar.vue';
import AppointmentFormModal, { type BookingPreset } from '../components/AppointmentFormModal.vue';
import AppointmentList from '../components/AppointmentList.vue';
import BlockedTimeModal from '../components/BlockedTimeModal.vue';
import CancelDialog from '../components/CancelDialog.vue';
import DayGrid from '../components/DayGrid.vue';
import GridZoom from '../components/GridZoom.vue';
import HistoryModal from '../components/HistoryModal.vue';
import PageNotices from '../components/PageNotices.vue';
import SeriesList from '../components/SeriesList.vue';
import SeriesScopeDialog from '../components/SeriesScopeDialog.vue';
import SlotMenu from '../components/SlotMenu.vue';
import ToConfirmList from '../components/ToConfirmList.vue';
import WeekBoard from '../components/WeekBoard.vue';
import { useAgendaActions } from '../composables/useAgendaActions';
import { useGridZoom } from '../composables/useGridZoom';
import { useLocale, useT } from '../composables/useT';
import { useWallNow } from '../../../../base/frontend/lib/zone';
import type { BlockPreset } from '../lib/blocks';
import { dayOf, formatDayMonth, formatTime, timeOf, wallInput, weekDays } from '../lib/clock';
import type { OutcomeText } from '../lib/outcome';
import { sayOutcome } from '../lib/say-outcome';
import { allows, STATUS_CHOICES } from '../lib/states';
import type { AppointmentOut, AppointmentRow } from '../operations/appointments';
import type { BlockedTimeOut } from '../operations/blocked_times';
import { useAddressChoice, useAddressDay } from '../../../../base/frontend/lib/address-choice';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { readFailed } from '../../../../base/frontend/lib/live-read';

/** The zone until the settings say the business's. */
const FALLBACK_ZONE = 'Europe/Madrid';
const VIEWS: readonly AgendaView[] = ['list', 'staff', 'series'];
const SPANS: readonly AgendaSpan[] = ['day', 'week'];

const t = useT();
const locale = useLocale();
const session = useSession();
const client = useLiveClient();

const { data: settings } = useLive('appointment.settings.get', {});
const zone = computed(() => settings.value?.timezone ?? FALLBACK_ZONE);

const { clock, today, now: businessNow } = useWallNow(() => zone.value);

/** The day on screen, in the address, which is also how a device's notice opens the agenda on an appointment's day;
 *  today on the business's clock to begin with. */
const day = useAddressDay('date', () => today.value);
function setDay(value: string): void {
  day.value = value;
}
const route = useRoute();
const view = useAddressChoice('view', VIEWS);
const span = useAddressChoice('span', SPANS);
const status = useAddressChoice('status', STATUS_CHOICES);
const onlyToConfirm = ref(false);
// The bell asks for them by the address, which then lets the request go so that its next tap asks again.
const router = useRouter();
watch(
  () => route.query.to_confirm,
  (value) => {
    if (value !== '1') return;
    onlyToConfirm.value = true;
    void router.replace({ path: route.path, query: {} });
  },
  { immediate: true },
);

const days = computed(() => (span.value === 'week' ? weekDays(day.value) : [day.value]));
const range = computed(() => ({ date_from: days.value[0], date_to: days.value[days.value.length - 1] }));
/** What the list reads, but its window: the range, its order and the status filtered by («Download» reads it too). */
const listParams = computed(() => ({ ...range.value, sort: 'start' as const, ...(status.value ? { status: status.value } : {}) }));

const list = useLiveAllRows('appointment.appointment.list', () => listParams.value);
/** The range's own appointments: the list still holds the previous range's while the new one's answer comes. */
const rows = computed(() => list.rows.value.filter((row) => days.value.includes(dayOf(row.start))));

const lanes = useLive('appointment.agenda.lanes', range);
const blocks = useLive(
  'appointment.blocked_time.list',
  computed(() => ({ ...range.value, limit: 100 })),
);
/** The day's appointments or blocks are on their way: the grid says so, and paints only what is of its day meanwhile. */
const rangeLoading = computed(() => list.pending.value || blocks.pending.value);
const { data: toConfirm } = useLive('appointment.appointment.count_to_confirm', {});
/** The business's hours of the range (Schedules): the day grid shades what is closed. */
const hours = useLive('schedule.hours.for_range', range);
const dayHours = computed(() => hours.data.value?.days.find((entry) => entry.date === day.value) ?? null);

const ownLane = computed(() => lanes.data.value?.rows.find((lane) => lane.staff_id === lanes.data.value?.own_staff_id) ?? null);
const ownLinked = computed(() => !!lanes.data.value?.own_staff_id);
const notLinked = computed(() => lanes.data.value !== undefined && !lanes.data.value.sees_everyone && !ownLinked.value);
const canAdd = computed(
  () => session.can('appointment.add_appointment') || (session.can('appointment.add_own_appointment') && ownLinked.value),
);
const canChange = computed(
  () => session.can('appointment.change_appointment') || (session.can('appointment.change_own_appointment') && ownLinked.value),
);
const canDelete = computed(() => session.can('appointment.delete_appointment'));
const canBlock = computed(() => session.can('appointment.manage_schedule'));
const ownStaff = computed(() =>
  !session.can('appointment.add_appointment') && ownLane.value ? { id: ownLane.value.staff_id, name: ownLane.value.name } : null,
);

// The booking panel
const formOpen = ref(false);
const editing = shallowRef<AppointmentOut | null>(null);
const preset = shallowRef<BookingPreset | null>(null);

function openNew(next: BookingPreset | null = null): void {
  editing.value = null;
  preset.value = next ?? { day: day.value };
  formOpen.value = true;
}

const actions = useAgendaActions({
  onEdit: async (row: AppointmentRow) => {
    try {
      editing.value = await client.api.call('appointment.appointment.get', { id: row.id });
    } catch (error) {
      actions.notice.value = (error as Error).message;
      return;
    }
    preset.value = null;
    formOpen.value = true;
  },
});

// The till asks by the address for the next appointment of the one just charged; the address then lets the request
// go, so that the next tap asks again. An employee may book only once her rows say which professional she is.
const rebookOf = ref<string | null>(null);
watch(
  () => route.query.rebook,
  (value) => {
    if (typeof value !== 'string' || !value) return;
    rebookOf.value = value;
    void router.replace({ path: route.path, query: { ...route.query, rebook: undefined } });
  },
  { immediate: true },
);
watch(
  [rebookOf, () => lanes.data.value],
  async ([id, rows]) => {
    if (!id || !rows) return;
    rebookOf.value = null;
    if (!canAdd.value) return;
    const next = await nextOf(id);
    if (next) openNew(next);
  },
  { immediate: true },
);

/** What the booking panel opens with for appointment `id`: its customer, services and professional, today; nothing,
 *  with a notice, when it can no longer be read. */
async function nextOf(id: string): Promise<BookingPreset | null> {
  try {
    const appointment = await client.api.call('appointment.appointment.get', { id });
    const name = appointment.customer_name;
    return {
      day: today.value,
      staffId: appointment.staff_id,
      staffName: appointment.staff_name,
      customer: appointment.customer_id
        ? { customer_id: appointment.customer_id, customer_name: name, display_name: name, customer_tax_id: '', customer_address: '', customer_country: '' }
        : undefined,
      services: appointment.services.map((line) => ({ id: line.service_id, label: line.name })),
    };
  } catch {
    actions.notice.value = t('appointment.rebooking.notFound');
    return null;
  }
}

function openRow(row: AppointmentRow): void {
  void actions.run(canChange.value && allows('edit', row) ? 'edit' : 'history', row);
}

// Blocked time
const blockOpen = ref(false);
const blockEditing = shallowRef<BlockedTimeOut | null>(null);
const blockPreset = shallowRef<BlockPreset | null>(null);

function openBlock(block: BlockedTimeOut | null, next: BlockPreset | null = null): void {
  blockEditing.value = block;
  blockPreset.value = next ?? { day: day.value };
  blockOpen.value = true;
}

type Slot = { staffId: string | null; staffName: string; time?: string; day?: string };
const slotPreset = (slot: Slot) => ({ day: slot.day ?? day.value, time: slot.time, staffId: slot.staffId, staffName: slot.staffName });
/** The free slot tapped by whoever may both book and block: the choice opens at the tap. */
const tapped = shallowRef<{ slot: Slot; tap: Event } | null>(null);
const slotLabel = computed(() => {
  const slot = tapped.value?.slot;
  if (!slot?.time) return '';
  const time = formatTime(slot.time, locale.value);
  return slot.staffName ? t('appointment.block.slotMenu.label', { time, staff: slot.staffName }) : time;
});

function onSlot(slot: Slot, tap?: Event): void {
  if (canAdd.value && canBlock.value && tap) tapped.value = { slot, tap };
  else if (canAdd.value) openNew(slotPreset(slot));
  else openBlock(null, slotPreset(slot));
}

function onSlotChoice(choice: 'book' | 'block'): void {
  const slot = tapped.value?.slot;
  tapped.value = null;
  if (!slot) return;
  if (choice === 'book') openNew(slotPreset(slot));
  else openBlock(null, slotPreset(slot));
}

function onMove(move: { row: AppointmentRow; staffId: string | null; time?: string; day?: string }): void {
  // The day grid moves within its day; the week board keeps the time and changes the day.
  const when = wallInput(move.day ?? day.value, move.time ?? move.row.start.slice(11, 16));
  void actions.move(move.row, { start: when, staffId: move.staffId });
}

function onResize(resize: { row: AppointmentRow; minutes: number }): void {
  // The length alone: the server keeps the start, so a row not yet repainted after a move cannot go back to its old time.
  void actions.move(resize.row, { durationMinutes: resize.minutes });
}

function onSeriesEdited(outcome: OutcomeText): void {
  actions.notice.value = null;
  sayOutcome(outcome);
}

/** Said out loud: the day booked, or the one it was moved to, may not be on screen. */
function onSaved(saved: AppointmentOut): void {
  const on = dayOf(saved.start);
  if (!editing.value) {
    actions.done(t('appointment.grid.booked', { number: saved.number, day: formatDayMonth(on, locale.value), time: formatTime(timeOf(saved.start), locale.value) }));
  } else if (!days.value.includes(on)) actions.done(t('appointment.grid.moved'));
}

const zoom = useGridZoom();
const tabs = useAppTabs('appointment');
const listError = computed(() => (readFailed(list.status.value, list.error.value, list.complete.value) ? t('appointment.list.loadError') : undefined));
</script>

<template>
  <AppPage
    :title="$t('appointment.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('appointment.tabs.label')"
  >
    <PageNotices
      testid="appointment-agenda"
      :status="list.status.value"
      :error="list.error.value"
    />
    <AgendaToolbar
      :day="day"
      :view="view"
      :span="span"
      :status="status"
      :only-to-confirm="onlyToConfirm"
      :to-confirm="toConfirm?.count ?? 0"
      :today="today"
      :zone="zone"
      @update:day="setDay"
      @update:view="view = $event"
      @update:span="span = $event"
      @update:status="status = $event"
      @update:only-to-confirm="onlyToConfirm = $event"
    />
    <InlineFeedback
      v-if="notLinked"
      tone="warning"
      data-testid="appointment-agenda-not-linked"
    >
      {{ $t('appointment.grid.notLinked') }}
    </InlineFeedback>
    <InlineFeedback
      v-if="(lanes.data.value?.unassigned ?? 0) > 0 && view !== 'series' && !onlyToConfirm"
      tone="warning"
      data-testid="appointment-agenda-unassigned"
    >
      {{ t('appointment.grid.unassignedWarning', { n: lanes.data.value?.unassigned ?? 0 }) }}
    </InlineFeedback>
    <InlineFeedback
      v-if="actions.notice.value"
      tone="danger"
      answers
      dismissible
      data-testid="appointment-agenda-notice"
      @dismiss="actions.notice.value = null"
    >
      {{ actions.notice.value }}
    </InlineFeedback>

    <ToConfirmList
      v-if="onlyToConfirm"
      :can-delete="canDelete"
      @action="actions.run($event.actionId, $event.row)"
      @back="onlyToConfirm = false"
    />
    <AppointmentList
      v-else-if="view === 'list'"
      :rows="rows"
      :list-query="{ operation: 'appointment.appointment.list', params: listParams }"
      :can-add="canAdd"
      :can-delete="canDelete"
      :loading="list.pending.value"
      :error="listError"
      :with-day="span === 'week'"
      :empty-message="span === 'week' ? $t('appointment.list.emptyWeek') : undefined"
      :filtered="!!status"
      route-query
      @action="actions.run($event.actionId, $event.row)"
      @add="openNew()"
      @retry="list.refresh()"
    />

    <template v-else-if="view === 'staff'">
      <div
        v-if="lanes.pending.value && !lanes.data.value"
        class="agenda__state"
        data-testid="appointment-agenda-lanes-loading"
      >
        <ion-spinner name="dots" />{{ $t('appointment.grid.staffLoading') }}
      </div>
      <InlineFeedback
        v-else-if="readFailed(lanes.status.value, lanes.error.value, lanes.data.value !== undefined)"
        tone="danger"
        data-testid="appointment-agenda-lanes-error"
      >
        {{ $t('appointment.grid.staffError') }}
        <template #actions>
          <ion-button
            size="small"
            fill="outline"
            @click="lanes.refresh()"
          >
            {{ $t('appointment.retry') }}
          </ion-button>
        </template>
      </InlineFeedback>
      <template v-else>
        <p
          v-if="!lanes.data.value?.rows.length && !notLinked"
          class="agenda__state"
          data-testid="appointment-agenda-no-staff"
        >
          {{ $t('appointment.grid.noStaff') }}
        </p>
        <div
          v-if="canAdd || canBlock || span === 'day'"
          class="agenda__grid-bar"
        >
          <GridZoom
            v-if="span === 'day'"
            :can-zoom-in="zoom.canZoomIn.value"
            :can-zoom-out="zoom.canZoomOut.value"
            @zoom-in="zoom.zoomIn()"
            @zoom-out="zoom.zoomOut()"
          />
          <ion-button
            v-if="canBlock"
            size="small"
            fill="outline"
            data-testid="appointment-agenda-block"
            @click="openBlock(null)"
          >
            {{ $t('appointment.block.add') }}
          </ion-button>
          <ion-button
            v-if="canAdd"
            size="small"
            data-testid="appointment-agenda-add"
            @click="openNew()"
          >
            {{ $t('appointment.toolbar.add') }}
          </ion-button>
        </div>
        <DayGrid
          v-if="span === 'day'"
          :day="day"
          :zone="zone"
          :hours="dayHours"
          :loading="rangeLoading"
          :lanes="lanes.data.value?.rows ?? []"
          :appointments="rows"
          :blocks="blocks.data.value?.rows ?? []"
          :start-hour="settings?.calendar_start_hour ?? 8"
          :end-hour="settings?.calendar_end_hour ?? 20"
          :slot-interval="settings?.slot_interval ?? 15"
          :now="clock"
          :can-book="canAdd"
          :can-move="canChange"
          :can-block="canBlock"
          :px-per-minute="zoom.pxPerMinute.value"
          @slot="onSlot"
          @block="openBlock($event)"
          @open="openRow"
          @move="onMove"
          @resize="onResize"
        />
        <WeekBoard
          v-else
          :days="days"
          :lanes="lanes.data.value?.rows ?? []"
          :appointments="rows"
          :now="clock"
          :can-book="canAdd"
          :can-move="canChange"
          @slot="onSlot"
          @open="openRow"
          @move="onMove"
        />
      </template>
    </template>

    <SeriesList
      v-else
      :can-add="canAdd"
      :can-change="canChange"
      :business-today="today"
      :own-staff="ownStaff"
    />

    <AppointmentFormModal
      v-model:open="formOpen"
      :appointment="editing"
      :preset="preset"
      :own-staff="ownStaff"
      :business-now="businessNow"
      @saved="onSaved"
      @outcome="onSeriesEdited"
    />
    <BlockedTimeModal
      v-model:open="blockOpen"
      :block="blockEditing"
      :preset="blockPreset"
      @outcome="actions.done"
    />
    <SlotMenu
      :tap="tapped?.tap ?? null"
      :label="slotLabel"
      @choose="onSlotChoice"
      @close="tapped = null"
    />
    <CancelDialog
      v-model:open="actions.cancelOpen.value"
      :appointment="actions.target.value"
      @cancelled="actions.changed"
    />
    <HistoryModal
      v-model:open="actions.historyOpen.value"
      :appointment="actions.target.value"
    />
    <ConfirmDialog
      v-model:open="actions.deleteOpen.value"
      testid="appointment-delete"
      tone="danger"
      :title="t('appointment.deleteDialog.title')"
      :message="t('appointment.deleteDialog.message', { number: actions.target.value?.number ?? '' })"
      :confirm-label="t('appointment.deleteDialog.confirm')"
      :cancel-label="t('appointment.deleteDialog.keep')"
      :pending="actions.deleting.pending.value"
      :error="actions.deleting.error.value"
      @confirm="actions.confirmDelete()"
      @cancel="actions.deleteOpen.value = false"
    />
    <ConfirmDialog
      :open="actions.overlap.value !== null"
      testid="appointment-move-overlap"
      tone="warning"
      :title="t('appointment.overlap.title')"
      :message="actions.overlap.value ?? ''"
      :confirm-label="t('appointment.overlap.confirm')"
      :cancel-label="t('appointment.overlap.cancel')"
      @update:open="(value: boolean) => !value && (actions.overlap.value = null)"
      @confirm="actions.confirmOverlap()"
      @cancel="actions.overlap.value = null"
    />
    <SeriesScopeDialog
      v-model:open="actions.scopeOpen.value"
      testid="appointment-move-scope"
      @choose="actions.chooseScope"
    />
  </AppPage>
</template>

<style scoped>
.agenda__state {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--ion-color-medium, #6b7280);
}
.agenda__grid-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-bottom: 8px;
}
</style>

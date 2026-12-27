<script setup lang="ts">
// «By professional · Day» (APPOINTMENT-F01, F04, F25), as the day view of the salon agendas: a column per bookable
// professional, then whoever keeps appointments that day without taking bookings (warned above), then «Unassigned»;
// the calendar's hours down the side, and those of any appointment outside them, with what is blocked or closed
// (Schedules) painted. It opens at the business's time now today, at its opening hour another day. Tapping a free slot
// books there (a button per slot of the calendar; a closed hour has none); tapping an appointment opens it; dragging one moves it to another time or column with pointer events (a
// finger holds it 400 ms first, as Vagaro asks, so a scroll moves nothing), and its bottom grip stretches it. A drag
// snaps to the slot interval, lands in the column under the pointer, never in the past or outside the grid; a stretch
// never goes below one slot nor past the grid's end; only what may still move drags; the server decides. Its size
// (APPOINTMENT-F29) is the page's: the pixels a minute takes down.
import { InlineFeedback } from '@erplora/ui/components';
import type { OutputOf } from '@erplora/ui/sdk';
import { IonProgressBar } from '@ionic/vue';
import { computed, ref } from 'vue';

import { useGridStart } from '../composables/useGridStart';
import { type Dragged, useHoldDrag } from '../composables/useHoldDrag';
import { useLocale, useT } from '../composables/useT';
import { dayOf, formatDay, formatTime, minutesOf, wallLength } from '../lib/clock';
import { drawnHours } from '../lib/grid-hours';
import { allows, customerLabel } from '../lib/states';
import { type Across, sideBySide, type Stretch } from '../lib/tracks';
import type { LaneOut } from '../operations/agenda';
import type { AppointmentRow } from '../operations/appointments';
import type { BlockedTimeOut } from '../operations/blocked_times';
import DayGridBlock from './DayGridBlock.vue';

/** The day's hours from Schedules (`schedule.hours.for_range`). */
export type DayHours = OutputOf<'schedule.hours.for_range'>['days'][number];

const props = defineProps<{
  day: string;
  zone: string;
  /** The day's hours (Schedules): what is closed is shaded and books nothing; `null` = not known yet. */
  hours?: DayHours | null;
  /** Its appointments or blocks are on their way: a bar over the grid's top edge says so. */
  loading?: boolean;
  lanes: LaneOut[];
  appointments: AppointmentRow[];
  blocks: BlockedTimeOut[];
  startHour: number;
  endHour: number;
  slotInterval: number;
  now: Date;
  /** May book: the free slots are buttons. */
  canBook: boolean;
  /** May move appointments (each one also has to allow it). */
  canMove: boolean;
  /** May block time: a painted block opens, and the free slots are buttons even without booking. */
  canBlock: boolean;
  /** Pixels a minute takes down the grid (`useGridZoom`). */
  pxPerMinute: number;
}>();

const emit = defineEmits<{
  slot: [slot: { staffId: string | null; staffName: string; time: string }, tap: Event];
  block: [block: BlockedTimeOut];
  open: [row: AppointmentRow];
  move: [move: { row: AppointmentRow; staffId: string | null; time: string }];
  resize: [resize: { row: AppointmentRow; minutes: number }];
}>();

const t = useT();
const locale = useLocale();

/** A line of an appointment or a blocked period (`line-height: 1rem`), and their padding above and below. */
const LINE_PX = 16;
const PADDING_PX = 6;
const UNASSIGNED = 'unassigned';

const drawn = computed(() => drawnHours(props.day, { start: props.startHour, end: props.endHour }, props.appointments));
const windowStart = computed(() => drawn.value.start * 60);
const windowEnd = computed(() => drawn.value.end * 60);
const height = computed(() => (windowEnd.value - windowStart.value) * props.pxPerMinute);
const drawnMarks = computed(() => Array.from({ length: drawn.value.end - drawn.value.start }, (_, i) => drawn.value.start + i));

interface Lane {
  key: string;
  staffId: string | null;
  name: string;
  color: string;
  takesBookings: boolean;
}

interface Span {
  top: number;
  height: number;
}

/** The day's own appointments: the page may still hold another day's while the new one's answer comes. */
const dayRows = computed(() => props.appointments.filter((row) => dayOf(row.start) === props.day));

const lanes = computed<Lane[]>(() => {
  const out: Lane[] = props.lanes.map((lane) => ({
    key: lane.staff_id,
    staffId: lane.staff_id,
    name: lane.name,
    color: lane.color,
    takesBookings: lane.takes_bookings,
  }));
  if (dayRows.value.some((row) => row.staff_id === null)) {
    out.push({ key: UNASSIGNED, staffId: null, name: t('appointment.grid.unassigned'), color: '', takesBookings: false });
  }
  return out;
});

const kept = computed(() => props.lanes.filter((lane) => !lane.takes_bookings).map((lane) => lane.name));
const keptMessage = computed(() => {
  if (!kept.value.length) return '';
  const names = new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(kept.value);
  return t(kept.value.length === 1 ? 'appointment.grid.keptOne' : 'appointment.grid.keptMany', { names });
});

const pad = (n: number): string => String(n).padStart(2, '0');
const hhmm = (minute: number): string => `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;
/** What an appointment takes on this axis, the wall clock's: up to the time it really ends. */
const onTheWall = (row: AppointmentRow): number => wallLength(row.start, row.end, row.duration_minutes);

/** Minute of the day of a wall-clock `YYYY-MM-DDTHH:MM`: 0 before the day, 1440 after it. */
function minuteOfDay(wall: string): number {
  const date = wall.slice(0, 10);
  if (date < props.day) return 0;
  if (date > props.day) return 24 * 60;
  return Number(wall.slice(11, 13)) * 60 + Number(wall.slice(14, 16));
}

/** The closed periods of the day, `[from, to)` in minutes: around and between its opening spans, the
 *  whole day when it is closed, nothing without a rule of hours (the business never refuses then). */
const closed = computed<Array<[number, number]>>(() => {
  const hours = props.hours;
  if (!hours || hours.source === 'none') return [];
  const spans = hours.is_closed ? [] : hours.spans.map((span) => [minuteOfDay(span.start), minuteOfDay(span.end)] as const);
  const out: Array<[number, number]> = [];
  let from = 0;
  for (const [open, close] of [...spans].sort((a, b) => a[0] - b[0])) {
    if (open > from) out.push([from, open]);
    from = Math.max(from, close);
  }
  if (from < 24 * 60) out.push([from, 24 * 60]);
  return out;
});

const isClosed = (minute: number): boolean => closed.value.some(([from, to]) => minute >= from && minute < to);

/** Where `minutes` from `startMinute` lie down the window, or null when none of them is in it. */
function vertical(startMinute: number, minutes: number): Span | null {
  const from = Math.max(startMinute, windowStart.value);
  const to = Math.min(startMinute + minutes, windowEnd.value);
  if (to <= from) return null;
  return { top: (from - windowStart.value) * props.pxPerMinute, height: (to - from) * props.pxPerMinute };
}

const px = (span: Span): Record<string, string> => ({ top: `${span.top}px`, height: `${span.height}px` });
/** The lines a box of `height` holds, one at least: past them its text ends in «…» and its title says it whole. */
const linesIn = (height: number): number => Math.max(1, Math.floor((height - PADDING_PX) / LINE_PX));

const closedSpans = computed(() =>
  closed.value.flatMap(([from, to]) => {
    const span = vertical(from, to - from);
    return span ? [{ key: from, ...span }] : [];
  }),
);

const scroller = ref<HTMLElement | null>(null);
const startsAt = () => ({ day: props.day, zone: props.zone, now: props.now, closed: closed.value, windowStart: windowStart.value });
useGridStart(scroller, startsAt, () => props.pxPerMinute);

const step = computed(() => Math.max(5, props.slotInterval));
const slots = computed(() => {
  const out: number[] = [];
  for (let minute = props.startHour * 60; minute < props.endHour * 60; minute += step.value) if (!isClosed(minute)) out.push(minute);
  return out;
});

function laneKeyOf(row: AppointmentRow): string {
  return row.staff_id ?? UNASSIGNED;
}

const spanOf = (row: AppointmentRow): Span | null => vertical(minutesOf(row.start), onTheWall(row));

const WHOLE: Across = { left: 0, width: 100 };
const placedAt = (span: Span, across: Across): Record<string, string> => ({ ...px(span), left: `${across.left}%`, width: `${across.width}%` });

/** The appointments of each column side by side while they overlap. */
const placed = computed(() => {
  const out = new Map<string, Across>();
  for (const lane of lanes.value) {
    const rows = dayRows.value.filter((row) => laneKeyOf(row) === lane.key);
    const stretches = rows.map((row) => ({ id: row.id, from: minutesOf(row.start), to: minutesOf(row.start) + onTheWall(row) }));
    for (const [id, across] of sideBySide(stretches)) out.set(id, across);
  }
  return out;
});

function blockStyle(row: AppointmentRow): Record<string, string> {
  const span = spanOf(row) ?? { top: 0, height: 0 };
  const style = placedAt(span, placed.value.get(row.id) ?? WHOLE);
  const dragged = drag.value;
  if (dragged?.item.id !== row.id) return style;
  if (dragged.mode === 'resize') {
    const grown = (stretchedMinutes(row, dragged) - row.duration_minutes) * props.pxPerMinute;
    return { ...style, height: `${span.height + grown}px`, zIndex: '5' };
  }
  return { ...style, transform: `translate(${dragged.dx}px, ${snappedMinutes(dragged) * props.pxPerMinute}px)`, zIndex: '5' };
}

const visibleRows = (lane: Lane) => dayRows.value.filter((row) => laneKeyOf(row) === lane.key && spanOf(row));

/** The blocks painted in a column, side by side while they overlap, as its appointments. */
function laneBlocks(lane: Lane): Array<{ block: BlockedTimeOut; span: Span; style: Record<string, string> }> {
  const painted: Array<{ block: BlockedTimeOut; span: Span; stretch: Stretch }> = [];
  for (const block of props.blocks) {
    if (block.staff_id !== null && block.staff_id !== lane.staffId) continue;
    // A block of another day takes nothing of this one; one across midnight, the part that falls here.
    const from = minuteOfDay(block.start);
    const to = minuteOfDay(block.end);
    const span = vertical(from, to - from);
    if (span) painted.push({ block, span, stretch: { id: block.id, from, to } });
  }
  const across = sideBySide(painted.map(({ stretch }) => stretch));
  return painted.map(({ block, span }) => ({ block, span, style: placedAt(span, across.get(block.id) ?? WHOLE) }));
}

/** Unassigned, and whoever takes no bookings, hand the new appointment no professional: it is picked in the form. */
const bookable = (lane: Lane): boolean => lane.takesBookings && lane.staffId !== null;

function slotLabel(lane: Lane, minute: number): string {
  const time = formatTime(hhmm(minute), locale.value);
  return bookable(lane) ? t('appointment.grid.slot', { staff: lane.name, time }) : t('appointment.grid.slotNoStaff', { time });
}

function tapSlot(lane: Lane, minute: number, tap: Event): void {
  const named = bookable(lane);
  emit('slot', { staffId: named ? lane.staffId : null, staffName: named ? lane.name : '', time: hhmm(minute) }, tap);
}

const movable = (row: AppointmentRow): boolean => props.canMove && allows('edit', row);

// ── Dragging ──────────────────────────────────────────────────────────────────────────────────

/** How far down a drag has gone, in minutes snapped to the slot interval. */
const snappedMinutes = ({ dy }: Dragged<AppointmentRow>): number => Math.round(dy / props.pxPerMinute / step.value) * step.value;

/** The length a stretch leaves: at least one slot (or what the window still holds), never past the window's end. */
function stretchedMinutes(row: AppointmentRow, dragged: Dragged<AppointmentRow>): number {
  const cap = windowEnd.value - minutesOf(row.start);
  const wanted = row.duration_minutes + snappedMinutes(dragged);
  return Math.min(Math.max(wanted, Math.min(step.value, cap)), cap);
}

function onResize(dragged: Dragged<AppointmentRow>): void {
  const row = dragged.item;
  const minutes = stretchedMinutes(row, dragged);
  if (minutes !== row.duration_minutes) emit('resize', { row, minutes });
}

/** The column under `x`: the first one past either end. */
function laneAt(x: number): Lane | undefined {
  const columns = [...(scroller.value?.querySelectorAll('[data-testid="appointment-grid-lane"]') ?? [])];
  const index = columns.findIndex((column) => x < column.getBoundingClientRect().right);
  return lanes.value[index === -1 ? columns.length - 1 : index];
}

function onDrop(dragged: Dragged<AppointmentRow>, event: PointerEvent): void {
  const row = dragged.item;
  const minute = minutesOf(row.start) + snappedMinutes(dragged);
  const target = laneAt(event.clientX);
  if (!target) return;
  const startsAt = new Date(`${props.day}T${hhmm(Math.max(0, minute))}:00${row.start.slice(19)}`);
  const inWindow = minute >= windowStart.value && minute + row.duration_minutes <= windowEnd.value;
  if (!inWindow || startsAt.getTime() < props.now.getTime()) return;
  if (target.key === laneKeyOf(row) && minute === minutesOf(row.start)) return;
  emit('move', { row, staffId: target.staffId, time: hhmm(minute) });
}

const { drag, onPointerDown, onResizeDown, onPointerMove, onTouchMove, onPointerUp, cancelDrag, onClick } = useHoldDrag<AppointmentRow>({
  movable,
  drop: onDrop,
  open: (row) => emit('open', row),
  resize: onResize,
});

const label = (row: AppointmentRow): string =>
  `${formatTime(row.start.slice(11, 16), locale.value)} ${customerLabel(row, t)} — ${row.service_names}`;
</script>

<template>
  <div
    class="day-grid"
    data-testid="appointment-grid"
  >
    <InlineFeedback
      v-if="keptMessage"
      tone="warning"
      data-testid="appointment-grid-kept"
    >
      {{ keptMessage }}
    </InlineFeedback>
    <ion-progress-bar
      v-if="loading"
      type="indeterminate"
      class="day-grid__loading"
      data-testid="appointment-grid-loading"
      :aria-label="$t('appointment.grid.loading')"
    />
    <div
      ref="scroller"
      class="day-grid__scroller"
      data-testid="appointment-grid-scroller"
      role="group"
      :aria-label="$t('appointment.grid.label', { date: formatDay(day, locale) })"
    >
      <div
        class="day-grid__canvas"
        :style="{ '--day-grid-columns': lanes.length }"
      >
        <div class="day-grid__corner" />
        <div
          v-for="lane in lanes"
          :key="`head-${lane.key}`"
          class="day-grid__head"
          :class="{ 'day-grid__head--kept': !lane.takesBookings }"
          data-testid="appointment-grid-head"
          :data-lane="lane.key"
          :title="lane.name"
          aria-hidden="true"
        >
          <span
            class="day-grid__swatch"
            :style="{ background: lane.color || 'var(--ion-color-medium, #9ca3af)' }"
          />
          <span>{{ lane.name }}</span>
        </div>
        <div class="day-grid__axis">
          <span
            v-for="hour in drawnMarks"
            :key="hour"
            class="day-grid__hour"
            data-testid="appointment-grid-hour"
            :style="{ height: `${60 * pxPerMinute}px` }"
          >{{ formatTime(`${pad(hour)}:00`, locale) }}</span>
        </div>
        <div
          v-for="lane in lanes"
          :key="lane.key"
          class="day-grid__column"
          data-testid="appointment-grid-lane"
          :data-lane="lane.key"
          role="group"
          :aria-label="lane.name"
          :style="{ height: `${height}px`, backgroundSize: `100% ${60 * pxPerMinute}px` }"
        >
          <template v-if="canBook || canBlock">
            <button
              v-for="minute in slots"
              :key="minute"
              type="button"
              class="day-grid__slot"
              data-testid="appointment-grid-slot"
              :data-lane="lane.key"
              :data-time="hhmm(minute)"
              :style="px(vertical(minute, step) ?? { top: 0, height: 0 })"
              :aria-label="slotLabel(lane, minute)"
              @click="tapSlot(lane, minute, $event)"
            />
          </template>
          <div
            v-for="painted in closedSpans"
            :key="`closed-${painted.key}`"
            class="day-grid__closed"
            data-testid="appointment-grid-closed"
            :style="px(painted)"
          />
          <component
            :is="canBlock ? 'button' : 'div'"
            v-for="painted in laneBlocks(lane)"
            :key="painted.block.id"
            class="day-grid__blocked"
            :class="{ 'day-grid__blocked--open': canBlock }"
            data-testid="appointment-grid-block"
            :type="canBlock ? 'button' : undefined"
            :aria-label="canBlock ? t('appointment.block.open', { title: painted.block.title }) : undefined"
            :title="painted.block.title"
            :style="{ ...painted.style, '--day-grid-lines': linesIn(painted.span.height) }"
            @click="canBlock && emit('block', painted.block)"
          >
            {{ painted.block.title }}
          </component>
          <DayGridBlock
            v-for="row in visibleRows(lane)"
            :key="row.id"
            :row="row"
            :movable="movable(row)"
            :label="label(row)"
            :lines="linesIn(spanOf(row)?.height ?? 0)"
            :style="blockStyle(row)"
            @pointerdown="onPointerDown($event, row)"
            @pointermove="onPointerMove"
            @touchmove="onTouchMove"
            @pointerup="onPointerUp"
            @pointercancel="cancelDrag"
            @click="onClick(row)"
            @resize-down="onResizeDown($event, row)"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.day-grid {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  gap: 8px;
  min-height: 18rem;
}
/* Over the grid's top edge, its height and the gap after it taken back, so that the grid does not move while it shows. */
.day-grid__loading {
  position: relative;
  z-index: 5;
  height: 4px;
  margin-bottom: -12px;
}
/* The height the page's `fill` stack leaves; it scrolls inside, with the professionals' names and the hours in view. */
.day-grid__scroller {
  flex: 1 1 0;
  min-height: 0;
  overflow: auto;
  border: 1px solid var(--ion-border-color, #e7e2d6);
  border-radius: 10px;
}
/* A column per professional, wide enough for a customer's whole name on a line, sharing what the screen leaves. */
.day-grid__canvas {
  display: grid;
  grid-template-columns: max-content repeat(var(--day-grid-columns), minmax(12rem, 1fr));
}
.day-grid__corner,
.day-grid__head {
  position: sticky;
  top: 0;
  z-index: 3;
  border-bottom: 1px solid var(--ion-border-color, #e7e2d6);
  background: var(--ion-background-color, #fff);
}
.day-grid__corner,
.day-grid__axis {
  position: sticky;
  left: 0;
  background: var(--ion-background-color, #fff);
}
.day-grid__corner {
  z-index: 4;
}
.day-grid__axis {
  z-index: 2;
}
.day-grid__head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 8px 10px;
  border-left: 1px solid var(--ion-border-color, #e7e2d6);
  font-size: 0.88rem;
  font-weight: 600;
  line-height: 1.2;
  overflow-wrap: break-word;
}
.day-grid__head--kept {
  color: var(--ion-color-medium, #6b7280);
  font-style: italic;
}
.day-grid__swatch {
  flex: 0 0 10px;
  height: 10px;
  border-radius: 50%;
}
.day-grid__hour {
  display: block;
  box-sizing: border-box;
  padding: 2px 8px;
  border-top: 1px solid var(--ion-border-color, #e7e2d6);
  font-size: 0.78rem;
  white-space: nowrap;
  color: var(--ion-color-medium, #6b7280);
}
.day-grid__column {
  position: relative;
  border-left: 1px solid var(--ion-border-color, #e7e2d6);
  background-image: linear-gradient(to bottom, var(--ion-border-color, #e7e2d6) 1px, transparent 1px);
}
.day-grid__slot,
.day-grid__closed,
.day-grid__blocked {
  position: absolute;
  inset-inline: 0;
  box-sizing: border-box;
}
.day-grid__slot {
  border: 0;
  padding: 0;
  background: transparent;
  cursor: pointer;
}
.day-grid__slot:hover,
.day-grid__slot:focus-visible {
  background: color-mix(in srgb, var(--ion-color-primary, #0091ce) 10%, transparent);
  outline: none;
}
.day-grid__closed {
  pointer-events: none;
  background: color-mix(in srgb, var(--ion-color-medium, #9ca3af) 14%, transparent);
}
.day-grid__blocked {
  pointer-events: none;
  padding: 3px 6px;
  font-size: 0.72rem;
  color: var(--ion-color-medium, #6b7280);
  background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--ion-color-medium, #9ca3af) 18%, transparent) 0 6px, transparent 6px 12px);
  /* Two blocks side by side read as two, as two appointments do. */
  box-shadow: inset 0 0 0 1px var(--ion-background-color, #fff);
}
/* Whoever may block opens it: it takes the tap instead of the slot below. */
.day-grid__blocked--open {
  border: 0;
  pointer-events: auto;
  font: inherit;
  font-size: 0.72rem;
  text-align: start;
  cursor: pointer;
}
/* A blocked period shows the lines its height holds; past them «…», and its title says it whole. */
.day-grid__blocked {
  display: -webkit-box;
  overflow: hidden;
  line-height: 1rem;
  overflow-wrap: break-word;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: var(--day-grid-lines);
  line-clamp: var(--day-grid-lines);
}
</style>

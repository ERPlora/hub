<script setup lang="ts">
// «Open checks», the dropdown of the check's receipt icon (WORKBOOK «Cuentas abiertas»; SALE-F17,
// F18). On top, a refusal (sticky); «Park this check» and its hint where parked checks are allowed;
// «Open checks — Tap a check to resume it.»; a row per open check of the business but the one on
// screen, newest first, 20 at a time (title or amount, time and amount), that resumes it; and, for
// whoever builds checks, its bin: a first tap arms it for 3 seconds and says so on screen, in a line
// under the check («Tap again to delete — this voids the check»), a second voids it. An empty check is whoever
// builds checks' (a party that left without ordering needs no manager); one with something on it is a manager's, so whoever may not void asks a
// manager, who approves it with their PIN on this very device (BASE-F84). A voided check leaves the list
// with the next live result. Escape closes it wherever the focus is, which stays on the bar's button, unless a dialog
// is open over it (hub#4517).
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { HubIcon, useSession } from '@erplora/ui/shell';
import { IonButton, IonItem, IonList } from '@ionic/vue';
import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue';

import { useLoadMoreList } from '../../composables/useLoadMoreList';
import { useLocale, useT } from '../../composables/useT';
import { throughManager } from '../../lib/approval';
import { formatMoney, useBusinessMoney } from '../../lib/format';
import type { OrderRow } from '../../../../../frontend/generated/operation-types/sale';
import { refusal } from '../../lib/refusal';
import { shortTime } from './till';
import { overlayOnTop } from '../../../../../base/frontend/lib/system-back';
import { useBusinessZone } from '../../../../../base/frontend/lib/zone';

const props = defineProps<{
  /** The check on screen: it is not listed. */
  currentId: string | null;
  parkingEnabled: boolean;
  hasLines: boolean;
}>();
const emit = defineEmits<{ resume: [row: OrderRow]; park: []; close: [] }>();

const ARM_MS = 3000;

const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
const business = useBusinessMoney();
const session = useSession();
const client = useLiveClient();
const canVoid = computed(() => session.can('sale.void_sale'));
const canBuild = computed(() => session.can('sale.add_sale'));
/** Whoever builds checks deletes them: an empty one by themselves, one with lines with a manager's approval. */
const canDelete = computed(() => canVoid.value || canBuild.value);

const checks = useLoadMoreList<'sale.order.list', OrderRow>('sale.order.list', () => ({ status: 'open' }), 20);
const rows = computed(() => checks.rows.value.filter((row) => row.id !== props.currentId));

const voiding = useCommand('sale.order.void');
const voidingOrdered = useCommand('sale.order.void_ordered');
const armed = shallowRef<string | null>(null);
const failure = shallowRef<string | null>(null);
let disarm: (() => void) | undefined;
onBeforeUnmount(() => disarm?.());

// Heard first, before the till, whose drawer an Escape from the bar's button would close too: it closes only this.
function onKey(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented || overlayOnTop()) return;
  event.stopPropagation();
  emit('close');
}
onMounted(() => document.addEventListener('keydown', onKey, true));
onBeforeUnmount(() => document.removeEventListener('keydown', onKey, true));

const shownError = computed(() => failure.value ?? (checks.error.value ? t('sale.pos.openChecksLoadFailed') : null));

async function remove(row: OrderRow): Promise<void> {
  disarm?.();
  if (armed.value !== row.id) {
    armed.value = row.id;
    disarm = client.schedule(() => (armed.value = null), ARM_MS);
    return;
  }
  armed.value = null;
  failure.value = null;
  try {
    await throughManager(
      () => voiding.run({ order_id: row.id }),
      () => voidingOrdered.run({ order_id: row.id }),
      { code: 'permission_denied', may: canVoid.value },
    );
  } catch (error) {
    const fallback = t('sale.pos.deleteCheckFailed');
    failure.value = refusal(error, fallback)?.message ?? fallback;
  }
}

const meta = (row: OrderRow) => {
  const time = shortTime(row.created_at, locale.value, zone.value);
  return row.label ? `${time} · ${formatMoney(row.provisional_total, locale.value, business.value)}` : time;
};
</script>

<template>
  <div
    class="pos-checks__backdrop"
    data-testid="pos-checks-backdrop"
    @click="emit('close')"
  />
  <ion-list
    class="pos-checks"
    role="dialog"
    :aria-label="$t('sale.pos.parkedTickets')"
    data-testid="pos-checks"
  >
    <p
      v-if="shownError"
      class="pos-checks__error"
      role="alert"
      data-testid="pos-checks-error"
    >
      {{ shownError }}
    </p>
    <template v-if="parkingEnabled">
      <ion-button
        size="small"
        fill="outline"
        expand="block"
        data-testid="pos-checks-park"
        :disabled="!hasLines"
        @click="emit('park')"
      >
        {{ $t('sale.pos.parkCurrentSale') }}
      </ion-button>
      <p
        class="pos-checks__hint"
        data-testid="pos-checks-hint"
      >
        {{ $t('sale.pos.parkForLaterHint') }}
      </p>
    </template>
    <p class="pos-checks__hint">
      <strong>{{ $t('sale.pos.parkedTickets') }}</strong><br>{{ $t('sale.pos.openChecksHint') }}
    </p>
    <ion-item
      v-for="row in rows"
      :key="row.id"
      class="pos-checks__item"
      lines="none"
    >
      <div class="pos-checks__entry">
        <ion-button
          fill="clear"
          class="pos-checks__row"
          :data-testid="`pos-parked-${row.id}`"
          @click="emit('resume', row)"
        >
          <span class="pos-checks__text">
            <span class="pos-checks__name">{{ row.label || formatMoney(row.provisional_total, locale, business) }}</span>
            <span class="pos-checks__meta">{{ meta(row) }}</span>
          </span>
        </ion-button>
        <ion-button
          v-if="canDelete"
          fill="clear"
          class="pos-checks__delete"
          :data-testid="`pos-parked-${row.id}-delete`"
          :title="armed === row.id ? $t('sale.pos.deleteCheckConfirm') : $t('sale.pos.deleteCheck')"
          :aria-label="armed === row.id ? $t('sale.pos.deleteCheckConfirm') : $t('sale.pos.deleteCheck')"
          @click="remove(row)"
        >
          <HubIcon
            slot="icon-only"
            :name="armed === row.id ? 'ion:alert-circle-outline' : 'ion:trash-outline'"
          />
        </ion-button>
        <p
          v-if="armed === row.id"
          class="pos-checks__confirm"
          :data-testid="`pos-parked-${row.id}-confirm`"
        >
          {{ $t('sale.pos.deleteCheckConfirm') }}
        </p>
      </div>
    </ion-item>
    <p
      v-if="!checks.pending.value && !rows.length"
      class="pos-checks__hint pos-checks__hint--center"
      data-testid="pos-checks-empty"
    >
      {{ $t('sale.pos.noParkedTickets') }}
    </p>
    <ion-button
      v-if="checks.hasMore.value"
      size="small"
      fill="clear"
      expand="block"
      data-testid="pos-checks-more"
      @click="checks.loadMore()"
    >
      {{ $t('sale.pos.loadMore') }}
    </ion-button>
  </ion-list>
</template>

<style scoped>
/* The whole screen of the till, not only the check's column: a tap on the catalog closes it and adds nothing. */
.pos-checks__backdrop {
  position: fixed;
  inset: 0;
  z-index: 40;
}
.pos-checks {
  position: absolute;
  top: 3.5rem;
  right: 0.45rem;
  z-index: 41;
  width: min(22rem, calc(100% - 0.9rem));
  max-height: 72%;
  padding: 0.5rem;
  overflow: auto;
  background: var(--ion-card-background, var(--ion-background-color, #fff));
  border: 1px solid var(--ion-border-color, #e6e3db);
  border-radius: 12px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
}
/* Over the checks that scroll under it: `ion-item` raises its content to 1. */
.pos-checks__error {
  position: sticky;
  top: 0;
  z-index: 2;
  margin: 0 0 0.5rem;
  padding: 0.3rem 0.2rem;
  color: var(--ion-color-danger, #d9480f);
  background: var(--ion-card-background, var(--ion-background-color, #fff));
}
.pos-checks__hint {
  margin: 0.3rem 0.2rem 0.5rem;
  font-size: 0.82rem;
  color: var(--ion-color-medium, #8b897f);
}
.pos-checks__hint strong {
  color: var(--ion-text-color, #1c1b18);
}
.pos-checks__hint--center {
  text-align: center;
}
.pos-checks__item {
  margin-bottom: 0.35rem;
  padding: 0.2rem 0.3rem 0.2rem 0.6rem;
  border: 1px solid var(--ion-border-color, #e6e3db);
  border-radius: 10px;
}
/* ion-item keeps its content on one line in its shadow root, so the armed hint gets its own row here. The check and
   its bin fill the item's height on the first, so the hint grows the item without moving the bin. */
.pos-checks__entry {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-rows: minmax(var(--min-height, 0), auto);
  align-items: center;
  column-gap: 0.3rem;
}
.pos-checks__row {
  min-width: 0;
  height: auto;
  margin: 0;
  font: inherit;
  text-align: left;
  text-transform: none;
  --color: var(--ion-text-color);
  --background: transparent;
  --border-radius: 0;
  --padding-start: 0;
  --padding-end: 0;
}
.pos-checks__row::part(native) {
  display: block;
  width: 100%;
  padding: 0.3rem 0;
  text-align: left;
}
/* Full width, or ion-button centres it; a long title wraps with the spacing of text, not of a button label. */
.pos-checks__text {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  width: 100%;
  line-height: 1.25;
}
.pos-checks__name {
  font-size: 0.9rem;
  font-weight: 700;
}
.pos-checks__meta {
  font-size: 0.78rem;
  color: var(--ion-color-medium, #8b897f);
}
.pos-checks__delete {
  margin: 0;
  --color: var(--ion-color-danger, #c5000f);
}
.pos-checks__confirm {
  grid-column: 1 / -1;
  margin: 0 0 0.3rem;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--ion-color-danger, #c5000f);
}
</style>

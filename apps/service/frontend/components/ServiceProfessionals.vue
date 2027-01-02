<script setup lang="ts">
// SERVICE-F31, F32 «Profesionales que lo hacen» (the old Staff record's «Servicios que realiza», now on
// the service, as Fresha, Square or Vagaro): the live `service.assignment.list` of the service, each
// with what it lasts and costs with that person (in the business's currency, service-business-currency) and their
// main service marked with a filled star (the
// old Staff record's). Whoever may edit services assigns someone of Staff (searched on the server) with
// their own minutes and price, changes those (empty = the service's), marks the main service with the
// empty star of a row, switches one off or removes it. Changes come
// back through the stream; a refusal is said above the list, and the reason of a minutes or a price field under that
// field, in the row it was sent for or in «Add professional…» (hub#4767). Until the list arrives it says it is
// loading; a list that cannot be read says so, with the reason and «Retry». «Assign» and a row's «Save» wait in grey
// until the business answers its money, the one an own price is read in (hub#946); «Editing service» says it, with
// «Retry», if that read fails. What is typed in the rows and not saved is the window's too, and so is whoever is
// chosen and not assigned yet: its «Save changes» sends it (`saveTyped`) and its ways out ask before dropping it
// (`unsaved`). Assigned that way, «Add professional…» still says who while the window closes (Ionic paints it as it
// leaves), and empties when the window stays open (`forgetAssigned`). Minutes or a price with nobody chosen belong to no one: «Save changes» asks who and
// sends nothing.
import { bringMarkIntoView, Combo, type ComboOption, DecimalInput, InlineFeedback, moneyFieldText, MoneyInput, parseMoney, serverWhole, useFormRefusal } from '@erplora/ui/components';
import { type ApiError, useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { HubIcon, useUnsavedScreen } from '@erplora/ui/shell';
import { IonButton, IonToggle } from '@ionic/vue';
import { computed, ref, useTemplateRef, watch } from 'vue';

import { useBackIfRefused } from '../../../../base/frontend/lib/saved-switch';
import { useLocale, useT } from '../composables/useT';
import { formatMoney, type Money, useBusinessMoney } from '../lib/format';
import { searchMembers } from '../lib/pickers';
import type { AssignIn, AssignmentOut } from '../../../../frontend/generated/operation-types/service';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const props = defineProps<{
  serviceId: string;
  /** May edit services (`service.change_service`): assign, change and remove. */
  canChange: boolean;
}>();

interface Draft {
  minutes: string;
  price: string;
}

const t = useT();
const locale = useLocale();
const client = useLiveClient();
const money = useBusinessMoney();
const searchStaff = searchMembers(client);

const { data, status, error: loadFailure, refresh } = useLive('service.assignment.list', () => ({ service_id: props.serviceId, limit: 100 }));
const rows = computed<AssignmentOut[]>(() => data.value?.rows ?? []);
/** The people of Staff who do not perform the service yet (WORKBOOK SERVICE-F31). */
const searchPeople = async (query: string): Promise<ComboOption[]> => {
  const assigned = new Set(rows.value.map((row) => row.member_id));
  return (await searchStaff(query)).filter((option) => !assigned.has(option.id));
};

const assign = useCommand('service.assignment.assign');
const update = useCommand('service.assignment.update');
const remove = useCommand('service.assignment.remove');
// «Assign» and the window's «Save changes» wait for each other: the same person is never sent twice.
const saving = computed(() => update.pending.value || assign.pending.value);
const failure = ref<ApiError | null>(null);
const section = useTemplateRef<HTMLElement>('section');
const { fieldErrors, showsError } = useFormRefusal(section, failure);
/** Whose write the refusal answers: a row's id, or `NEWCOMER` for «Add professional…». */
const NEWCOMER = 'newcomer';
const refusedAt = ref<string | null>(null);
/** What the refusal still says of `field` of the write sent for `at`: its reason under the field, and the field's name,
 *  by which the section hears that it was corrected. */
const refusalOf = (at: string, field: 'custom_duration' | 'custom_price') => {
  const reason = refusedAt.value === at ? fieldErrors.value[field] : undefined;
  return reason ? { name: field, errorText: reason } : {};
};

interface Newcomer extends Draft {
  member: ComboOption | null;
}
const nobody = (): Newcomer => ({ member: null, minutes: '', price: '' });
const newcomer = ref<Newcomer>(nobody());
const missingPerson = computed(() => !newcomer.value.member && !!(newcomer.value.minutes.trim() || newcomer.value.price.trim()));
/** Asked to save without knowing who: «Add professional…» says so until someone is chosen or the rest is cleared. */
const asksWho = ref(false);
watch(missingPerson, (missing) => {
  if (!missing) asksWho.value = false;
});
const drafts = ref<Record<string, Draft>>({});
const unsaved = computed(() => rows.value.some(changed) || !!newcomer.value.member || missingPerson.value);
useUnsavedScreen(unsaved);

/** A row's own minutes and price as its fields show them, the price in the decimals of `currency`. */
const ownOf = (row: AssignmentOut, currency: Money | undefined): Draft => ({
  minutes: row.custom_duration === null ? '' : String(row.custom_duration),
  price: moneyFieldText(row.custom_price, locale.value, currency),
});

// What the server says resets the rows the person is not editing.
watch(
  rows,
  (now) => {
    const next: Record<string, Draft> = {};
    for (const row of now) next[row.id] = changed(row) ? drafts.value[row.id] : ownOf(row, money.value);
    drafts.value = next;
  },
  { immediate: true },
);

// The business answers (or its currency changes): an own price nobody is editing is rewritten with the currency's
// decimals («25.00» → «2500» in yen), so it does not look changed; what was typed stays, read in the new currency.
watch(money, (now, before) => {
  const next: Record<string, Draft> = {};
  for (const row of rows.value) {
    const draft = drafts.value[row.id];
    const untouched = !draft || draft.price.trim() === ownOf(row, before).price;
    next[row.id] = untouched ? { ...(draft ?? ownOf(row, now)), price: ownOf(row, now).price } : draft;
  }
  drafts.value = next;
});

function changed(row: AssignmentOut): boolean {
  const draft = drafts.value[row.id];
  if (!draft) return false;
  const own = ownOf(row, money.value);
  return draft.minutes.trim() !== own.minutes || draft.price.trim() !== own.price;
}

const { backIfRefused, repaint } = useBackIfRefused();

const setActive = (row: AssignmentOut, active: boolean): Promise<void> =>
  backIfRefused(act(() => update.run({ id: row.id, is_active: active }), () => update.error.value));

/** Whole minutes as the server takes them (empty = none); anything else as typed, for the server to refuse. */
const minutes = (value: string): number | null => serverWhole(value) as number | null;

async function act(run: () => Promise<unknown>, error: () => ApiError | null, at: string | null = null): Promise<boolean> {
  failure.value = null;
  refusedAt.value = at;
  try {
    await run();
    return true;
  } catch {
    failure.value = error();
    return false;
  }
}

// An own price is never read before the business answers its money: «1500» would be read with two decimals, whatever
// its currency counts (in yen, 150000; hub#946). One that is not an amount is not sent (the field says why).
/** What «Assign» sends for `member`; `null` while their price is not an amount (the field says why). */
function assignmentOf(member: ComboOption, currency: Money): AssignIn | null {
  const { minutes: typed, price } = newcomer.value;
  const custom = parseMoney(price, { money: currency });
  if (!custom.ok) return null;
  return {
    service_id: props.serviceId,
    member_id: member.id,
    ...(typed.trim() ? { custom_duration: minutes(typed) } : {}),
    ...(custom.cents !== null ? { custom_price: custom.cents } : {}),
  };
}

/** Whoever «Save changes» assigned, still shown in «Add professional…». */
let assignedBySave = false;

async function sendAssignment(body: AssignIn, empties = true): Promise<boolean> {
  const assigned = await act(() => assign.run(body), () => assign.error.value, NEWCOMER);
  if (assigned && empties) newcomer.value = nobody();
  assignedBySave = assigned && !empties;
  return assigned;
}

function forgetAssigned(): void {
  if (assignedBySave) newcomer.value = nobody();
  assignedBySave = false;
}

async function addPerson(): Promise<void> {
  if (saving.value) return;
  const { member } = newcomer.value;
  const body = money.value && member && assignmentOf(member, money.value);
  if (body) await sendAssignment(body);
}

/** What a row's «Save» sends, only what changed; `null` while its price is not an amount (the field says why). */
function changesOf(row: AssignmentOut, currency: Money) {
  const draft = drafts.value[row.id];
  const custom = parseMoney(draft.price, { money: currency });
  if (!custom.ok) return null;
  const own = ownOf(row, currency);
  return {
    id: row.id,
    ...(draft.minutes.trim() !== own.minutes ? { custom_duration: minutes(draft.minutes) } : {}),
    ...(draft.price.trim() !== own.price ? { custom_price: custom.cents } : {}),
  };
}

async function saveOwn(row: AssignmentOut): Promise<void> {
  const currency = money.value;
  const body = currency && changesOf(row, currency);
  if (body) await act(() => update.run(body), () => update.error.value, row.id);
}

/** Every row typed and not saved, as its «Save» would send it, and then whoever is chosen, as «Assign» would; prices
 *  read in `currency`. `false` with nothing sent while a typed price is not an amount or nobody is chosen for
 *  what is typed; `false` too when the server refuses one, said above the list. */
async function saveTyped(currency: Money): Promise<boolean> {
  const { member } = newcomer.value;
  const bodies = rows.value.filter(changed).map((row) => changesOf(row, currency));
  const added = member && assignmentOf(member, currency);
  asksWho.value = missingPerson.value;
  if (asksWho.value || bodies.includes(null) || (member && !added)) {
    // The «Retry» of a photo, at the top of the window, asks too: what stops it may be out of sight.
    void bringMarkIntoView(section.value);
    return false;
  }
  for (const body of bodies) {
    if (body && !(await act(() => update.run(body), () => update.error.value, body.id))) return false;
  }
  return !added || sendAssignment(added, false);
}

defineExpose({ unsaved, saving, saveTyped, forgetAssigned });

const setDraft = (id: string, part: Partial<Draft>) => {
  drafts.value = { ...drafts.value, [id]: { ...drafts.value[id], ...part } };
};
</script>

<template>
  <section
    ref="section"
    class="service-professionals"
    data-testid="service-professionals"
  >
    <h3 class="service-professionals__title">
      {{ $t('service.professionals.title') }}
    </h3>
    <InlineFeedback
      v-if="failure && showsError"
      tone="danger"
      data-testid="service-professionals-error"
      :heading="t('service.professionals.error')"
    >
      {{ failure.message }}
    </InlineFeedback>
    <InlineFeedback
      v-if="readFailed(status, loadFailure, data !== undefined)"
      tone="danger"
      data-testid="service-professionals-load-error"
      :heading="t('service.professionals.loadError')"
    >
      {{ loadFailure?.message }}
      <template #actions>
        <ion-button
          size="small"
          fill="outline"
          data-testid="service-professionals-retry"
          @click="refresh()"
        >
          {{ $t('service.live.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <p
      v-else-if="data === undefined"
      class="service-professionals__empty"
      data-testid="service-professionals-loading"
    >
      {{ $t('service.loading') }}
    </p>
    <p
      v-if="data && rows.length === 0"
      class="service-professionals__empty"
      data-testid="service-professionals-empty"
    >
      {{ $t('service.professionals.empty') }}
    </p>
    <ul class="service-professionals__list">
      <li
        v-for="row in rows"
        :key="row.id"
        class="service-professionals__row"
        :data-testid="`service-professionals-row-${row.id}`"
      >
        <div class="service-professionals__who">
          <!-- The empty star makes it their main service (one per person: the previous one is no longer). -->
          <ion-button
            v-if="canChange && !row.is_primary"
            class="service-professionals__star"
            :data-testid="`service-professionals-make-primary-${row.id}`"
            size="small"
            fill="clear"
            :aria-label="t('service.professionals.makePrimary')"
            :title="t('service.professionals.makePrimary')"
            @click="act(() => update.run({ id: row.id, is_primary: true }), () => update.error.value)"
          >
            <HubIcon
              slot="icon-only"
              name="ion:star-outline"
            />
          </ion-button>
          <HubIcon
            v-else-if="row.is_primary"
            class="service-professionals__star-icon service-professionals__star-icon--on"
            :data-testid="`service-professionals-primary-${row.id}`"
            name="ion:star"
            :label="t('service.professionals.primary')"
            :title="t('service.professionals.primary')"
          />
          <HubIcon
            v-else
            class="service-professionals__star-icon"
            name="ion:star-outline"
          />
          <strong>{{ row.member_name }}</strong>
          <span class="service-professionals__own">
            {{ t('service.professionals.own', { duration: row.duration, price: formatMoney(row.price, locale, money) }) }}
          </span>
        </div>
        <div
          v-if="canChange"
          class="service-professionals__edit"
        >
          <DecimalInput
            whole
            :testid="`service-professionals-minutes-${row.id}`"
            :model-value="drafts[row.id]?.minutes"
            :label="$t('service.professionals.minutes')"
            v-bind="refusalOf(row.id, 'custom_duration')"
            @update:model-value="setDraft(row.id, { minutes: $event })"
          />
          <MoneyInput
            :testid="`service-professionals-price-${row.id}`"
            :model-value="drafts[row.id]?.price ?? ''"
            :money="money"
            :label="money ? t('service.professionals.priceIn', { currency: money.currency }) : t('service.professionals.price')"
            v-bind="refusalOf(row.id, 'custom_price')"
            @update:model-value="setDraft(row.id, { price: $event })"
          />
          <ion-button
            :data-testid="`service-professionals-save-${row.id}`"
            size="small"
            fill="outline"
            :disabled="!money || !changed(row) || update.pending.value"
            @click="saveOwn(row)"
          >
            {{ $t('service.professionals.save') }}
          </ion-button>
          <ion-toggle
            :key="repaint"
            :data-testid="`service-professionals-active-${row.id}`"
            label-placement="end"
            justify="start"
            :checked="row.is_active"
            @ion-change="setActive(row, $event.detail.checked)"
          >
            {{ $t('service.professionals.active') }}
          </ion-toggle>
          <ion-button
            :data-testid="`service-professionals-remove-${row.id}`"
            size="small"
            fill="clear"
            color="danger"
            @click="act(() => remove.run({ id: row.id }), () => remove.error.value)"
          >
            {{ $t('service.professionals.remove') }}
          </ion-button>
        </div>
      </li>
    </ul>
    <div
      v-if="canChange"
      class="service-professionals__add"
    >
      <Combo
        testid="service-professionals-member"
        :model-value="newcomer.member"
        :search="searchPeople"
        :label="t('service.professionals.add')"
        :error-text="asksWho ? t('service.professionals.whom') : undefined"
        @update:model-value="newcomer = { ...newcomer, member: $event }"
      />
      <DecimalInput
        whole
        testid="service-professionals-minutes"
        :model-value="newcomer.minutes"
        :label="$t('service.professionals.minutes')"
        v-bind="refusalOf(NEWCOMER, 'custom_duration')"
        @update:model-value="newcomer = { ...newcomer, minutes: $event }"
      />
      <MoneyInput
        v-model="newcomer.price"
        testid="service-professionals-price"
        :money="money"
        :label="money ? t('service.professionals.priceIn', { currency: money.currency }) : t('service.professionals.price')"
        v-bind="refusalOf(NEWCOMER, 'custom_price')"
      />
      <ion-button
        data-testid="service-professionals-assign"
        :disabled="!money || !newcomer.member || saving"
        @click="addPerson"
      >
        {{ $t('service.professionals.assign') }}
      </ion-button>
    </div>
  </section>
</template>

<style scoped>
.service-professionals {
  display: grid;
  gap: 10px;
  margin-top: 8px;
}
.service-professionals__title {
  margin: 8px 0 0;
  font-size: 1rem;
  font-weight: 600;
}
.service-professionals__empty {
  margin: 0;
  color: var(--ion-color-medium-shade, #5f5f5f);
}
.service-professionals__list {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.service-professionals__row {
  display: grid;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--ion-border-color, #e5e3dd);
  border-radius: 10px;
}
.service-professionals__who {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.service-professionals__star {
  margin: 0;
  --padding-start: 4px;
  --padding-end: 4px;
}
/* The same box as the star of the button, so the names line up whichever one a row has. */
.service-professionals__star-icon {
  box-sizing: content-box;
  padding: 0 4px;
  font-size: 1.25rem;
  color: var(--ion-color-medium, #636469);
}
.service-professionals__star-icon--on {
  color: var(--ion-color-primary, #0091ce);
}
.service-professionals__own {
  color: var(--ion-color-medium-shade, #5f5f5f);
}
/* Wide enough for «Minutes (optional)» to read whole; whoever is being added gets a row of their own. */
.service-professionals__edit,
.service-professionals__add {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
  align-items: center;
  gap: 8px;
}
.service-professionals__add > :first-child {
  grid-column: 1 / -1;
}
/* A field saying why it was refused grows by its reason: the field beside it stays level with it, at the top. */
.service-professionals__edit > ion-input,
.service-professionals__add > ion-input {
  align-self: start;
}
</style>

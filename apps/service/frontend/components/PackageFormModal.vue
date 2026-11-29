<script setup lang="ts">
// SERVICE-F12, F13: the old packages panel as a dialog. «New package» asks for Name, Discount type
// (Percentage or Fixed amount) and its value, Closed price (an amount off and the closed price in the business's
// currency, «Closed price (PLN)», with its decimals; service-business-currency), Validity (days) and Uses, each with the old
// help, and «Services included»: a row per offered service (searched) with its Sessions, «Remove line»
// and «Add service». «Create package» needs a name and a line, and waits in grey until the business has answered its
// money (the closed price and the amount off are read in it; hub#921), saying so with «Retry» if that read fails
// (hub#938). «Editing package — {name}» changes
// everything but the lines (shown, fixed) and sends only what changed; an emptied closed price,
// validity or uses removes it (null). Refusals stay in the dialog, under their field.
import { Combo, type ComboOption, FormModal, InlineFeedback, MoneyInput, moneyFieldText, parseMoney } from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { IonButton, IonInput, IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useGroupChange } from '../../../../base/frontend/lib/group-change';
import { useUnsavedForm } from '../../../../base/frontend/lib/unsaved-changes';

import BusinessMoneyError from '../../../../base/frontend/components/BusinessMoneyError.vue';
import FieldGroup from '../../../../base/frontend/components/FieldGroup.vue';
import { useLocale, useT } from '../composables/useT';
import { type Money, percentFieldText, readPercentBp, useBusinessMoney } from '../lib/format';
import { searchServices } from '../lib/pickers';
import type { DiscountType, PackageIn, PackageOut, PackagePatchIn } from '../operations/packages';

const props = defineProps<{
  /** The package being edited; `null` = «New package». */
  pkg: PackageOut | null;
}>();
const open = defineModel<boolean>('open', { default: false });

const canDismiss = useUnsavedForm('service-package-form', () => open.value ? comparable(form.value) : original.value, () => original.value);

interface Line {
  key: number;
  service: ComboOption | null;
  sessions: string;
}

interface Form {
  name: string;
  discountType: DiscountType;
  percent: string;
  amount: string;
  fixedPrice: string;
  validity: string;
  uses: string;
  lines: Line[];
}

const t = useT();
const locale = useLocale();
const client = useLiveClient();
const money = useBusinessMoney();
const searchOffered = computed(() => searchServices(client, locale.value, money.value));
const creation = useCommand('service.package.create');
const update = useCommand('service.package.update');
const pending = computed(() => creation.pending.value || update.pending.value);
const error = computed(() => (props.pkg ? update.error.value : creation.error.value));
const title = computed(() => (props.pkg ? t('service.packages.form.titleEdit', { name: props.pkg.name }) : t('service.packages.form.titleNew')));

let lineKey = 0;
const newLine = (): Line => ({ key: ++lineKey, service: null, sessions: '1' });

/** The money fields of `current` in the decimals of `currency` («90.00» in euros or unknown, «9000» in yen). */
function moneyFields(current: PackageOut, currency: Money | undefined): Pick<Form, 'amount' | 'fixedPrice'> {
  return {
    amount: current.discount_amount ? moneyFieldText(current.discount_amount, locale.value, currency) : '',
    fixedPrice: moneyFieldText(current.fixed_price, locale.value, currency),
  };
}

function fromPackage(current: PackageOut | null): Form {
  if (!current) {
    return { name: '', discountType: 'percentage', percent: '', amount: '', fixedPrice: '', validity: '', uses: '', lines: [newLine()] };
  }
  return {
    name: current.name,
    discountType: current.discount_type,
    percent: current.discount_percent_bp ? percentFieldText(current.discount_percent_bp, locale.value) : '',
    ...moneyFields(current, money.value),
    validity: current.validity_days === null ? '' : String(current.validity_days),
    uses: current.max_uses === null ? '' : String(current.max_uses),
    lines: [],
  };
}

function comparable(current: Form) {
  return { ...current, lines: current.lines.map(({ service, sessions }) => ({ service, sessions })) };
}

const form = ref<Form>(fromPackage(null));
const original = computed(() => comparable(fromPackage(props.pkg)));
const tried = ref(false);

watch(
  () => [open.value, props.pkg?.id] as const,
  ([isOpen]) => {
    if (!isOpen) return;
    form.value = fromPackage(props.pkg);
    tried.value = false;
    creation.error.value = null;
    update.error.value = null;
  },
  { immediate: true },
);

// The business answers (or its currency changes) with the dialog open: an amount the person has not touched is
// rewritten from the package with the currency's decimals («90.00» → «9000» in yen); what they typed stays as
// typed, read in the new currency when they save (the field says so when it cannot be).
watch(money, (now, before) => {
  if (!open.value || !props.pkg) return;
  const was = moneyFields(props.pkg, before);
  const next = moneyFields(props.pkg, now);
  form.value = {
    ...form.value,
    amount: form.value.amount === was.amount ? next.amount : form.value.amount,
    fixedPrice: form.value.fixedPrice === was.fixedPrice ? next.fixedPrice : form.value.fixedPrice,
  };
});

const completeLines = computed(() => form.value.lines.filter((line) => line.service));
/** The lines of the last create, in the order they were sent: a 422 names them by that position. */
const sentKeys = ref<number[]>([]);
/** The field of the server's refusal for `line` (`items.<sent position>.<field>`). */
const lineField = (line: Line, field: string): string => `items.${sentKeys.value.indexOf(line.key)}.${field}`;
const percentBp = computed(() => readPercentBp(form.value.percent));
const percentError = computed(() =>
  form.value.discountType === 'percentage' && tried.value && percentBp.value === null ? t('service.packages.form.percentInvalid') : undefined,
);

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });
/** A whole number as the server takes it, or null when empty; anything else as typed, for the server to refuse. */
const wholeOrNull = (value: string): number | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return /^\d+$/.test(trimmed) ? Number(trimmed) : (trimmed as unknown as number);
};
/** Minor units of a money field (empty = none); `undefined` when it is not an amount (the field says why). */
const minor = (value: string, currency: Money): number | null | undefined => {
  const read = parseMoney(value, { money: currency });
  return read.ok ? read.cents : undefined;
};

/** The server refuses the lines as a whole too (a service twice), on a line under them: a change to them takes it away. */
const linesChanged = useGroupChange('itemsGroup');

function setLines(lines: Line[]): void {
  form.value = { ...form.value, lines };
  linesChanged();
}

function setLine(index: number, part: Partial<Line>): void {
  setLines(form.value.lines.map((line, i) => (i === index ? { ...line, ...part } : line)));
}

/** The money (in the business's `currency`) and discount of the form, or `null` when something typed is not an amount
 *  (it says so). */
function amounts(currency: Money) {
  const f = form.value;
  const fixedPrice = minor(f.fixedPrice, currency);
  const amount = minor(f.amount, currency);
  if (fixedPrice === undefined || amount === undefined || (f.discountType === 'percentage' && percentBp.value === null)) return null;
  return { fixedPrice, amount: amount ?? 0, percent: percentBp.value ?? 0 };
}

function patch(current: PackageOut, read: NonNullable<ReturnType<typeof amounts>>): PackagePatchIn {
  const f = form.value;
  const out: PackagePatchIn = { id: current.id };
  if (f.name.trim() !== current.name) out.name = f.name.trim();
  if (f.discountType !== current.discount_type) out.discount_type = f.discountType;
  if (f.discountType === 'percentage' && read.percent !== current.discount_percent_bp) out.discount_percent_bp = read.percent;
  if (f.discountType === 'fixed' && read.amount !== current.discount_amount) out.discount_amount = read.amount;
  if (read.fixedPrice !== current.fixed_price) out.fixed_price = read.fixedPrice;
  const validity = wholeOrNull(f.validity);
  if (validity !== current.validity_days) out.validity_days = validity;
  const uses = wholeOrNull(f.uses);
  if (uses !== current.max_uses) out.max_uses = uses;
  return out;
}

function creationBody(read: NonNullable<ReturnType<typeof amounts>>): PackageIn {
  const f = form.value;
  return {
    name: f.name.trim(),
    discount_type: f.discountType,
    ...(f.discountType === 'percentage' ? { discount_percent_bp: read.percent } : { discount_amount: read.amount }),
    fixed_price: read.fixedPrice,
    validity_days: wholeOrNull(f.validity),
    max_uses: wholeOrNull(f.uses),
    items: completeLines.value.map((line) => ({ service_id: line.service!.id, sessions: wholeOrNull(line.sessions) ?? 1 })),
  };
}

async function save(): Promise<void> {
  // No amount is read before the business answers its money: «1500» would be read with two decimals, whatever its
  // currency counts (in yen, 150000; hub#921). Nor judged: the attempt counts only once the money is known, or the
  // fields would call «¥1500» not an amount while the window waits.
  const currency = money.value;
  if (!currency) return;
  tried.value = true;
  const read = amounts(currency);
  if (!read) return;
  try {
    if (props.pkg) await update.run(patch(props.pkg, read));
    else {
      sentKeys.value = completeLines.value.map((line) => line.key);
      await creation.run(creationBody(read));
    }
  } catch {
    return; // The dialog paints the error; what was typed stays.
  }
  open.value = false;
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="service-package-form"
    :title="title"
    :submit-label="pkg ? $t('service.packages.form.save') : $t('service.packages.form.create')"
    :pending="pending"
    :error="error"
    :submit-disabled="!money || !form.name.trim() || (!pkg && completeLines.length === 0)"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div
        class="service-package-form"
      >
        <BusinessMoneyError />
        <ion-input
          data-testid="service-package-form-name"
          name="name"
          :value="form.name"
          :label="$t('service.packages.form.name')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="200"
          :error-text="fieldErrors.name"
          :class="invalid(fieldErrors.name)"
          @ion-input="form = { ...form, name: text($event.detail.value) }"
        />
        <ion-select
          data-testid="service-package-form-discount_type"
          :value="form.discountType"
          :label="$t('service.packages.form.discountType')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          @ion-change="form = { ...form, discountType: $event.detail.value === 'fixed' ? 'fixed' : 'percentage' }"
        >
          <ion-select-option value="percentage">
            {{ $t('service.packages.form.percentage') }}
          </ion-select-option>
          <ion-select-option value="fixed">
            {{ $t('service.packages.form.fixed') }}
          </ion-select-option>
        </ion-select>
        <ion-input
          v-if="form.discountType === 'percentage'"
          data-testid="service-package-form-discount_percent"
          name="discount_percent_bp"
          type="text"
          inputmode="decimal"
          :value="form.percent"
          :label="$t('service.packages.form.discountPercent')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :error-text="percentError || fieldErrors.discount_percent_bp"
          :class="invalid(percentError || fieldErrors.discount_percent_bp)"
          @ion-input="form = { ...form, percent: text($event.detail.value) }"
        />
        <MoneyInput
          v-else
          testid="service-package-form-discount_amount"
          name="discount_amount"
          :model-value="form.amount"
          :money="money"
          :label="money ? t('service.packages.form.discountAmountIn', { currency: money.currency }) : t('service.packages.form.discountAmount')"
          :error-text="fieldErrors.discount_amount"
          :show-error="tried"
          @update:model-value="form = { ...form, amount: $event }"
        />
        <MoneyInput
          testid="service-package-form-fixed_price"
          name="fixed_price"
          :model-value="form.fixedPrice"
          :money="money"
          :label="money ? t('service.packages.form.fixedPriceIn', { currency: money.currency }) : t('service.packages.form.fixedPrice')"
          :helper-text="t('service.packages.form.fixedPriceHelp')"
          :error-text="fieldErrors.fixed_price"
          :show-error="tried"
          @update:model-value="form = { ...form, fixedPrice: $event }"
        />
        <ion-input
          data-testid="service-package-form-validity_days"
          name="validity_days"
          type="number"
          inputmode="numeric"
          min="1"
          :value="form.validity"
          :label="$t('service.packages.form.validity')"
          :helper-text="$t('service.packages.form.validityHelp')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :error-text="fieldErrors.validity_days"
          :class="invalid(fieldErrors.validity_days)"
          @ion-input="form = { ...form, validity: text($event.detail.value) }"
        />
        <ion-input
          data-testid="service-package-form-max_uses"
          name="max_uses"
          type="number"
          inputmode="numeric"
          min="1"
          :value="form.uses"
          :label="$t('service.packages.form.uses')"
          :helper-text="$t('service.packages.form.usesHelp')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :error-text="fieldErrors.max_uses"
          :class="invalid(fieldErrors.max_uses)"
          @ion-input="form = { ...form, uses: text($event.detail.value) }"
        />
        <h3 class="service-package-form__lines-title">
          {{ $t('service.packages.form.lines') }}
        </h3>
        <template v-if="pkg">
          <p
            class="service-package-form__hint"
            data-testid="service-package-form-lines-fixed"
          >
            {{ $t('service.packages.form.linesFixed') }}
          </p>
          <ul
            class="service-package-form__fixed"
            data-testid="service-package-form-lines"
          >
            <li
              v-for="item in pkg.items"
              :key="item.id"
            >
              {{ item.service_name }} × {{ item.sessions }}
            </li>
          </ul>
        </template>
        <FieldGroup
          v-else
          ref="itemsGroup"
          name="items"
          class="service-package-form__lines"
          :aria-label="$t('service.packages.form.lines')"
        >
          <div
            v-for="(line, index) in form.lines"
            :key="line.key"
            class="service-package-form__line"
          >
            <Combo
              :testid="`service-package-form-line-service-${index}`"
              :name="lineField(line, 'service_id')"
              :model-value="line.service"
              :search="searchOffered"
              :label="t('service.packages.form.service')"
              :error-text="fieldErrors[lineField(line, 'service_id')]"
              @update:model-value="setLine(index, { service: $event })"
            />
            <ion-input
              :data-testid="`service-package-form-line-sessions-${index}`"
              :name="lineField(line, 'sessions')"
              type="number"
              inputmode="numeric"
              min="1"
              :value="line.sessions"
              :label="$t('service.packages.form.sessions')"
              label-placement="floating"
              fill="outline"
              mode="md"
              :error-text="fieldErrors[lineField(line, 'sessions')]"
              @ion-input="setLine(index, { sessions: text($event.detail.value) })"
            />
            <ion-button
              :data-testid="`service-package-form-remove-line-${index}`"
              fill="clear"
              size="small"
              @click="setLines(form.lines.filter((_, i) => i !== index))"
            >
              {{ $t('service.packages.form.removeLine') }}
            </ion-button>
          </div>
          <ion-button
            data-testid="service-package-form-add-line"
            fill="outline"
            size="small"
            @click="setLines([...form.lines, newLine()])"
          >
            {{ $t('service.packages.form.addLine') }}
          </ion-button>
          <InlineFeedback
            v-if="completeLines.length === 0 || fieldErrors.items"
            tone="warning"
            data-testid="service-package-form-no-lines"
          >
            {{ fieldErrors.items || t('service.packages.form.noLines') }}
          </InlineFeedback>
        </FieldGroup>
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.service-package-form {
  display: grid;
  gap: 14px;
}
.service-package-form__lines-title {
  margin: 4px 0 0;
  font-size: 1rem;
  font-weight: 600;
}
.service-package-form__hint {
  margin: 0;
  color: var(--ion-color-medium-shade, #5f5f5f);
}
.service-package-form__fixed {
  margin: 0;
  padding-left: 1.2rem;
}
/* The lines, with «Add service» and what is said of them, spaced as the rest of the form; a group, not a box. */
.service-package-form__lines {
  display: grid;
  gap: 14px;
}
/* Each line: its service on a row of its own, so the name reads whole in the dialog's width; its Sessions
   and «Remove line» below. */
.service-package-form__line {
  display: grid;
  grid-template-columns: minmax(6rem, 1fr) auto;
  align-items: center;
  gap: 8px;
}
.service-package-form__line > :first-child {
  grid-column: 1 / -1;
}
</style>

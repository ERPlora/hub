<script setup lang="ts">
// PRICING-F10, F11: «New discount rule» asks for Code and Name, the Type with its value (Percent; Amount
// per unit, typed as a person does; Buy and Free units; or up to 10 tiers «from quantity, percent»), what
// it Applies to (Everything, All products, All services, or one category, product or service searched in
// Inventory or Services; one service only while Services is on and the person reads its services), and Customer
// group (empty = every customer), Minimum quantity, From, Until and Priority (100). A row's Edit opens «Editing
// rule — {name}» and «Save» sends only what changed: a new type with its value, a new scope with its target (the
// server empties the old ones). Refusals stay in the dialog, under their field. The amount, and the catalog prices beside the products and services, are in
// the business's currency (its country's; a dash until it answers, and then an untouched amount takes its
// decimals). «Create» and «Save» wait in grey until the business has answered its money (the amount is read in it;
// hub#921); if that read fails, the dialog says so with «Retry» (hub#938).
import { Combo, type ComboOption, DateField, DecimalInput, FormModal, missingOf, moneyFieldText, MoneyInput, parseMoney, serverWhole } from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { IonButton, IonInput, IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import BusinessMoneyError from '../../../../base/frontend/components/BusinessMoneyError.vue';
import { withoutRow, withRow } from '../../../../base/frontend/lib/form-rows';
import { useGroupChange } from '../../../../base/frontend/lib/group-change';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import { useAppOn } from '../../../../base/frontend/lib/use-app-on';
import { useLocale, useT } from '../composables/useT';
import { useBusinessMoney } from '../lib/format';
import { type Money, quantityFieldText, readDecimal, sentQuantity } from '../lib/format';
import { searchCategories, searchGroups, searchProducts, searchServices } from '../lib/pickers';
import { groupName } from '../lib/rules';
import type { RuleType } from '../operations/fields';
import type { RuleIn, RuleOut, RuleScope } from '../operations/rules';

const TYPES: readonly RuleType[] = ['percent', 'fixed', 'buy_x_get_y', 'tiered'];
const SCOPES: readonly RuleScope[] = ['all', 'products', 'services', 'category', 'product', 'service'];
/** The scopes that name one target, and the field of its id. */
const TARGETS: Partial<Record<RuleScope, 'category_id' | 'product_id' | 'service_id'>> = {
  category: 'category_id',
  product: 'product_id',
  service: 'service_id',
};
const MAX_TIERS = 10;

const props = withDefaults(defineProps<{ rule?: RuleOut | null }>(), { rule: null });
const open = defineModel<boolean>('open', { default: false });

interface TierForm {
  min: string;
  percent: string;
}

interface Form {
  code: string;
  name: string;
  type: RuleType;
  percent: string;
  amount: string;
  buy: string;
  get: string;
  tiers: TierForm[];
  scope: RuleScope;
  target: ComboOption | null;
  group: ComboOption | null;
  minQuantity: string;
  validFrom: string;
  validUntil: string;
  priority: string;
}

const t = useT();
const locale = useLocale();
const client = useLiveClient();
const money = useBusinessMoney();
const searchGroup = searchGroups(client);
const servicesOn = useAppOn('service', 'service.view_service');
/** A rule already made for one service keeps its scope on show when edited without Services. */
const scopes = computed(() => SCOPES.filter((scope) => scope !== 'service' || servicesOn.value || form.value.scope === 'service'));
const searchTarget = computed(() => {
  if (form.value.scope === 'category') return searchCategories(client);
  if (form.value.scope === 'product') return searchProducts(client, locale.value, money.value);
  return searchServices(client, locale.value, money.value);
});
const creation = useCommand('pricing.rule.create');
const update = useCommand('pricing.rule.update');
const pending = computed(() => creation.pending.value || update.pending.value);
const error = computed(() => (props.rule ? update.error.value : creation.error.value));
const title = computed(() => (props.rule ? t('pricing.rules.form.titleEdit', { name: props.rule.name }) : t('pricing.rules.form.titleNew')));
/** The window's head: its title, its button and, for a rule that exists, «Copy link» to its address and the whole screen on a phone. */
const head = computed(
  () =>
    ({
      title: title.value,
      submitLabel: t(props.rule ? 'pricing.rules.form.save' : 'pricing.rules.form.create'),
      copyLink: !!props.rule,
      phoneLayout: props.rule ? 'fullscreen' : 'sheet',
      ranges: [['valid_from', 'valid_until']],
    }) as const,
);

const decimalText = (value: string | null): string => (value === null ? '' : quantityFieldText(value, locale.value));

function blank(): Form {
  return {
    code: '',
    name: '',
    type: 'percent',
    percent: '',
    amount: '',
    buy: '',
    get: '',
    tiers: [{ min: '', percent: '' }],
    scope: 'all',
    target: null,
    group: null,
    minQuantity: '',
    validFrom: '',
    validUntil: '',
    priority: '100',
  };
}

function fromRule(rule: RuleOut): Form {
  const names: Partial<Record<RuleScope, [string | null, string | null]>> = {
    category: [rule.category_id, rule.category_name],
    product: [rule.product_id, rule.product_name],
    service: [rule.service_id, rule.service_name],
  };
  const [targetId, targetName] = names[rule.applies_to] ?? [null, null];
  return {
    code: rule.code,
    name: rule.name,
    type: rule.rule_type,
    percent: decimalText(rule.percent),
    amount: rule.amount === null ? '' : moneyFieldText(rule.amount, locale.value, money.value),
    buy: rule.buy_quantity === null ? '' : String(rule.buy_quantity),
    get: rule.get_quantity === null ? '' : String(rule.get_quantity),
    tiers: rule.tiers.length
      ? rule.tiers.map((tier) => ({ min: decimalText(tier.min_quantity), percent: decimalText(tier.percent) }))
      : [{ min: '', percent: '' }],
    scope: rule.applies_to,
    target: targetId ? { id: targetId, label: targetName ?? t('pricing.none') } : null,
    group: rule.customer_group_id ? { id: rule.customer_group_id, label: groupName(rule.customer_group_id, rule.customer_group_name, t) } : null,
    minQuantity: decimalText(rule.min_quantity),
    validFrom: rule.valid_from ?? '',
    validUntil: rule.valid_until ?? '',
    priority: String(rule.priority),
  };
}

const form = ref<Form>(blank());
const tried = ref(false);

watch(
  () => [open.value, props.rule?.id] as const,
  ([isOpen]) => {
    if (!isOpen) return;
    form.value = props.rule ? fromRule(props.rule) : blank();
    tried.value = false;
    creation.error.value = null;
    update.error.value = null;
  },
  { immediate: true },
);

// The business answers (or its currency changes) with the form open: an amount per unit the person has not touched
// is rewritten from the rule with the currency's decimals («1.50» → «150» in yen); what they typed stays as typed,
// read in the new currency when they save (the field says so when it cannot be).
watch(money, (now, before) => {
  if (!open.value) return;
  const amount = props.rule?.amount ?? null;
  if (form.value.amount !== moneyFieldText(amount, locale.value, before)) return;
  form.value = { ...form.value, amount: moneyFieldText(amount, locale.value, now) };
});

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });
/** A percent as the server reads it; as typed when unreadable (the server says why under its field). */
const percent = (value: string): string => readDecimal(value, 2) ?? value.trim();
/** A quantity as the server reads it; `save` sends none that reads two ways. */
const quantity = (value: string): string => sentQuantity(value, locale.value) ?? value.trim();
const readsTwoWays = (value: string): boolean => sentQuantity(value, locale.value) === null;
const inDoubt = (f: Form): boolean => readsTwoWays(f.minQuantity) || (f.type === 'tiered' && f.tiers.some((tier) => readsTwoWays(tier.min)));
/** A whole number as the server reads it; as typed when it is not one (the server says why). */
const whole = (value: string): number => (serverWhole(value) ?? value.trim()) as number;
const day = (value: string): string | null => value.trim() || null;
/** Minor units of an amount in the business's `currency`; `null` when it is not one (the field says why). */
const cents = (value: string, currency: Money): number | null => {
  const read = parseMoney(value, { money: currency });
  return read.ok ? read.cents : null;
};

/** The value(s) of the form's type, as the server takes them (an amount in the business's `currency`). */
function valueOf(f: Form, currency: Money): Partial<RuleIn> {
  if (f.type === 'percent') return { percent: percent(f.percent) };
  if (f.type === 'fixed') return { amount: cents(f.amount, currency) ?? 0 };
  if (f.type === 'buy_x_get_y') return { buy_quantity: whole(f.buy), get_quantity: whole(f.get) };
  return { tiers: f.tiers.map((tier) => ({ min_quantity: quantity(tier.min), percent: percent(tier.percent) })) };
}

/** The whole rule the form says, as the create takes it (its amount in the business's `currency`). */
function body(f: Form, currency: Money): RuleIn {
  const target = TARGETS[f.scope];
  return {
    code: f.code.trim(),
    name: f.name.trim(),
    rule_type: f.type,
    ...valueOf(f, currency),
    applies_to: f.scope,
    ...(target ? { [target]: f.target?.id ?? null } : {}),
    customer_group_id: f.group?.id ?? null,
    min_quantity: f.minQuantity.trim() ? quantity(f.minQuantity) : null,
    valid_from: day(f.validFrom),
    valid_until: day(f.validUntil),
    priority: whole(f.priority),
  };
}

/** The fields of the rule's type, as its window names them. */
function valuesOf(f: Form): Record<string, string> {
  if (f.type === 'percent') return { percent: f.percent };
  if (f.type === 'fixed') return { amount: f.amount };
  if (f.type === 'buy_x_get_y') return { buy_quantity: f.buy, get_quantity: f.get };
  return Object.fromEntries(f.tiers.flatMap((tier, i) => [[`tiers.${i}.min_quantity`, tier.min], [`tiers.${i}.percent`, tier.percent]]));
}
const missing = computed(() => {
  const f = form.value;
  const target = TARGETS[f.scope];
  return missingOf({ code: f.code, name: f.name, ...valuesOf(f), ...(target ? { [target]: f.target } : {}) });
});

function setScope(scope: RuleScope): void {
  if (scope !== form.value.scope) form.value = { ...form.value, scope, target: null };
}

/** The server refuses the tiers as a whole too (they must rise), on a line under them: a change to them takes it away. */
const tiersChanged = useGroupChange('tiersGroup');

function setTier(index: number, change: Partial<TierForm>): void {
  form.value = { ...form.value, tiers: form.value.tiers.map((tier, i) => (i === index ? { ...tier, ...change } : tier)) };
  tiersChanged();
}

function addTier(): void {
  form.value = { ...form.value, tiers: withRow(form.value.tiers, { min: '', percent: '' }) };
  tiersChanged();
}

function removeTier(index: number): void {
  form.value = { ...form.value, tiers: withoutRow(form.value.tiers, index) };
  tiersChanged();
}

/** Only the keys whose value the form changed (a new type brings its value, a new scope its target), its amounts in the
 *  business's `currency`. */
function patch(rule: RuleOut, currency: Money): Record<string, unknown> {
  const now = body(form.value, currency) as unknown as Record<string, unknown>;
  const before = body(fromRule(rule), currency) as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = { id: rule.id };
  for (const [key, value] of Object.entries(now)) {
    if (JSON.stringify(value) !== JSON.stringify(before[key])) out[key] = value;
  }
  return out;
}

async function save(): Promise<void> {
  // The attempt counts only once the business has answered its money: before that the amount is neither read nor
  // judged, or its field would call «¥1500» not an amount while the window waits (hub#921).
  const currency = money.value;
  if (!currency) return;
  tried.value = true;
  if (inDoubt(form.value)) return; // Its field says why.
  if (form.value.type === 'fixed' && cents(form.value.amount, currency) === null) return; // Its field says why.
  try {
    if (props.rule) await update.run(patch(props.rule, currency));
    else await creation.run(body(form.value, currency));
  } catch {
    return; // The dialog paints the error; what was typed stays.
  }
  open.value = false;
}

// An untouched amount follows the business's money when it answers after the window opened: that is no change.
const canDismiss = useUnsavedFormOnOpen(
  'pricing-rule-form',
  () => {
    const stored = moneyFieldText(props.rule?.amount ?? null, locale.value, money.value);
    return { ...form.value, amount: form.value.amount === stored ? null : form.value.amount };
  },
  open,
);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="pricing-rule-form"
    v-bind="head"
    :pending="pending"
    :error="error"
    :missing="missing"
    :submit-disabled="!money"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div class="pricing-form">
        <BusinessMoneyError />
        <div class="pricing-form__row">
          <ion-input
            data-testid="pricing-rule-form-code"
            name="code"
            :value="form.code"
            :label="$t('pricing.rules.form.code')"
            label-placement="floating"
            fill="outline"
            mode="md"
            :maxlength="50"
            :error-text="fieldErrors.code"
            :class="invalid(fieldErrors.code)"
            @ion-input="form = { ...form, code: text($event.detail.value) }"
          />
          <ion-input
            data-testid="pricing-rule-form-name"
            name="name"
            :value="form.name"
            :label="$t('pricing.rules.form.name')"
            label-placement="floating"
            fill="outline"
            mode="md"
            :maxlength="200"
            :error-text="fieldErrors.name"
            :class="invalid(fieldErrors.name)"
            @ion-input="form = { ...form, name: text($event.detail.value) }"
          />
        </div>
        <ion-select
          data-testid="pricing-rule-form-rule_type"
          name="rule_type"
          :value="form.type"
          :label="$t('pricing.rules.form.type')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          :error-text="fieldErrors.rule_type"
          @ion-change="form = { ...form, type: $event.detail.value as RuleType }"
        >
          <ion-select-option
            v-for="type in TYPES"
            :key="type"
            :value="type"
          >
            {{ t(`pricing.rules.type.${type}`) }}
          </ion-select-option>
        </ion-select>
        <ion-input
          v-if="form.type === 'percent'"
          data-testid="pricing-rule-form-percent"
          name="percent"
          inputmode="decimal"
          :value="form.percent"
          :label="$t('pricing.rules.form.percent')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :error-text="fieldErrors.percent"
          :class="invalid(fieldErrors.percent)"
          @ion-input="form = { ...form, percent: text($event.detail.value) }"
        />
        <MoneyInput
          v-else-if="form.type === 'fixed'"
          testid="pricing-rule-form-amount"
          name="amount"
          :model-value="form.amount"
          :money="money"
          :label="t('pricing.rules.form.amount')"
          :error-text="fieldErrors.amount"
          :show-error="tried"
          @update:model-value="form = { ...form, amount: $event }"
        />
        <div
          v-else-if="form.type === 'buy_x_get_y'"
          class="pricing-form__row"
        >
          <DecimalInput
            whole
            testid="pricing-rule-form-buy_quantity"
            name="buy_quantity"
            :model-value="form.buy"
            :label="$t('pricing.rules.form.buy')"
            :error-text="fieldErrors.buy_quantity"
            @update:model-value="form = { ...form, buy: $event }"
          />
          <DecimalInput
            whole
            testid="pricing-rule-form-get_quantity"
            name="get_quantity"
            :model-value="form.get"
            :label="$t('pricing.rules.form.get')"
            :error-text="fieldErrors.get_quantity"
            @update:model-value="form = { ...form, get: $event }"
          />
        </div>
        <fieldset
          v-else
          ref="tiersGroup"
          name="tiers"
          class="pricing-form__tiers"
          data-testid="pricing-rule-form-tiers"
        >
          <legend>{{ t('pricing.rules.form.tiers') }}</legend>
          <div
            v-for="(tier, index) in form.tiers"
            :key="index"
            class="pricing-form__tier"
          >
            <DecimalInput
              thousands
              :testid="`pricing-rule-form-tier-${index}-min_quantity`"
              :name="`tiers.${index}.min_quantity`"
              :model-value="tier.min"
              :label="$t('pricing.rules.form.tierFrom')"
              :error-text="fieldErrors[`tiers.${index}.min_quantity`]"
              :show-error="tried"
              @update:model-value="setTier(index, { min: $event })"
            />
            <ion-input
              :data-testid="`pricing-rule-form-tier-${index}-percent`"
              :name="`tiers.${index}.percent`"
              inputmode="decimal"
              :value="tier.percent"
              :label="$t('pricing.rules.form.tierPercent')"
              label-placement="floating"
              fill="outline"
              mode="md"
              :error-text="fieldErrors[`tiers.${index}.percent`]"
              :class="invalid(fieldErrors[`tiers.${index}.percent`])"
              @ion-input="setTier(index, { percent: text($event.detail.value) })"
            />
            <ion-button
              v-if="form.tiers.length > 1"
              :data-testid="`pricing-rule-form-tier-${index}-remove`"
              fill="clear"
              color="danger"
              @click="removeTier(index)"
            >
              {{ t('pricing.rules.form.removeTier') }}
            </ion-button>
          </div>
          <p
            v-if="fieldErrors.tiers"
            class="pricing-form__error"
          >
            {{ fieldErrors.tiers }}
          </p>
          <ion-button
            v-if="form.tiers.length < MAX_TIERS"
            data-testid="pricing-rule-form-add-tier"
            fill="outline"
            size="small"
            @click="addTier"
          >
            {{ t('pricing.rules.form.addTier') }}
          </ion-button>
        </fieldset>
        <ion-select
          data-testid="pricing-rule-form-applies_to"
          name="applies_to"
          :value="form.scope"
          :label="$t('pricing.rules.form.appliesTo')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          :error-text="fieldErrors.applies_to"
          @ion-change="setScope($event.detail.value as RuleScope)"
        >
          <ion-select-option
            v-for="scope in scopes"
            :key="scope"
            :value="scope"
          >
            {{ t(`pricing.rules.scope.${scope}`) }}
          </ion-select-option>
        </ion-select>
        <Combo
          v-if="TARGETS[form.scope]"
          :key="form.scope"
          testid="pricing-rule-form-target"
          :name="TARGETS[form.scope]"
          :model-value="form.target"
          :search="searchTarget"
          :label="t(`pricing.rules.form.${form.scope}`)"
          :clearable="false"
          :error-text="fieldErrors[form.scope] || fieldErrors[`${form.scope}_id`]"
          @update:model-value="form = { ...form, target: $event }"
        />
        <Combo
          testid="pricing-rule-form-group"
          name="customer_group_id"
          :model-value="form.group"
          :search="searchGroup"
          :label="t('pricing.rules.form.group')"
          :placeholder="t('pricing.rules.form.everybody')"
          clearable
          :error-text="fieldErrors.customer_group_id || fieldErrors.customer_group"
          @update:model-value="form = { ...form, group: $event }"
        />
        <div class="pricing-form__row">
          <DecimalInput
            thousands
            testid="pricing-rule-form-min_quantity"
            name="min_quantity"
            :model-value="form.minQuantity"
            :label="$t('pricing.rules.form.minQuantity')"
            :helper-text="$t('pricing.rules.form.unitsHelper')"
            :error-text="fieldErrors.min_quantity"
            :show-error="tried"
            @update:model-value="form = { ...form, minQuantity: $event }"
          />
          <DecimalInput
            whole
            testid="pricing-rule-form-priority"
            name="priority"
            :model-value="form.priority"
            :label="$t('pricing.rules.form.priority')"
            :helper-text="$t('pricing.rules.form.priorityHelper')"
            :error-text="fieldErrors.priority"
            @update:model-value="form = { ...form, priority: $event }"
          />
        </div>
        <div class="pricing-form__row">
          <DateField
            testid="pricing-rule-form-valid_from"
            name="valid_from"
            :model-value="form.validFrom"
            :label="$t('pricing.rules.form.validFrom')"
            :error-text="fieldErrors.valid_from"
            @update:model-value="form = { ...form, validFrom: $event }"
          />
          <DateField
            testid="pricing-rule-form-valid_until"
            name="valid_until"
            :model-value="form.validUntil"
            :label="$t('pricing.rules.form.validUntil')"
            :error-text="fieldErrors.valid_until"
            @update:model-value="form = { ...form, validUntil: $event }"
          />
        </div>
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.pricing-form {
  display: grid;
  gap: 14px;
}
.pricing-form__row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
  gap: 14px;
}
.pricing-form__tiers {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 10px 12px 12px;
  border: 1px solid var(--ion-border-color, #e7e2d6);
  border-radius: 8px;
}
.pricing-form__tiers legend {
  padding: 0 4px;
  font-size: 0.85rem;
  color: var(--ion-color-medium, #5c594f);
}
.pricing-form__tier {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr));
  gap: 10px;
  align-items: start;
}
.pricing-form__error {
  margin: 0;
  font-size: 0.8rem;
  color: var(--ion-color-danger, #c5000f);
}
</style>

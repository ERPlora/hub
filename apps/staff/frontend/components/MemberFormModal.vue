<script setup lang="ts">
// STAFF-F01, F02, F03, F21 — the record of a staff member, the old side panel as a dialog: «New» (no
// `member`) or «Edit · {name}». Fields in the old order; Status only when editing; the pay (Hourly
// rate, Commission, HR notes) only for whoever may see it (MemberPayFields), and the business's own fields at the end. Role and Hub user are Combo fields that search
// the server (a business may have more than the 100 rows it gives at once): the active roles and the
// accounts with access to this business (`staff.account.list`, not a live query), with «No role» and
// «No Hub access» first, as in the old select: the way to empty them. Editing reads the
// whole record and its pay when it opens (the row has not everything) and sends only what changed.
// The server judges: its 422 goes under each field, a 409 on top; the dialog keeps what was typed. When its answer to
// a new record is lost, the dialog says so, and saving again is the same attempt, which adds nobody twice.
// The hourly rate is typed in the business's currency (its country's, with the decimals the server counts:
// staff-business-currency), its symbol at the end of the field; until the business answers, two decimals and no
// symbol, and Save waits in grey (the rate is read in its money; hub#921); if that read fails, the dialog says so with «Retry»
// (hub#938). If it answers with the dialog open, the rate
// as loaded is rewritten in its decimals and what was typed is read in it when saving.
import { Combo, type ComboOption, DateField, FormModal, InlineFeedback, missingOf } from '@erplora/ui/components';
import { ApiError, useCommand, useLiveClient } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { IonInput, IonSelect, IonSelectOption, IonText, IonTextarea, IonToggle } from '@ionic/vue';
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue';

import { useAttemptedWrite } from '../../../../base/frontend/lib/attempted-write';
import { useCustomFieldsForm } from '../../../../base/frontend/lib/custom-fields-form';
import { keepTouched, useUnsavedForm } from '../../../../base/frontend/lib/unsaved-changes';

import BusinessMoneyError from '../../../../base/frontend/components/BusinessMoneyError.vue';
import CustomFieldsForm from '../../../../base/frontend/components/CustomFieldsForm.vue';
import type { CustomFieldValueOut } from '../../../../base/frontend/operations/custom_fields';
import { useLocale, useT } from '../composables/useT';
import { MEMBER_STATUSES } from '../lib/enums';
import { currencySymbol, moneyText, useBusinessMoney } from '../lib/format';
import { blankMemberForm, createPayload, formFromRecord, formFromRow, type MemberForm, patchPayload } from '../lib/memberForm';
import { accountName, accountSearch, asCombo, roleSearch } from '../lib/pickers';
import type { MemberDetailOut, MemberRowOut } from '../../../../frontend/generated/operation-types/staff';
import MemberPayFields from './MemberPayFields.vue';

const props = withDefaults(
  defineProps<{
    /** The row being edited; `null` = «New». */
    member: MemberRowOut | MemberDetailOut | null;
    /** The record is open at its own address: «Copy link», and the whole screen on a phone. */
    copyLink?: boolean;
    /** The business's own fields, with what the row says of them: none for whoever does not manage the records. */
    customFields?: readonly CustomFieldValueOut[];
  }>(),
  { customFields: () => [] },
);

const open = defineModel<boolean>('open', { default: false });

/** The business's own fields as the record, once read, says them. */
const recordFields = shallowRef<readonly CustomFieldValueOut[] | null>(null);
const customFields = computed(() => recordFields.value ?? props.customFields);
const own = useCustomFieldsForm(() => customFields.value);
const ownFields = useTemplateRef<InstanceType<typeof CustomFieldsForm>>('ownFields');

const canDismiss = useUnsavedForm(
  'staff-member-form',
  () => [open.value ? form.value : original.value, open.value && own.changed.value && own.values.value],
  () => [original.value, false],
);

const t = useT();
const locale = useLocale();
const session = useSession();
const client = useLiveClient();
const money = useBusinessMoney();
/** What the end of the Hourly rate field says: the business's currency symbol, nothing until it answers. */
const symbol = computed(() => currencySymbol(locale.value, money.value));

const canPay = computed(() => session.can('staff.view_compensation'));
const editing = computed(() => props.member !== null);

const form = ref<MemberForm>(blankMemberForm());
/** The form as it was loaded: «Edit» sends only what differs from it. */
const original = shallowRef<MemberForm>(blankMemberForm());
/** The names of the chosen role and Hub user (the record gives ids). */
const roleLabel = ref('');
const userLabel = ref('');
const loading = ref(false);
const loadError = ref('');

const creation = useAttemptedWrite('staff.member.create', 'staff-member', () => t('staff.members.form.unknown'));
const update = useCommand('staff.member.update');
const pending = computed(() => creation.pending.value || update.pending.value);
const error = computed(() => (editing.value ? update.error.value : creation.error.value));

const title = computed(() =>
  props.member ? t('staff.members.form.titleEdit', { name: props.member.full_name }) : t('staff.members.form.titleNew'),
);

/** Each opening retires the reads of the previous one: a late answer never lands on another record. */
let opening = 0;
/** The hourly rate the record was loaded with, in minor units (`null`: none loaded). */
let loadedRate: number | null = null;

const findRoles = asCombo(roleSearch(client, { activeOnly: true, by: 'id' }), () => t('staff.members.form.roleNone'));
const findAccounts = asCombo(accountSearch(client), () => t('staff.members.form.hubUserNone'));
/** What the Role and Hub user fields show: the choice, or its «none». */
const roleChoice = computed<ComboOption>(() =>
  form.value.role_id ? { id: form.value.role_id, label: roleLabel.value } : { id: '', label: t('staff.members.form.roleNone') },
);
const userChoice = computed<ComboOption>(() =>
  form.value.user_id ? { id: form.value.user_id, label: userLabel.value } : { id: '', label: t('staff.members.form.hubUserNone') },
);

/** The name of the account the record hangs from; «No access to this business» when it is not among
 *  the active accounts of this business any more (deactivated, or its access withdrawn). */
async function nameAccount(userId: string, ticket: number): Promise<void> {
  const gone = t('staff.members.form.hubUserGone');
  try {
    const name = await accountName(client, userId);
    if (ticket === opening) userLabel.value = name;
  } catch {
    if (ticket === opening) userLabel.value = gone;
  }
}

async function loadRecord(member: MemberRowOut | MemberDetailOut, ticket: number): Promise<void> {
  loading.value = true;
  try {
    const [record, pay] = await Promise.all([
      client.api.call('staff.member.detail', { id: member.id }),
      canPay.value ? client.api.call('staff.member.compensation', { id: member.id, limit: 1 }) : Promise.resolve(null),
    ]);
    if (ticket !== opening) return;
    loadedRate = pay?.rows[0]?.hourly_rate ?? null;
    const loaded = formFromRecord(record, pay?.rows[0] ?? null, locale.value, money.value);
    // The fields took what was typed while the record was on its way: it stays, and the record fills only the
    // fields the person has not touched. Save sends what differs from the record.
    const shown = original.value;
    const typed = form.value;
    const touched = (field: keyof MemberForm) => typed[field] !== shown[field];
    recordFields.value = record.custom_fields ?? null;
    original.value = loaded;
    form.value = keepTouched(loaded, shown, typed);
    if (!touched('role_id')) roleLabel.value = record.role_name ?? '';
    if (loaded.user_id && !touched('user_id')) void nameAccount(loaded.user_id, ticket);
  } catch (failure) {
    if (ticket === opening) loadError.value = failure instanceof ApiError ? failure.message : t('staff.members.form.loadError');
  } finally {
    if (ticket === opening) loading.value = false;
  }
}

function start(): void {
  const ticket = ++opening;
  creation.start();
  update.error.value = null;
  loadError.value = '';
  // A read of a previous opening may still be on its way: it no longer speaks for this one.
  loading.value = false;
  const member = props.member;
  roleLabel.value = member?.role_name ?? '';
  userLabel.value = '';
  loadedRate = null;
  const first = member ? formFromRow(member) : blankMemberForm();
  recordFields.value = null;
  own.reset();
  original.value = first;
  form.value = { ...first };
  if (member) void loadRecord(member, ticket);
}

watch(
  () => [open.value, props.member?.id] as const,
  ([isOpen]) => {
    if (isOpen) start();
    else opening++;
  },
  { immediate: true },
);

// The business answers (or changes currency) with the dialog open: the rate as loaded is written in its decimals;
// a rate already typed stays as typed (it is read in the currency when saving).
watch([() => money.value?.currency, () => money.value?.decimals], () => {
  if (loadedRate === null) return;
  const text = moneyText(loadedRate, locale.value, money.value);
  const untouched = form.value.hourly_rate === original.value.hourly_rate;
  original.value = { ...original.value, hourly_rate: text };
  if (untouched) form.value = { ...form.value, hourly_rate: text };
});

function set<K extends keyof MemberForm>(field: K, value: MemberForm[K]): void {
  form.value = { ...form.value, [field]: value };
}

function pickRole(option: ComboOption | null): void {
  set('role_id', option?.id ?? '');
  roleLabel.value = option?.id ? option.label : '';
}

function pickUser(option: ComboOption | null): void {
  set('user_id', option?.id ?? '');
  userLabel.value = option?.id ? option.label : '';
}

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });

async function save(): Promise<void> {
  // No rate is read before the business answers its money: «1500» would be read with two decimals, whatever its
  // currency counts (in yen, 150000; hub#921).
  const currency = money.value;
  if (!currency || !(ownFields.value?.readable() ?? true)) return;
  const options = { pay: canPay.value, money: currency };
  try {
    if (props.member) await update.run({ ...patchPayload(props.member.id, original.value, form.value, options), ...own.sent() });
    else await creation.run({ ...createPayload(form.value, options), ...own.sent() });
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
    testid="staff-member-form"
    :copy-link="copyLink"
    :phone-layout="copyLink ? 'fullscreen' : 'sheet'"
    v-bind="{ title, pending, error }"
    :missing="missingOf({ first_name: form.first_name, last_name: form.last_name })"
    :submit-disabled="!money || loading || !!loadError"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <BusinessMoneyError />
      <InlineFeedback
        v-if="loadError"
        tone="danger"
        data-testid="staff-member-form-load-error"
      >
        {{ loadError }}
      </InlineFeedback>
      <p
        v-if="loading"
        class="staff-form__loading"
        data-testid="staff-member-form-loading"
      >
        {{ $t('staff.loading') }}
      </p>
      <div
        class="staff-form"
        data-testid="staff-member-form-fields"
      >
        <ion-input
          data-testid="staff-member-form-first_name"
          name="first_name"
          data-field
          :value="form.first_name"
          :label="$t('staff.members.form.firstName')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="100"
          autocomplete="off"
          :error-text="fieldErrors.first_name"
          :class="invalid(fieldErrors.first_name)"
          @ion-input="set('first_name', text($event.detail.value))"
        />
        <ion-input
          data-testid="staff-member-form-last_name"
          name="last_name"
          data-field
          :value="form.last_name"
          :label="$t('staff.members.form.lastName')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="100"
          autocomplete="off"
          :error-text="fieldErrors.last_name"
          :class="invalid(fieldErrors.last_name)"
          @ion-input="set('last_name', text($event.detail.value))"
        />
        <ion-input
          data-testid="staff-member-form-email"
          name="email"
          data-field
          type="email"
          :value="form.email"
          :label="$t('staff.members.form.email')"
          label-placement="floating"
          fill="outline"
          mode="md"
          autocomplete="off"
          :error-text="fieldErrors.email"
          :class="invalid(fieldErrors.email)"
          @ion-input="set('email', text($event.detail.value))"
        />
        <ion-input
          data-testid="staff-member-form-phone"
          name="phone"
          data-field
          type="tel"
          :value="form.phone"
          :label="$t('staff.members.form.phone')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="20"
          :error-text="fieldErrors.phone"
          :class="invalid(fieldErrors.phone)"
          @ion-input="set('phone', text($event.detail.value))"
        />
        <ion-input
          data-testid="staff-member-form-employee_number"
          name="employee_number"
          data-field
          :value="form.employee_number"
          :label="$t('staff.members.form.employeeNumber')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="50"
          :error-text="fieldErrors.employee_number"
          :class="invalid(fieldErrors.employee_number)"
          @ion-input="set('employee_number', text($event.detail.value))"
        />
        <Combo
          testid="staff-member-form-role_id"
          name="role_id"
          data-field
          :model-value="roleChoice"
          :label="$t('staff.members.form.role')"
          :search="findRoles"
          :empty-label="$t('staff.noResults')"
          :clearable="false"
          :error-text="fieldErrors.role_id ?? fieldErrors.role"
          @update:model-value="pickRole"
        />
        <Combo
          testid="staff-member-form-user_id"
          name="user_id"
          data-field
          :model-value="userChoice"
          :label="$t('staff.members.form.hubUser')"
          :search="findAccounts"
          :empty-label="$t('staff.noResults')"
          :clearable="false"
          :error-text="fieldErrors.user_id"
          @update:model-value="pickUser"
        />
        <p
          v-if="!form.user_id"
          class="staff-form__hint"
          data-testid="staff-member-form-hub-user-hint"
        >
          {{ $t('staff.members.form.hubUserHint') }}
        </p>
        <div class="staff-form__grid">
          <ion-select
            v-if="editing"
            data-testid="staff-member-form-status"
            name="status"
            data-field
            :value="form.status"
            :label="$t('staff.members.form.status')"
            label-placement="floating"
            fill="outline"
            mode="md"
            interface="popover"
            :error-text="fieldErrors.status"
            :class="invalid(fieldErrors.status)"
            @ion-change="set('status', ($event.detail.value || 'active') as MemberForm['status'])"
          >
            <ion-select-option
              v-for="status in MEMBER_STATUSES"
              :key="status"
              :value="status"
            >
              {{ $t(`staff.memberStatus.${status}`) }}
            </ion-select-option>
          </ion-select>
          <ion-toggle
            data-testid="staff-member-form-is_bookable"
            data-field
            label-placement="end"
            justify="start"
            :checked="form.is_bookable"
            @ion-change="set('is_bookable', $event.detail.checked)"
          >
            {{ $t('staff.members.form.bookable') }}
          </ion-toggle>
          <DateField
            testid="staff-member-form-hire_date"
            name="hire_date"
            data-field
            :model-value="form.hire_date"
            :label="$t('staff.members.form.hireDate')"
            :error-text="fieldErrors.hire_date"
            @update:model-value="set('hire_date', $event)"
          />
          <ion-input
            data-testid="staff-member-form-color"
            name="color"
            data-field
            :value="form.color"
            :label="$t('staff.members.form.color')"
            placeholder="#RRGGBB"
            label-placement="floating"
            fill="outline"
            mode="md"
            :maxlength="7"
            :error-text="fieldErrors.color"
            :class="invalid(fieldErrors.color)"
            @ion-input="set('color', text($event.detail.value))"
          >
            <ion-text
              v-if="/^#[0-9a-fA-F]{6}$/.test(form.color)"
              slot="end"
              aria-hidden="true"
            >
              <span
                class="staff-form__swatch"
                :style="{ background: form.color }"
              />
            </ion-text>
          </ion-input>
          <ion-input
            data-testid="staff-member-form-specialties"
            name="specialties"
            data-field
            :value="form.specialties"
            :label="$t('staff.members.form.specialties')"
            label-placement="floating"
            fill="outline"
            mode="md"
            :error-text="fieldErrors.specialties"
            :class="invalid(fieldErrors.specialties)"
            @ion-input="set('specialties', text($event.detail.value))"
          />
          <ion-textarea
            data-testid="staff-member-form-bio"
            name="bio"
            data-field
            class="staff-form__wide"
            :value="form.bio"
            :label="$t('staff.members.form.bio')"
            label-placement="floating"
            fill="outline"
            mode="md"
            :auto-grow="true"
            :error-text="fieldErrors.bio"
            :class="invalid(fieldErrors.bio)"
            @ion-input="set('bio', text($event.detail.value))"
          />
        </div>
        <MemberPayFields
          v-if="canPay"
          v-bind="{ form, symbol, fieldErrors }"
          @set="set"
        />
        <CustomFieldsForm
          ref="ownFields"
          v-model="own.values.value"
          :fields="customFields"
          :errors="fieldErrors"
          testid="staff-member"
        />
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.staff-form {
  display: grid;
  gap: 14px;
}
/* Two columns when the dialog is wide enough, one on a phone (the old panel's `.grid2`). */
.staff-form__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
  gap: 12px;
  align-items: center;
  border-top: 1px solid var(--ion-border-color, #e5e3dd);
  padding-top: 12px;
}
.staff-form__wide {
  grid-column: 1 / -1;
}
.staff-form__hint,
.staff-form__loading {
  margin: -0.35rem 0 0;
  font-size: 0.8rem;
  line-height: 1.35;
  color: var(--ion-color-medium-shade, #5f5f5f);
}
.staff-form__swatch {
  display: block;
  width: 1.1rem;
  height: 1.1rem;
  border-radius: 50%;
  border: 1px solid var(--ion-border-color, #e5e3dd);
}
</style>

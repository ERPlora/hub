<script setup lang="ts">
// The window of a rule of the split (TIP-F08, TIP-F09): «Name», «How it is shared», the roles of the pool with their
// points and the tip-outs to another role, among the active roles of Staff (and those the rule already has). «Save»
// creates the rule or changes it whole; what the server refuses is said next to its field, or at the top.
import { ChoiceButton, ChoiceGroup, FormModal, InlineFeedback } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { HubIcon, toastSuccess } from '@erplora/ui/shell';
import { IonButton, IonCol, IonGrid, IonInput, IonRow, IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import { useLocale, useT } from '../../../sale/frontend/composables/useT';
import { refusal } from '../../../sale/frontend/lib/refusal';
import FieldGroup from '../../../../base/frontend/components/FieldGroup.vue';
import { withoutRow, withRow } from '../../../../base/frontend/lib/form-rows';
import { useGroupChange } from '../../../../base/frontend/lib/group-change';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import '../../../../base/frontend/settings.css';
import { lineError, newPoolLine, type PoolLine, roleOptions, type RuleDraft, ruleDraft, ruleInput } from '../lib/split';
import type { RuleOut } from '../../../../frontend/generated/operation-types/tip';
import './rule-lines.css';
import TipOutsField from './TipOutsField.vue';

const open = defineModel<boolean>('open', { required: true });
const props = defineProps<{ rule: RuleOut | null }>();

const SPLITS: readonly RuleOut['split_by'][] = ['hours', 'equal'];

const t = useT();
const locale = useLocale();
const roles = useLive('staff.role.list', { is_active: true, limit: 100 });
const options = computed(() => roleOptions((roles.data.value?.rows ?? []).map(({ id, name }) => ({ id, name })), props.rule));
const noRoles = computed(() => roles.status.value === 'live' && options.value.length === 0);

const creating = useCommand('tip.rule.create');
const updating = useCommand('tip.rule.update');
const pending = computed(() => creating.pending.value || updating.pending.value);

const draft = shallowRef<RuleDraft>(ruleDraft(null, locale.value));

watch(
  open,
  (now) => {
    if (!now) return;
    draft.value = ruleDraft(props.rule, locale.value);
    creating.error.value = null;
    updating.error.value = null;
  },
  { immediate: true },
);

function set<K extends keyof RuleDraft>(field: K, value: RuleDraft[K]): void {
  draft.value = { ...draft.value, [field]: value };
}
/** The pool is refused as one («Some role of the pool has to have points.»): any change to it takes that away. */
const rolesChanged = useGroupChange('rolesGroup');
function setRoles(roles: PoolLine[]): void {
  set('roles', roles);
  rolesChanged();
}
const setRole = (index: number, next: Partial<PoolLine>): void =>
  setRoles(draft.value.roles.map((line, at) => (at === index ? { ...line, ...next } : line)));
const addRole = (): void => setRoles(withRow(draft.value.roles, newPoolLine()));
const removeRole = (index: number): void => setRoles(withoutRow(draft.value.roles, index));

const error = computed(() => refusal((props.rule ? updating : creating).error.value, t('tip.split.form.failed')));

const invalid = (reason: string | undefined) => ({ 'ion-invalid': !!reason, 'ion-touched': !!reason });

async function save(): Promise<void> {
  const input = ruleInput(draft.value);
  try {
    if (props.rule) await updating.run({ id: props.rule.id, ...input });
    else await creating.run(input);
  } catch {
    return; // The window shows the refusal.
  }
  toastSuccess(t(props.rule ? 'tip.split.form.saved' : 'tip.split.form.created'));
  open.value = false;
}

const canDismiss = useUnsavedFormOnOpen('tip-rule-form', () => JSON.stringify(draft.value), open);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    size="lg"
    phone-layout="fullscreen"
    testid="tip-rule-form"
    :title="rule ? $t('tip.split.form.editTitle') : $t('tip.split.form.newTitle')"
    :submit-label="$t('tip.split.form.save')"
    :cancel-label="$t('tip.split.form.cancel')"
    :pending="pending"
    :error="error"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <ion-input
        data-testid="tip-rule-form-name"
        name="name"
        :label="$t('tip.split.form.name')"
        label-placement="stacked"
        fill="outline"
        mode="md"
        :maxlength="100"
        :value="draft.name"
        :error-text="fieldErrors.name"
        :class="invalid(fieldErrors.name)"
        @ion-input="set('name', String($event.detail.value ?? ''))"
      />
      <!-- The gap goes on a box around each group: a FieldGroup keeps no margin of its own. -->
      <div class="ion-margin-top">
        <FieldGroup class="settings-card__field">
          <legend class="settings-card__label">
            {{ $t('tip.split.form.splitBy') }}
          </legend>
          <ChoiceGroup :label="$t('tip.split.form.splitBy')">
            <ChoiceButton
              v-for="way in SPLITS"
              :key="way"
              :pressed="draft.splitBy === way"
              :data-testid="`tip-rule-form-split-${way}`"
              @click="set('splitBy', way)"
            >
              {{ $t(`tip.split.rules.splitBy.${way}`) }}
            </ChoiceButton>
          </ChoiceGroup>
        </FieldGroup>
      </div>
      <InlineFeedback
        v-if="noRoles"
        tone="warning"
        data-testid="tip-rule-form-no-roles"
      >
        {{ $t('tip.split.form.noRoles') }}
      </InlineFeedback>
      <FieldGroup
        ref="rolesGroup"
        name="roles"
        class="settings-card__field"
      >
        <legend class="settings-card__label">
          {{ $t('tip.split.form.pool') }}
        </legend>
        <InlineFeedback
          v-if="fieldErrors.roles"
          tone="danger"
          data-testid="tip-rule-form-roles-error"
        >
          {{ fieldErrors.roles }}
        </InlineFeedback>
        <ion-grid class="tip-rule-lines ion-no-padding ion-margin-top">
          <ion-row
            v-for="(line, index) in draft.roles"
            :key="index"
            class="tip-rule-lines__pool ion-align-items-center ion-margin-bottom"
          >
            <ion-col
              size="6"
              class="tip-rule-lines__role ion-padding-end"
            >
              <ion-select
                :data-testid="`tip-rule-form-role-${index}`"
                :name="`roles.${index}.role_id`"
                :label="$t('tip.split.form.role')"
                label-placement="stacked"
                fill="outline"
                mode="md"
                interface="popover"
                :value="line.roleId"
                :error-text="lineError(fieldErrors, `roles.${index}`, 'role_id')"
                :class="invalid(lineError(fieldErrors, `roles.${index}`, 'role_id'))"
                @ion-change="setRole(index, { roleId: String($event.detail.value ?? '') })"
              >
                <ion-select-option
                  v-for="role in options"
                  :key="role.id"
                  :value="role.id"
                >
                  {{ role.name }}
                </ion-select-option>
              </ion-select>
            </ion-col>
            <ion-col
              size="4"
              class="ion-padding-end"
            >
              <ion-input
                :data-testid="`tip-rule-form-points-${index}`"
                :name="`roles.${index}.points`"
                :label="$t('tip.split.form.points')"
                label-placement="stacked"
                fill="outline"
                mode="md"
                inputmode="decimal"
                :value="line.points"
                :error-text="lineError(fieldErrors, `roles.${index}`, 'points')"
                :class="invalid(lineError(fieldErrors, `roles.${index}`, 'points'))"
                @ion-input="setRole(index, { points: String($event.detail.value ?? '') })"
              />
            </ion-col>
            <ion-col
              size="2"
              class="ion-text-end"
            >
              <ion-button
                fill="clear"
                color="medium"
                :data-testid="`tip-rule-form-remove-role-${index}`"
                :aria-label="$t('tip.split.form.removeRole')"
                :title="$t('tip.split.form.removeRole')"
                @click="removeRole(index)"
              >
                <HubIcon
                  slot="icon-only"
                  name="ion:trash-outline"
                />
              </ion-button>
            </ion-col>
          </ion-row>
        </ion-grid>
        <div>
          <ion-button
            fill="outline"
            size="small"
            data-testid="tip-rule-form-add-role"
            :aria-label="$t('tip.split.form.addRole')"
            :title="$t('tip.split.form.addRole')"
            @click="addRole"
          >
            <HubIcon
              slot="icon-only"
              name="ion:add-outline"
            />
          </ion-button>
        </div>
      </FieldGroup>
      <div class="ion-margin-top">
        <TipOutsField
          :lines="draft.tipOuts"
          :options="options"
          :errors="fieldErrors"
          @update:lines="set('tipOuts', $event)"
        />
      </div>
    </template>
  </FormModal>
</template>


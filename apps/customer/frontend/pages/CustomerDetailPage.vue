<script setup lang="ts">
// The customer card (WORKBOOK «Ficha de cliente»; CUSTOMER-F03–F07, F13–F16, F19, F23, F24) in three views, the view
// in the address. «Details»: the buttons the profile allows (Edit, Delete, Merge with…, Erase personal data), the data —
// or, editing, the card's form with the custom fields and «Active», saved in one call —, Health and allergies (F32),
// Groups and Tags, Marketing consent, Add note and Activity and, last, the other apps' blocks. «Purchases» and
// «Orders»: one table each, filling the page. Everything is live: what someone else changes shows without reloading; a
// card deleted, merged or erased meanwhile says «This customer is no longer available.». The card is at its own address,
// which «Copy link» in the bar copies.
import {
  bringMarkIntoView,
  CopyLinkButton,
  InlineFeedback,
  type OperationFieldValue,
  useFormRefusal,
  useMissingFields,
  useOperationForm,
  useViewQuery,
  ViewTabs,
} from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage, toastSuccess, useSession, useUnsavedScreen } from '@erplora/ui/shell';
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, ref, useTemplateRef } from 'vue';

import ActivityPanel from '../components/ActivityPanel.vue';
import ConsentPanel from '../components/ConsentPanel.vue';
import HealthPanel from '../components/HealthPanel.vue';
import CustomerCardBlocks from '../components/CustomerCardBlocks.vue';
import CustomerDeleteDialog from '../components/CustomerDeleteDialog.vue';
import CustomerFacts from '../components/CustomerFacts.vue';
import CustomerForm from '../components/CustomerForm.vue';
import ErasePanel from '../components/ErasePanel.vue';
import LinkedOrders from '../components/LinkedOrders.vue';
import MembershipEditor from '../components/MembershipEditor.vue';
import MergePanel from '../components/MergePanel.vue';
import PurchaseHistory from '../components/PurchaseHistory.vue';
import { refusalOutsideFields } from '../lib/apiErrors';
import { type CustomerFields, ESSENTIAL_FIELDS, fieldsFromDetail, MORE_FIELDS, patchInput, unseenFields } from '../lib/customerForm';
import { useCustomerI18n } from '../lib/useCustomerI18n';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { customFieldErrorKeys } from '../../../../base/frontend/lib/custom-fields';
import { customFieldValues, sentCustomFieldValues } from '../../../../base/frontend/lib/custom-fields-model';
import { onLeftUnsaved } from '../../../../base/frontend/lib/left-unsaved';
import { useRemovedPage } from '../../../../base/frontend/lib/removed-here';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('customer');

const props = defineProps<{ id: string }>();

const LIST = '/customer/customers';
const NONE: string[] = [];
const session = useSession();
const canManage = computed(() => session.can('customer.manage'));
const canDelete = computed(() => session.can('customer.delete'));
// Whoever manages cards sees it too: without the permission, a manager approves it with their PIN (BASE-F84).
const canMerge = computed(() => session.can('customer.merge') || session.can('customer.manage'));
const canErase = computed(() => session.can('customer.erase'));
const { t, locale } = useCustomerI18n();

// The tables keep their parameters in the address under their view's id («purchases.page=2»).
const { view } = useViewQuery(['details', 'purchases', 'orders'] as const);
const views = computed(() => [
  { id: 'details' as const, label: t('customer.views.details') },
  { id: 'purchases' as const, label: t('customer.views.purchases') },
  { id: 'orders' as const, label: t('customer.views.orders') },
]);

const { data: card, status, pending, error } = useLive('customer.customer.detail', () => ({ id: props.id }));

// ── The panels on the card: one at a time ────────────────────────────────────────────────────────
type Panel = 'merge' | 'erase' | null;
const panel = ref<Panel>(null);
const deleting = ref<{ id: string; name: string } | null>(null);
/** Erasing or deleting from this screen: the panel or dialog stays to finish it and the page goes back to the list. */
const { removingHere, backToList } = useRemovedPage(LIST, () => props.id, () => panel.value === 'erase' || deleting.value !== null);

const unavailable = computed(() => error.value?.code === 'customer.customer_unavailable' || error.value?.code === 'not_found');
const gone = computed(() => unavailable.value && !removingHere.value);
const inactive = computed(() => error.value?.code === 'app_inactive');
/** The card to show: none once it is gone. */
const customer = computed(() => (gone.value || inactive.value ? undefined : card.value));
const who = computed(() => (customer.value ? { id: customer.value.id, name: customer.value.name } : null));
/** The blocks follow the card's id from the start, so the page opens one stream, not one per result. */
const failed = computed(() => unavailable.value || inactive.value || (readFailed(status.value, error.value, card.value !== undefined) && !card.value));

// ── Edit (F04): the form starts from the card as saved and never follows later results ─────────
const editing = ref(false);
/** The model of the edit, read as the page mounts so «Edit» opens with it. */
const cardModel = useOperationForm('customer.customer.update');
const original = ref<CustomerFields>();
const form = ref<CustomerFields>();
const fieldValues = ref<Record<string, OperationFieldValue | undefined>>({});
/** The contact the card came without: it stays as it is. */
const unseen = computed(() => (customer.value ? unseenFields(customer.value) : []));
/** The form and the custom fields as the edit opened. */
const opened = ref('');
const edited = () => JSON.stringify([form.value, fieldValues.value]);
useUnsavedScreen(() => editing.value && edited() !== opened.value);
const update = useCommand('customer.customer.update');
const cardForm = useTemplateRef<InstanceType<typeof CustomerForm>>('cardForm');
const editForm = useTemplateRef<HTMLFormElement>('editForm');
const health = useTemplateRef<InstanceType<typeof HealthPanel>>('health');
/** How many times the changes discarded on the way out were let go: each time, «Health and allergies» starts again as saved. */
const released = ref(0);
// What is already on its way is not discarded: once saved, the card shows it. Another card opened over this one asks
// nothing, and what was written stays for coming back to it.
onLeftUnsaved(
  () => {
    if (!update.pending.value) editing.value = false;
    if (!health.value?.busy) released.value += 1;
  },
  (path) => path.startsWith(`${LIST}/`),
);
const toSave = useMissingFields(() => cardModel.rules.value.missing(form.value ?? {}), update.error, () => t('base.missing.fillIn'));
const SHOWN = [...ESSENTIAL_FIELDS, ...MORE_FIELDS, 'is_active'];
/** A field's reason goes as soon as that field changes; the others keep theirs, and the form's notice goes with any change. */
const { fieldErrors: refused, showsError, sayItAllAgain } = useFormRefusal(editForm, toSave.refusal);
const errors = computed(() => toSave.stillMissing(refused.value));
const failure = computed(() => {
  const shown = [...SHOWN, ...customFieldErrorKeys(customer.value?.custom_fields ?? [])];
  return showsError.value && !toSave.stopped.value ? refusalOutsideFields(update.error.value, shown) : '';
});

function startEdit(): void {
  if (!customer.value) return;
  panel.value = null;
  original.value = fieldsFromDetail(customer.value);
  form.value = { ...original.value };
  fieldValues.value = customFieldValues(customer.value.custom_fields, locale.value);
  update.error.value = null;
  toSave.forget();
  opened.value = edited();
  editing.value = true;
}

async function save(): Promise<void> {
  if (!original.value || !form.value || !customer.value || update.pending.value) return;
  if (toSave.stops()) return sayItAllAgain();
  // A number the browser could not read, or that reads two ways, is told under its field and not sent.
  if (cardForm.value && !cardForm.value.readable()) return bringMarkIntoView(editForm.value);
  try {
    await update.run({
      id: props.id,
      ...patchInput(original.value, form.value),
      // Every custom field travels, the emptied ones too: clearing one is a change (F04).
      field_values: sentCustomFieldValues(customer.value.custom_fields, fieldValues.value, locale.value),
    });
  } catch {
    return; // `error` holds it: the form paints it.
  }
  editing.value = false;
  toastSuccess(t('customer.detail.updated'));
}
</script>

<template>
  <AppPage
    :title="customer?.name ?? $t('customer.detail.title')"
    :back-href="LIST"
    :content-layout="view === 'details' ? 'detail' : 'fill'"
    :tabs="tabs"
    :tabs-label="$t('customer.tabs.label')"
  >
    <template
      v-if="card"
      #actions
    >
      <CopyLinkButton data-testid="customer-detail-copy-link" />
    </template>
    <!-- First: Ionic moves a presented dialog out to ion-app, and Vue cannot insert what appears before it. -->
    <CustomerDeleteDialog
      v-if="canDelete"
      v-model:customer="deleting"
      @deleted="backToList"
    />
    <InlineFeedback
      v-if="status === 'reconnecting'"
      tone="warning"
      data-testid="customer-detail-reconnecting"
    >
      {{ $t('customer.live.reconnecting') }}
    </InlineFeedback>
    <InlineFeedback
      v-if="gone"
      tone="warning"
      data-testid="customer-detail-gone"
      :heading="$t('customer.common.unavailable')"
    />
    <InlineFeedback
      v-else-if="inactive"
      tone="warning"
      data-testid="customer-detail-inactive"
      :heading="$t('customer.live.appInactive')"
    >
      {{ error?.message }}
    </InlineFeedback>
    <InlineFeedback
      v-else-if="readFailed(status, error, card !== undefined) && !card"
      tone="danger"
      data-testid="customer-detail-error"
      :heading="$t('customer.detail.loadError')"
    >
      {{ error?.message }}
    </InlineFeedback>
    <div
      v-if="!card && pending"
      class="ion-text-center ion-padding"
    >
      <ion-spinner data-testid="customer-detail-loading" />
    </div>

    <ViewTabs
      v-if="customer"
      v-model="view"
      :views="views"
      :label="$t('customer.views.label')"
      testid="customer-detail-view"
    />

    <template v-if="customer && view === 'details'">
      <div
        class="customer-detail__actions"
        data-testid="customer-detail-actions"
      >
        <ion-button
          v-if="canManage && !editing"
          size="small"
          data-testid="customer-detail-edit"
          @click="startEdit"
        >
          {{ $t('customer.detail.edit') }}
        </ion-button>
        <ion-button
          v-if="canDelete"
          size="small"
          fill="outline"
          color="danger"
          data-testid="customer-detail-delete"
          @click="deleting = who"
        >
          {{ $t('customer.detail.delete') }}
        </ion-button>
        <ion-button
          v-if="canMerge"
          size="small"
          fill="outline"
          data-testid="customer-detail-merge"
          @click="(panel = 'merge'), (editing = false)"
        >
          {{ $t('customer.detail.merge') }}
        </ion-button>
        <ion-button
          v-if="canErase"
          size="small"
          fill="clear"
          color="danger"
          data-testid="customer-detail-erase"
          @click="(panel = 'erase'), (editing = false)"
        >
          {{ $t('customer.detail.erase') }}
        </ion-button>
      </div>

      <MergePanel
        v-if="panel === 'merge' && canMerge && who"
        :customer="who"
        @done="panel = null"
      />
      <ErasePanel
        v-if="panel === 'erase' && canErase && who"
        :customer="who"
        @erased="backToList"
        @cancel="panel = null"
      />

      <section class="customer-detail__panel">
        <form
          v-if="editing && form"
          ref="editForm"
          data-testid="customer-edit-form"
          novalidate
          @submit.prevent="save"
        >
          <InlineFeedback
            v-if="failure"
            tone="danger"
            data-testid="customer-edit-error"
          >
            {{ failure }}
          </InlineFeedback>
          <CustomerForm
            ref="cardForm"
            v-model="form"
            v-model:field-values="fieldValues"
            :form="cardModel"
            mode="edit"
            :errors="errors"
            :unseen="unseen"
            :custom-fields="customer.custom_fields"
          />
          <div class="customer-detail__form-actions">
            <ion-button
              type="submit"
              size="small"
              data-testid="customer-edit-save"
              :disabled="update.pending.value"
            >
              {{ $t('customer.common.save') }}
            </ion-button>
            <ion-button
              size="small"
              fill="outline"
              data-testid="customer-edit-cancel"
              :disabled="update.pending.value"
              @click="editing = false"
            >
              {{ $t('customer.common.cancel') }}
            </ion-button>
          </div>
        </form>
        <CustomerFacts
          v-else
          :customer="customer"
        />
      </section>
    </template>

    <div
      v-if="!failed && view === 'details'"
      v-show="customer"
      data-testid="customer-detail-blocks"
    >
      <section class="customer-detail__panel">
        <HealthPanel
          ref="health"
          :key="released"
          :customer-id="id"
          :editable="canManage"
        />
      </section>

      <section class="customer-detail__panel">
        <MembershipEditor
          kind="groups"
          :customer-id="id"
          :selected="customer?.group_ids ?? NONE"
          :editable="canManage"
        />
        <MembershipEditor
          kind="tags"
          class="customer-detail__tags"
          :customer-id="id"
          :selected="customer?.tag_ids ?? NONE"
          :editable="canManage"
        />
      </section>

      <section class="customer-detail__panel">
        <ConsentPanel
          :customer-id="id"
          :consent="customer?.consent ?? []"
          :notice="customer?.consent_notice ?? ''"
          :editable="canManage"
        />
      </section>

      <section class="customer-detail__panel">
        <ActivityPanel
          :customer-id="id"
          :can-add-note="canManage"
        />
      </section>

      <CustomerCardBlocks :customer-id="id" />
    </div>
    <div
      v-else-if="!failed"
      v-show="customer"
      class="page-fill"
      data-testid="customer-detail-table"
    >
      <PurchaseHistory
        v-if="view === 'purchases'"
        :customer-id="id"
      />
      <LinkedOrders
        v-else
        :customer-id="id"
      />
    </div>
  </AppPage>
</template>

<style scoped>
.customer-detail__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  margin: 0.75rem 0;
}

.customer-detail__actions ion-button {
  margin: 0;
}

/* The product's `.panel`: each block of the card in a bordered, tinted box. */
.customer-detail__panel {
  border: 1px solid var(--ion-border-color, #e7e2d6);
  border-radius: var(--ep-radius-sm, 10px);
  padding: 0.75rem 1rem;
  margin: 0 0 1rem;
  background: var(--ep-surface-muted);
}

.customer-detail__tags {
  margin-top: 0.75rem;
}

.customer-detail__form-actions {
  display: flex;
  gap: 0.5rem;
  margin-top: 0.75rem;
  flex-wrap: wrap;
}
</style>

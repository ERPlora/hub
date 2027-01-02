<script setup lang="ts">
// Invoicing → Issuer (INVOICE-F21, F22): the business's tax identity that every new invoice carries as its
// issuer — Legal name, Tax ID (a Spanish NIF or CIF is checked by the server), Address, Postal code, City,
// Province, Country and whether it is registered for intra-EU operations (ROI), which makes its documents print
// its EU VAT number (the server composes it) —, followed live: «Without the issuer no invoice can be issued.» until it is
// complete, and «Received from your ERPlora account on <date>.» when the SaaS sent it. The owner and the
// admin save it (`invoice.issuer.update`) and are told so; a refusal goes under its field until that field
// is changed; anyone else only looks.
import { formatDateTime, InlineFeedback, SettingsFormFooter, useSettingsForm } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { IonInput, IonSelect, IonSelectOption, IonSpinner, IonToggle } from '@ionic/vue';
import { computed } from 'vue';

import { countryOptions } from '../../../customer/frontend/components/CustomerSearch.vue';
import PageNotices, { blockingError } from '../components/PageNotices.vue';
import PaymentDetailsForm from '../components/PaymentDetailsForm.vue';
import { useLocale, useT } from '../composables/useT';
import { invalidMarks, refusal } from '../lib/refusal';
import type { IssuerIn, IssuerOut } from '../../../../frontend/generated/operation-types/invoice';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('invoice');

const session = useSession();
const canManage = computed(() => session.can('invoice.manage_issuer'));
const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
const countries = computed(() => countryOptions(locale.value));

const { data: issuer, status, pending, error } = useLive('invoice.issuer.get', () => ({}));
const update = useCommand('invoice.issuer.update');

type Field = 'legal_name' | 'tax_id' | 'address' | 'postal_code' | 'city' | 'province' | 'country';
const FIELDS: readonly { key: Field; hook: string; label: string; max: number }[] = [
  { key: 'legal_name', hook: 'legal-name', label: 'invoice.issuer.fields.legalName', max: 120 },
  { key: 'tax_id', hook: 'tax-id', label: 'invoice.issuer.fields.taxId', max: 20 },
  { key: 'address', hook: 'address', label: 'invoice.issuer.fields.address', max: 255 },
  { key: 'postal_code', hook: 'postal-code', label: 'invoice.issuer.fields.postalCode', max: 20 },
  { key: 'city', hook: 'city', label: 'invoice.issuer.fields.city', max: 100 },
  { key: 'province', hook: 'province', label: 'invoice.issuer.fields.province', max: 100 },
];

type Form = Required<IssuerIn>;
const toForm = (issuer: IssuerOut): Form => ({
  legal_name: issuer.legal_name,
  tax_id: issuer.tax_id,
  address: issuer.address,
  postal_code: issuer.postal_code,
  city: issuer.city,
  province: issuer.province,
  country: (issuer.country || 'ES') as Form['country'],
  intra_eu_operator: issuer.intra_eu_operator,
});
const settings = useSettingsForm<IssuerOut, Form, Partial<Form>>(
  issuer,
  {
    // The server takes the whole issuer: what it has, with what changed.
    run: (changes): Promise<IssuerOut> => update.run({ ...settings.original.value!, ...changes }),
    pending: update.pending,
    error: computed(() => refusal(update.error.value, t('invoice.issuer.failed'))),
  },
  { toForm },
);
const { form, fieldErrors } = settings;
/** A refusal by fields is said under them, not above «Save» too. */
const footer = { ...settings, showsError: computed(() => settings.showsError.value && !Object.keys(fieldErrors.value).length) };

const blocked = computed(() => blockingError(error.value));
const loadError = computed(() => (readFailed(status.value, error.value, issuer.value !== undefined) && !blocked.value ? error.value?.message ?? '' : null));
</script>

<template>
  <AppPage
    :title="$t('invoice.title')"
    :tabs="tabs"
    :tabs-label="$t('invoice.tabs.label')"
    content-layout="detail"
  >
    <PageNotices
      testid="invoice-issuer"
      :status="status"
      :error="error"
      :read-only="canManage ? undefined : $t('invoice.issuer.readOnly')"
    />
    <InlineFeedback
      v-if="loadError !== null"
      tone="warning"
      data-testid="invoice-issuer-load-error"
      :heading="$t('invoice.issuer.loadError')"
    >
      {{ loadError }}
    </InlineFeedback>
    <div
      v-if="!issuer && pending"
      class="ion-text-center ion-padding"
    >
      <ion-spinner data-testid="invoice-issuer-loading" />
    </div>
    <template v-if="issuer">
      <h2 class="invoice-issuer__title">
        {{ $t('invoice.issuer.title') }}
      </h2>
      <InlineFeedback
        v-if="!issuer.configured"
        tone="warning"
        data-testid="invoice-issuer-missing"
      >
        {{ $t('invoice.issuer.missing') }}
      </InlineFeedback>
      <InlineFeedback
        v-if="issuer.source === 'saas' && issuer.synced_at"
        tone="info"
        data-testid="invoice-issuer-from-saas"
      >
        {{ $t('invoice.issuer.fromSaas', { date: formatDateTime(issuer.synced_at, locale, { timeZone: zone }) }) }}
      </InlineFeedback>
      <form
        v-if="form"
        class="invoice-issuer__form"
        novalidate
        @submit.prevent="settings.save()"
      >
        <ion-input
          v-for="field in FIELDS"
          :key="field.key"
          :data-testid="`invoice-issuer-${field.hook}`"
          :label="$t(field.label)"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="field.max"
          :readonly="!canManage"
          :value="form[field.key]"
          :error-text="fieldErrors[field.key]"
          :class="invalidMarks(fieldErrors[field.key])"
          @ion-input="settings.set(field.key, String($event.detail.value ?? ''))"
        />
        <ion-select
          data-testid="invoice-issuer-country"
          :label="$t('invoice.issuer.fields.country')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          :disabled="!canManage"
          :value="form.country"
          :error-text="fieldErrors.country"
          @ion-change="settings.set('country', String($event.detail.value) as Form['country'])"
        >
          <ion-select-option
            v-for="country in countries"
            :key="country.value"
            :value="country.value"
          >
            {{ country.label }}
          </ion-select-option>
        </ion-select>
        <ion-toggle
          data-testid="invoice-issuer-intra-eu-operator"
          justify="space-between"
          :checked="form.intra_eu_operator"
          :disabled="!canManage"
          :helper-text="$t('invoice.issuer.fields.intraEuOperatorHelp')"
          @ion-change="settings.set('intra_eu_operator', !!$event.detail.checked)"
        >
          {{ $t('invoice.issuer.fields.intraEuOperator') }}
        </ion-toggle>
        <SettingsFormFooter
          :settings="footer"
          testid="invoice-issuer"
          :save-label="$t('invoice.issuer.save')"
          :saved-label="$t('invoice.issuer.saved')"
          :readonly="!canManage"
        />
      </form>
      <section class="ion-margin-top">
        <h2
          class="invoice-issuer__title"
          data-testid="invoice-payment-title"
        >
          {{ $t('invoice.payment.title') }}
        </h2>
        <PaymentDetailsForm
          class="invoice-issuer__form"
          :issuer="issuer"
          :readonly="!canManage"
        />
      </section>
    </template>
  </AppPage>
</template>

<style scoped>
.invoice-issuer__title {
  margin: 0 0 0.35rem;
  font-size: 1.15rem;
}
.invoice-issuer__form {
  display: grid;
  gap: 14px;
  margin-top: 0.75rem;
}
</style>

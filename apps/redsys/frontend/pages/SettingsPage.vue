<script setup lang="ts">
// Redsys → Settings: the details of the bank's online terminal, the test or live environment and whether customers pay
// their check from their table's page, live. The secret key never comes back: once saved its field says «Saved» and is
// only typed to change it. «Save» sends a typed key first and then the rest, so the table payments go on in the same
// save as the first key. «You are in test…» shows where the server says a test payment charges nothing, not merely
// with the test environment chosen: elsewhere a test payment does charge the check.
import { InlineFeedback, SettingsFormFooter, useSettingsForm } from '@erplora/ui/components';
import { type ApiError, useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage } from '@erplora/ui/shell';
import { IonButton, IonInput, IonLabel, IonSegment, IonSegmentButton, IonSpinner, IonToggle } from '@ionic/vue';
import { computed, shallowRef } from 'vue';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import type { SettingsIn, SettingsOut } from '../../../../frontend/generated/operation-types/redsys';
import '../../../../base/frontend/settings.css';
import { readFailed } from '../../../../base/frontend/lib/live-read';

interface Form {
  merchant_code: string;
  terminal: string;
  key: string;
  environment: SettingsOut['environment'];
  table_payments: boolean;
  /** The server's, never set on the screen: what the key's field says, also right after a save. */
  key_saved: boolean;
}
type Changes = SettingsIn & { key?: string };
type InputEvent = CustomEvent<{ value?: string | null }>;

const DETAILS = [
  { field: 'merchant_code', label: 'redsys.settings.merchantCode', maxlength: 9 },
  { field: 'terminal', label: 'redsys.settings.terminal', maxlength: 3 },
] as const;
const ENVIRONMENTS: readonly SettingsOut['environment'][] = ['test', 'live'];
/** The line beside the environment that says why «Live» is off on a Hub that is not production. */
const LIVE_WHY = 'redsys-settings-environment-live-why';
/** What the server takes; Redsys's keys are 32 characters. */
const KEY_MAX_LENGTH = 256;

const tabs = useAppTabs('redsys');
const { data, status, refresh, error: readError } = useLive('redsys.settings.get', {});
const settingsForm = useSettingsForm(data, keyThenSettings(), { toForm });
const { form, original, fieldErrors, set } = settingsForm;
const testing = computed(
  () => original.value?.environment === 'test' && original.value.table_payments && data.value?.test_payments_charge === false,
);

function toForm(settings: SettingsOut): Form {
  const { merchant_code, terminal, environment, table_payments, key_saved } = settings;
  return { merchant_code, terminal, key: '', environment, table_payments, key_saved };
}

/** One save of the page: the key, if typed, by its own operation, then the rest, if any. */
function keyThenSettings() {
  const setKey = useCommand('redsys.settings.set_key');
  const update = useCommand('redsys.settings.update');
  const error = shallowRef<ApiError | null>(null);
  async function run({ key, ...rest }: Changes): Promise<SettingsOut> {
    error.value = null;
    let failed = setKey.error;
    try {
      const answer = key ? await setKey.run({ key }) : null;
      failed = update.error;
      return answer && !Object.keys(rest).length ? answer : await update.run(rest);
    } catch (failure) {
      error.value = failed.value;
      throw failure;
    }
  }
  return { run, pending: computed(() => setKey.pending.value || update.pending.value), error };
}

const typed = (event: InputEvent): string => String(event.detail.value ?? '');
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });
</script>

<template>
  <AppPage
    :title="$t('redsys.title')"
    :tabs="tabs"
    content-layout="detail"
  >
    <InlineFeedback
      v-if="status === 'reconnecting'"
      tone="warning"
      data-testid="redsys-settings-reconnecting"
    >
      {{ $t('redsys.settings.reconnecting') }}
    </InlineFeedback>
    <InlineFeedback
      v-if="readFailed(status, readError, data !== undefined) && !form"
      tone="danger"
      data-testid="redsys-settings-load-error"
      :heading="$t('redsys.settings.loadError')"
    >
      <template #actions>
        <ion-button
          size="small"
          fill="outline"
          data-testid="redsys-settings-retry"
          @click="refresh()"
        >
          {{ $t('redsys.settings.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <p
      v-else-if="!form || !data"
      data-testid="redsys-settings-loading"
    >
      <ion-spinner
        name="crescent"
        aria-hidden="true"
      />
      {{ $t('redsys.settings.loading') }}
    </p>
    <form
      v-else
      class="settings-card"
      data-testid="redsys-settings"
      novalidate
      @submit.prevent="settingsForm.save()"
    >
      <ion-input
        v-for="detail in DETAILS"
        :key="detail.field"
        :data-testid="`redsys-settings-${detail.field}`"
        :label="$t(detail.label)"
        label-placement="stacked"
        fill="outline"
        mode="md"
        inputmode="numeric"
        autocomplete="off"
        :maxlength="detail.maxlength"
        :value="form[detail.field]"
        :error-text="fieldErrors[detail.field]"
        :class="invalid(fieldErrors[detail.field])"
        @ion-input="set(detail.field, typed($event))"
      />
      <ion-input
        data-testid="redsys-settings-key"
        type="password"
        autocomplete="new-password"
        :label="$t('redsys.settings.key')"
        label-placement="stacked"
        fill="outline"
        mode="md"
        :maxlength="KEY_MAX_LENGTH"
        :placeholder="form.key_saved ? $t('redsys.settings.keySaved') : ''"
        :helper-text="$t('redsys.settings.keyHint')"
        :disabled="!data.key_storage_available"
        :value="form.key"
        :error-text="fieldErrors.key"
        :class="invalid(fieldErrors.key)"
        @ion-input="set('key', typed($event))"
      />
      <InlineFeedback
        v-if="!data.key_storage_available"
        tone="warning"
        data-testid="redsys-settings-key-unavailable"
      >
        {{ $t('redsys.settings.keyUnavailable') }}
      </InlineFeedback>
      <div class="settings-card__field">
        <p class="settings-card__label">
          {{ $t('redsys.settings.environment') }}
        </p>
        <ion-segment
          data-testid="redsys-settings-environment"
          :aria-label="$t('redsys.settings.environment')"
          :aria-describedby="data.live_allowed ? undefined : LIVE_WHY"
          :value="form.environment"
          @ion-change="set('environment', $event.detail.value as SettingsOut['environment'])"
        >
          <ion-segment-button
            v-for="environment in ENVIRONMENTS"
            :key="environment"
            :value="environment"
            :disabled="environment === 'live' && !data.live_allowed"
            :data-testid="`redsys-settings-environment-${environment}`"
          >
            <ion-label>{{ $t(`redsys.settings.environments.${environment}`) }}</ion-label>
          </ion-segment-button>
        </ion-segment>
        <p
          v-if="!data.live_allowed"
          :id="LIVE_WHY"
          class="settings-card__help"
          :data-testid="LIVE_WHY"
        >
          {{ $t('redsys.settings.liveOnlyOnProduction') }}
        </p>
      </div>
      <div class="settings-card__field">
        <ion-toggle
          data-testid="redsys-settings-table_payments"
          label-placement="end"
          justify="start"
          :checked="form.table_payments"
          @ion-change="set('table_payments', $event.detail.checked)"
        >
          {{ $t('redsys.settings.tablePayments') }}
        </ion-toggle>
        <p
          class="settings-card__help"
          data-testid="redsys-settings-table_payments-hint"
        >
          {{ $t('redsys.settings.tablePaymentsHint') }}
        </p>
      </div>
      <InlineFeedback
        v-if="testing"
        tone="warning"
        data-testid="redsys-settings-testing"
      >
        {{ $t('redsys.settings.testing') }}
      </InlineFeedback>
      <SettingsFormFooter
        :settings="settingsForm"
        testid="redsys-settings"
        :save-label="$t('redsys.settings.save')"
        :saved-label="$t('redsys.settings.saved')"
        :error-heading="$t('redsys.settings.saveError')"
        spinner
      />
    </form>
  </AppPage>
</template>

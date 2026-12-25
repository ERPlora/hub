<script setup lang="ts">
// VeriFactu → Configuration (VERIFACTU-F02–F06, F34): «VeriFactu configuration» with
// the two routes as tabs. «ERPlora files for you» (opens by default): «Representation authorisation», its state (not
// signed, under review, approved, returned with the review's note, revoked) and the procedure to sign it and send it
// from here (`RepresentationGrant`); what the account has not sent yet is said so. On ERPlora's own business, whose
// records its seal presents in its own name, the tab only says so: there is nothing to sign. «My certificate»: «Loaded» /
// «Not loaded», holder, its tax ID, kind, uploaded and expiry dates and the warning when the server says it expires soon
// (or that it expired); who configures VeriFactu uploads the .p12/.pfx here with its password («Upload the certificate») or
// removes it («Remove», asking first in a card). When ERPlora's route is unavailable, the tabs and authorisation
// disappear and the certificate is the only card, with an explicit status and no warning in testing.
// It is kept encrypted in the hub's database and never shown again.
// Outside Spain VeriFactu is not for the business: «VeriFactu is only for businesses in Spain.» is the one reason said,
// with no authorisation to sign and no certificate to upload, only the certificate's state.
import { FilePicker, formatDateTime, InlineFeedback, StatusPill, useConfirm } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage, HubIcon, toastSuccess, useSession } from '@erplora/ui/shell';
import { IonButton, IonInput, IonLabel, IonSegment, IonSegmentButton, IonSpinner } from '@ionic/vue';
import { computed, shallowRef, useTemplateRef } from 'vue';

import PageNotices from '../components/PageNotices.vue';
import RepresentationGrant from '../components/RepresentationGrant.vue';
import OwnCertificateProof from '../components/OwnCertificateProof.vue';
import OwnCertificateStatus from '../components/OwnCertificateStatus.vue';
import { useLocale, useT } from '../composables/useT';
import { fileToBase64 } from '../lib/files';
import { refusal } from '../lib/refusal';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';

const tabs = useAppTabs('verifactu');

/** A business certificate weighs a few KB; anything over 1 MB is not one. */
const MAX_CERTIFICATE_BYTES = 1024 * 1024;

const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
const session = useSession();
const canConfigure = computed(() => session.can('verifactu.configure'));
const { confirm } = useConfirm();
const tab = shallowRef<'erplora' | 'own'>('erplora');

const { data: config, status, error } = useLive('verifactu.config.get', () => ({}));
const upload = useCommand('verifactu.certificate.upload');
const remove = useCommand('verifactu.certificate.remove');
const busy = computed(() => upload.pending.value || remove.pending.value);
const outsideSpain = computed(() => !!config.value?.live_blockers.some((reason) => reason.code === 'outside_spain'));

const certPicker = useTemplateRef<{ open: () => void }>('certPicker');
const picked = shallowRef<File | null>(null);
const password = shallowRef('');
const problem = shallowRef<string | null>(null);

const date = (value: string | null | undefined) => (value ? formatDateTime(value, locale.value, { timeZone: zone.value }) : '—');

const expiry = computed(() => {
  const cert = config.value?.own_certificate;
  if (!cert?.loaded || cert.expires_in_days === null) return null;
  if (cert.expires_in_days < 0) return { tone: 'danger' as const, text: t('verifactu.config.expired') };
  if (cert.expires_soon) return { tone: 'warning' as const, text: t('verifactu.config.expiresSoon', { n: cert.expires_in_days }) };
  return null;
});

/** Whether the AEAT's test environment accepted the certificate matters while going live is ahead: in testing. */
const proofShown = computed(() => config.value?.environment === 'testing' && config.value.own_certificate.loaded);
const proofNotice = computed(() => {
  const cert = config.value?.own_certificate;
  if (!proofShown.value || !cert || cert.aeat_proof === 'accepted') return null;
  if (cert.aeat_proof === 'rejected') return { tone: 'danger' as const, text: cert.aeat_proof_detail };
  return { tone: 'info' as const, text: t('verifactu.config.proof.untestedNote') };
});

function onPick([file]: File[]): void {
  picked.value = file;
  problem.value = null;
}

async function uploadCertificate(): Promise<void> {
  problem.value = null;
  const file = picked.value;
  if (!file) {
    problem.value = t('verifactu.config.noFile');
    return;
  }
  if (file.size > MAX_CERTIFICATE_BYTES) {
    problem.value = t('verifactu.config.tooLarge');
    return;
  }
  let p12: string;
  try {
    p12 = await fileToBase64(file);
  } catch {
    problem.value = t('verifactu.config.unreadableFile');
    return;
  }
  let out;
  try {
    out = await upload.run({ p12_base64: p12, password: password.value });
  } catch {
    problem.value = refusal(upload.error.value, t('verifactu.config.uploadFailed'))?.message ?? t('verifactu.config.uploadFailed');
    return;
  }
  picked.value = null;
  password.value = '';
  toastSuccess(t('verifactu.config.uploadedToast', { holder: out.own_certificate.holder, taxId: out.own_certificate.holder_tax_id }));
}

/** What removing the certificate does to the records: in testing they keep going out; live, the fixed route says. */
const removeMessage = computed(() => {
  if (config.value?.environment !== 'production') return 'verifactu.config.removeMessage';
  return config.value.route === 'own' ? 'verifactu.config.removeMessageOwn' : 'verifactu.config.removeMessageSeal';
});

async function removeCertificate(): Promise<void> {
  problem.value = null;
  const yes = await confirm({
    title: t('verifactu.config.removeTitle'),
    message: t(removeMessage.value),
    confirmLabel: t('verifactu.config.remove'),
    cancelLabel: t('verifactu.cancel'),
    tone: 'danger',
  });
  if (!yes) return;
  try {
    await remove.run({});
  } catch {
    problem.value = refusal(remove.error.value, t('verifactu.config.removeFailed'))?.message ?? t('verifactu.config.removeFailed');
    return;
  }
  toastSuccess(t('verifactu.config.removedToast'));
}
</script>

<template>
  <AppPage
    :title="$t('verifactu.config.title')"
    :tabs="tabs"
    :tabs-label="$t('verifactu.tabs.label')"
    content-layout="detail"
  >
    <PageNotices
      testid="verifactu-config"
      :status="status"
      :error="error"
    />
    <div
      v-if="!config && status === 'loading'"
      class="ion-text-center ion-padding"
    >
      <ion-spinner />
    </div>
    <template v-if="config">
      <InlineFeedback
        v-if="outsideSpain"
        tone="warning"
        data-testid="verifactu-config-outside-spain"
      >
        {{ $t('verifactu.onlyInSpain') }}
      </InlineFeedback>
      <ion-segment
        v-if="config.erplora_route_available"
        :value="tab"
        mode="md"
        scrollable
        @ion-change="tab = $event.detail.value as 'erplora' | 'own'"
      >
        <ion-segment-button
          value="erplora"
          data-testid="verifactu-config-tab-erplora"
          @click="tab = 'erplora'"
        >
          <ion-label>{{ $t('verifactu.config.erplora') }}</ion-label>
        </ion-segment-button>
        <ion-segment-button
          value="own"
          data-testid="verifactu-config-tab-own"
          @click="tab = 'own'"
        >
          <ion-label>{{ $t('verifactu.config.own') }}</ion-label>
        </ion-segment-button>
      </ion-segment>

      <section
        v-if="config.erplora_route_available && tab === 'erplora'"
        class="verifactu-config__panel"
        data-testid="verifactu-config-erplora"
      >
        <InlineFeedback
          v-if="config.presents_own_records"
          tone="success"
          data-testid="verifactu-config-own-records"
        >
          {{ $t('verifactu.ownRecords') }}
        </InlineFeedback>
        <template v-else-if="!outsideSpain">
          <InlineFeedback
            v-if="!config.synced_at"
            tone="info"
            data-testid="verifactu-config-not-synced"
          >
            {{ $t('verifactu.config.notSynced') }}
          </InlineFeedback>
          <RepresentationGrant
            :config="config"
            :can-configure="canConfigure"
          />
        </template>
      </section>

      <article
        v-else
        class="verifactu-config__panel"
        :class="{ 'verifactu-config__panel--sole': !config.erplora_route_available }"
        data-testid="verifactu-config-own"
      >
        <div :class="{ 'verifactu-config__cert-heading': !config.erplora_route_available }">
          <h3>{{ $t('verifactu.config.certTitle') }}</h3>
          <OwnCertificateStatus
            v-if="!config.erplora_route_available"
            testid="verifactu-config-cert-status"
            :certificate="config.own_certificate"
          />
        </div>
        <p
          v-if="!config.erplora_route_available && !config.own_certificate.loaded && !outsideSpain"
          class="verifactu-config__intro"
          :data-testid="config.environment === 'testing' ? 'verifactu-config-testing-note' : 'verifactu-config-production-note'"
        >
          {{ $t(config.environment === 'testing' ? 'verifactu.config.testingNote' : 'verifactu.config.productionNote') }}
        </p>
        <div data-testid="verifactu-config-cert">
          <StatusPill
            v-if="config.erplora_route_available"
            :tone="config.own_certificate.loaded ? 'success' : 'neutral'"
            :label="config.own_certificate.loaded ? $t('verifactu.config.loaded') : $t('verifactu.config.notLoaded')"
          />
          <dl
            v-if="config.own_certificate.loaded"
            class="verifactu-config__fields"
          >
            <dt>{{ $t('verifactu.config.holder') }}</dt>
            <dd>{{ config.own_certificate.holder || '—' }}</dd>
            <dt>{{ $t('verifactu.config.holderTaxId') }}</dt>
            <dd>{{ config.own_certificate.holder_tax_id || '—' }}</dd>
            <dt>{{ $t('verifactu.config.kind.label') }}</dt>
            <dd>{{ config.own_certificate.kind ? $t(`verifactu.config.kind.${config.own_certificate.kind}`) : '—' }}</dd>
            <dt>{{ $t('verifactu.config.uploaded') }}</dt>
            <dd>{{ date(config.own_certificate.uploaded_at) }}</dd>
            <dt>{{ $t('verifactu.config.expires') }}</dt>
            <dd>{{ date(config.own_certificate.expires_at) }}</dd>
            <template v-if="proofShown">
              <dt>{{ $t('verifactu.config.proof.label') }}</dt>
              <dd>
                <OwnCertificateProof
                  testid="verifactu-config-cert-proof"
                  :certificate="config.own_certificate"
                />
              </dd>
            </template>
          </dl>
        </div>
        <InlineFeedback
          v-if="proofNotice"
          :tone="proofNotice.tone"
          data-testid="verifactu-config-proof"
        >
          {{ proofNotice.text }}
        </InlineFeedback>
        <InlineFeedback
          v-if="expiry"
          :tone="expiry.tone"
          data-testid="verifactu-config-expiry"
        >
          {{ expiry.text }}
        </InlineFeedback>
        <div
          v-if="canConfigure && !outsideSpain"
          class="verifactu-config__upload"
          data-testid="verifactu-config-cert-form"
        >
          <p class="verifactu-config__note">
            {{ $t('verifactu.config.certHint') }}
          </p>
          <div class="verifactu-config__file">
            <ion-button
              fill="outline"
              data-testid="verifactu-config-cert-choose"
              :disabled="busy"
              @click="certPicker?.open()"
            >
              <HubIcon
                slot="start"
                name="ion:key-outline"
              />
              {{ $t('verifactu.config.choose') }}
            </ion-button>
            <span
              v-if="picked"
              data-testid="verifactu-config-cert-picked"
            >{{ picked.name }}</span>
            <FilePicker
              ref="certPicker"
              :title="$t('verifactu.config.choose')"
              accept=".p12,.pfx"
              testid="verifactu-config-cert-file"
              @files="onPick"
            />
          </div>
          <ion-input
            type="password"
            mode="md"
            fill="outline"
            label-placement="floating"
            autocomplete="off"
            data-testid="verifactu-config-cert-password"
            :label="$t('verifactu.config.password')"
            :value="password"
            @ion-input="password = String($event.detail.value ?? '')"
          />
          <InlineFeedback
            v-if="problem"
            tone="danger"
            answers
            data-testid="verifactu-config-cert-error"
          >
            {{ problem }}
          </InlineFeedback>
          <div class="verifactu-config__actions">
            <ion-button
              data-testid="verifactu-config-cert-upload"
              :disabled="busy"
              @click="uploadCertificate"
            >
              {{ upload.pending.value ? $t('verifactu.config.uploading') : $t('verifactu.config.upload') }}
            </ion-button>
            <ion-button
              v-if="config.own_certificate.loaded"
              fill="outline"
              color="danger"
              data-testid="verifactu-config-cert-remove"
              :disabled="busy"
              @click="removeCertificate"
            >
              {{ $t('verifactu.config.remove') }}
            </ion-button>
          </div>
        </div>
        <p
          class="verifactu-config__note"
          data-testid="verifactu-config-keys"
        >
          {{ $t(config.erplora_route_available ? 'verifactu.config.keysNote' : 'verifactu.config.keysNoteOwn') }}
        </p>
      </article>
    </template>
  </AppPage>
</template>

<style scoped>
.verifactu-config__panel {
  margin: 1rem 0;
}
.verifactu-config__panel--sole {
  container-type: inline-size;
  max-width: 44rem;
  padding: 1.25rem;
  border: 1px solid var(--ion-color-light-shade, #e4e1d8);
  border-radius: 12px;
}
.verifactu-config__panel h3 {
  margin: 0 0 0.5rem;
  font-size: 0.95rem;
}
.verifactu-config__cert-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.verifactu-config__panel--sole .verifactu-config__cert-heading h3 {
  margin: 0;
  font-size: 1.05rem;
}
.verifactu-config__intro {
  margin: 0.75rem 0 0;
}
.verifactu-config__fields {
  display: grid;
  grid-template-columns: minmax(8rem, max-content) minmax(0, 1fr);
  gap: 0.25rem 1rem;
  margin: 0.75rem 0 0;
}
.verifactu-config__fields dt {
  color: var(--ion-color-medium, #8a8577);
}
.verifactu-config__fields dd {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
}
.verifactu-config__note {
  color: var(--ion-color-medium, #8a8577);
  font-size: 0.85rem;
}
.verifactu-config__upload {
  display: grid;
  gap: 0.75rem;
  max-width: 32rem;
  margin: 1rem 0;
}
.verifactu-config__file {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}
.verifactu-config__file ion-button,
.verifactu-config__actions ion-button {
  margin: 0;
}
.verifactu-config__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
@container (max-width: 30rem) {
  .verifactu-config__fields {
    grid-template-columns: minmax(0, 1fr);
  }
  .verifactu-config__fields dd {
    margin-bottom: 0.5rem;
  }
}
</style>

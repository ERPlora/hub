<script setup lang="ts">
// Microsoft's brand asks for its logo beside «Sign in with Microsoft». The approval link is never printed: it is long
// and only the organization's administrator needs it.
import { InlineFeedback } from '@erplora/ui/components';
import type { ApiError } from '@erplora/ui/sdk';
import { HubIcon, toastError, toastSuccess } from '@erplora/ui/shell';
import { IonButton, IonSpinner } from '@ionic/vue';
import { ref } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';
import microsoftLogo from '../assets/microsoft-logo.svg';
import { useMicrosoftSignIn } from '../composables/useMicrosoftSignIn';

const props = withDefaults(
  defineProps<{ address: string; accountId?: string; approvalMessage?: string; adminConsentUrl?: string | null }>(),
  { accountId: undefined, approvalMessage: '', adminConsentUrl: null },
);

const t = useT();
const signIn = useMicrosoftSignIn();
const failure = ref<ApiError | null>(null);

async function start(): Promise<void> {
  failure.value = null;
  try {
    await signIn.start(props.accountId ? { address: props.address, accountId: props.accountId } : { address: props.address });
  } catch (error) {
    failure.value = error as ApiError;
  }
}

async function copyConsent(): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.adminConsentUrl ?? '');
    toastSuccess(t('email_inbox.microsoft.linkCopied'));
  } catch {
    toastError(t('email_inbox.microsoft.linkNotCopied'));
  }
}
</script>

<template>
  <div
    class="ep-form-fields"
    data-testid="email-inbox-microsoft"
  >
    <InlineFeedback
      v-if="approvalMessage && adminConsentUrl"
      tone="warning"
      role="alert"
      data-testid="email-inbox-microsoft-approval"
    >
      <p>{{ approvalMessage }}</p>
      <!-- Under the words, not in the notice's actions: beside them, a wide window squeezes the words into a column. -->
      <ion-button
        class="ion-margin-top"
        fill="outline"
        size="small"
        data-testid="email-inbox-microsoft-copy-consent"
        @click="copyConsent"
      >
        <HubIcon
          slot="start"
          name="ion:copy-outline"
        />
        {{ t('email_inbox.microsoft.copyConsent') }}
      </ion-button>
    </InlineFeedback>
    <ion-button
      expand="block"
      fill="outline"
      color="medium"
      data-testid="email-inbox-microsoft-sign-in"
      :disabled="signIn.busy.value"
      @click="start"
    >
      <ion-spinner
        v-if="signIn.busy.value"
        slot="start"
        name="crescent"
        aria-hidden="true"
      />
      <img
        v-else
        class="ion-margin-end"
        :src="microsoftLogo"
        alt=""
        width="21"
        height="21"
      >
      {{ t('email_inbox.microsoft.signIn') }}
    </ion-button>
    <InlineFeedback
      v-if="failure"
      tone="danger"
      role="alert"
      data-testid="email-inbox-microsoft-error"
    >
      {{ failure.message }}
    </InlineFeedback>
  </div>
</template>

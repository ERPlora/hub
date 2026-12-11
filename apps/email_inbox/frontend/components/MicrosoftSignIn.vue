<script setup lang="ts">
// «Sign in with Microsoft»: Microsoft's logo with its words, as Microsoft's brand asks. Pressed, the page leaves for
// Microsoft's (`useMicrosoftSignIn`), for the address or the account signed in again, and the platform's return brings
// the answer back to Settings; a refusal stays in the window. A work account is told an administrator may have to
// approve ERPlora, with the link to send them, and how a shared mailbox signs in.
import { CopyField, InlineFeedback } from '@erplora/ui/components';
import type { ApiError } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { IonButton, IonSpinner } from '@ionic/vue';
import { ref } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';
import microsoftLogo from '../assets/microsoft-logo.svg';
import { useMicrosoftSignIn } from '../composables/useMicrosoftSignIn';

const props = withDefaults(
  defineProps<{ address: string; kind: 'work' | 'personal'; accountId?: string; adminConsentUrl?: string | null }>(),
  { accountId: undefined, adminConsentUrl: null },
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
</script>

<template>
  <div
    class="ep-form-fields"
    data-testid="email-inbox-microsoft"
  >
    <p>{{ t('email_inbox.microsoft.accounts') }}</p>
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
    <template v-if="kind === 'work'">
      <InlineFeedback
        tone="info"
        :heading="t('email_inbox.microsoft.approval.heading')"
        data-testid="email-inbox-microsoft-approval"
      >
        <p>{{ t('email_inbox.microsoft.approval.text') }}</p>
        <CopyField
          v-if="adminConsentUrl"
          class="ion-margin-top"
          testid="email-inbox-microsoft-consent"
          :value="adminConsentUrl"
          @copied="toastSuccess"
        />
      </InlineFeedback>
      <p data-testid="email-inbox-microsoft-shared">
        {{ t('email_inbox.microsoft.shared') }}
      </p>
    </template>
  </div>
</template>

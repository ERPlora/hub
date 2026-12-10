<script setup lang="ts">
// Google takes no usual password from another program: the steps to create an app password, in their order, and the
// button that opens Google's page where it is created (in another tab, or the system browser in the app).
import { InlineFeedback } from '@erplora/ui/components';
import { HubIcon, openExternalLink } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';

import { useT } from '../../../../base/frontend/lib/translate';

const APP_PASSWORDS = 'https://myaccount.google.com/apppasswords';
const STEPS = ['verification', 'page', 'create', 'paste'] as const;

const t = useT();
</script>

<template>
  <InlineFeedback
    tone="info"
    :heading="t('email_inbox.connect.google.title')"
    data-testid="email-inbox-connect-google"
  >
    <ol class="ei-google__steps">
      <li
        v-for="step in STEPS"
        :key="step"
      >
        {{ t(`email_inbox.connect.google.steps.${step}`) }}
      </li>
    </ol>
    <template #actions>
      <ion-button
        size="small"
        :href="APP_PASSWORDS"
        target="_blank"
        rel="noopener noreferrer"
        data-testid="email-inbox-connect-google-app-passwords"
        @click="openExternalLink(APP_PASSWORDS, $event)"
      >
        <HubIcon
          slot="start"
          name="ion:open-outline"
        />
        {{ t('email_inbox.connect.google.open') }}
      </ion-button>
    </template>
  </InlineFeedback>
</template>

<style scoped>
.ei-google__steps {
  margin: 0;
  padding-inline-start: 1.25rem;
}
.ei-google__steps li + li {
  margin-top: 4px;
}
</style>

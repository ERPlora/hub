<script setup lang="ts">
// Google takes no usual password from another program: the steps to create an app password, in their order, and the
// button that opens Google's page where it is created (in another tab, or the system browser in the app).
import { InlineFeedback } from '@erplora/ui/components';
import { openExternalLink } from '@erplora/ui/shell';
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
    <!-- Under the steps, not in the notice's actions: beside them, a narrow window squeezes the steps into a column. -->
    <ion-button
      class="ei-google__open"
      fill="outline"
      size="small"
      :href="APP_PASSWORDS"
      target="_blank"
      rel="noopener noreferrer"
      data-testid="email-inbox-connect-google-app-passwords"
      @click="openExternalLink(APP_PASSWORDS, $event)"
    >
      {{ t('email_inbox.connect.google.open') }}
    </ion-button>
  </InlineFeedback>
</template>

<style scoped>
.ei-google__steps {
  margin: 4px 0 0;
  padding-inline-start: 1.25rem;
  list-style: decimal;
}
.ei-google__steps li + li {
  margin-top: 4px;
}
.ei-google__open {
  min-height: var(--ep-touch-min);
  margin: 8px 0 0;
  white-space: normal;
}
</style>

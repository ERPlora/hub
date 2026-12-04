<script setup lang="ts">
// The inbox with no account to show: none connected (connect the first, or whom to ask) or none the person sees.
import { EmptyState } from '@erplora/ui/components';
import { useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';
import { useRouter } from 'vue-router';

defineProps<{ reason: 'none' | 'no_access' }>();
const emit = defineEmits<{ connect: [] }>();

const SETTINGS = '/email_inbox/settings';
const session = useSession();
const router = useRouter();
const canConfigure = computed(() => session.can('email_inbox.configure'));
</script>

<template>
  <EmptyState
    v-if="reason === 'none'"
    class="ei-empty"
    data-testid="email-inbox-no-accounts"
    icon="mail-outline"
    :heading="$t('email_inbox.inbox.noAccounts')"
    :message="canConfigure ? undefined : $t('email_inbox.inbox.askToConnect')"
  >
    <template
      v-if="canConfigure"
      #action
    >
      <ion-button
        data-testid="email-inbox-connect-first"
        @click="emit('connect')"
      >
        {{ $t('email_inbox.accounts.connect') }}
      </ion-button>
    </template>
  </EmptyState>
  <EmptyState
    v-else
    class="ei-empty"
    data-testid="email-inbox-no-access"
    icon="mail-outline"
    :heading="$t('email_inbox.inbox.noAccess')"
  >
    <template
      v-if="canConfigure"
      #action
    >
      <ion-button
        data-testid="email-inbox-no-access-settings"
        @click="router.push(SETTINGS)"
      >
        {{ $t('email_inbox.inbox.goToSettings') }}
      </ion-button>
    </template>
  </EmptyState>
</template>

<style scoped>
.ei-empty {
  flex: 1 1 auto;
  justify-content: center;
}
</style>

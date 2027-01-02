<script lang="ts">
import type { ApiError } from '@erplora/ui/sdk';

/** The failures that replace the list with a notice: the app is off here, or the person may not look. */
export type BlockingError = 'app_inactive' | 'permission_denied';

export function blockingError(error: ApiError | null | undefined): BlockingError | null {
  return error?.code === 'app_inactive' || error?.code === 'permission_denied' ? error.code : null;
}
</script>

<script setup lang="ts">
// The notices above the inbox: the live connection coming back; the app off or no permission, in place of the list;
// and, per account, a refused password or a Microsoft permission that stopped working (with «Go to Settings» for
// whoever configures), or a server that has not answered for over an hour.
import { InlineFeedback } from '@erplora/ui/components';
import type { LiveStatus } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed } from 'vue';
import { useRouter } from 'vue-router';

import type { EmailAccountOut } from '../../../../frontend/generated/operation-types/email_inbox';

const SETTINGS = '/email_inbox/settings';
const HOUR = 60 * 60 * 1000;

const props = withDefaults(
  defineProps<{ status: LiveStatus; error: ApiError | null; accounts: readonly EmailAccountOut[]; now?: Date }>(),
  { now: undefined },
);

const router = useRouter();
const session = useSession();
const canConfigure = computed(() => session.can('email_inbox.configure'));
const blocked = computed(() => blockingError(props.error));
const rejected = computed(() => props.accounts.filter((row) => row.status === 'password_rejected'));
const silent = computed(() => {
  const now = (props.now ?? new Date()).getTime();
  return props.accounts.filter(
    (row) => row.status === 'unreachable' && row.unreachable_since && now - new Date(row.unreachable_since).getTime() > HOUR,
  );
});
</script>

<template>
  <InlineFeedback
    v-if="status === 'reconnecting'"
    tone="warning"
    data-testid="email-inbox-reconnecting"
  >
    {{ $t('email_inbox.live.reconnecting') }}
  </InlineFeedback>
  <InlineFeedback
    v-if="blocked"
    tone="warning"
    :data-testid="blocked === 'app_inactive' ? 'email-inbox-inactive' : 'email-inbox-forbidden'"
    :heading="blocked === 'app_inactive' ? $t('email_inbox.live.appInactive') : $t('email_inbox.noPermission')"
  >
    {{ error?.message }}
  </InlineFeedback>
  <InlineFeedback
    v-for="row in rejected"
    :key="`password-${row.id}`"
    tone="danger"
    :data-testid="`email-inbox-password-${row.id}`"
  >
    {{ $t(row.transport === 'graph' ? 'email_inbox.inbox.signedOut' : 'email_inbox.inbox.passwordRejected', { address: row.address }) }}
    <template
      v-if="canConfigure"
      #actions
    >
      <a
        class="ei-notice-link"
        data-testid="email-inbox-go-to-settings"
        :href="SETTINGS"
        @click.prevent="router.push(SETTINGS)"
      >{{ $t('email_inbox.inbox.goToSettings') }}</a>
    </template>
  </InlineFeedback>
  <InlineFeedback
    v-for="row in silent"
    :key="`silent-${row.id}`"
    tone="warning"
    :data-testid="`email-inbox-unreachable-${row.id}`"
  >
    {{ $t('email_inbox.inbox.unreachable', { address: row.address }) }}
  </InlineFeedback>
</template>

<style scoped>
.ei-notice-link {
  color: var(--ion-color-primary);
  font-weight: 600;
}
</style>

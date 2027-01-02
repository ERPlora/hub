<script setup lang="ts">
// «Correct» an account: its password and its servers, as Settings knows them, tried with the server by «Save».
import { FormModal } from '@erplora/ui/components';
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { ref, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import { useT } from '../../../../base/frontend/lib/translate';
import { emptyServers, serversOf } from '../lib/servers';
import type { EmailAccountOut, EmailAccountUpdateIn } from '../../../../frontend/generated/operation-types/email_inbox';
import PasswordField from './PasswordField.vue';
import ServerFields from './ServerFields.vue';

const TESTID = 'email-inbox-fix';

const props = defineProps<{ account: EmailAccountOut | null }>();
const open = defineModel<boolean>('open', { required: true });

const t = useT();
const update = useCommand('email_inbox.account.update');
const password = ref('');
const servers = ref<Omit<EmailAccountUpdateIn, 'account_id' | 'password'>>(emptyServers(''));
const failure = ref<ApiError | null>(null);

watch(
  open,
  (now) => {
    if (!now || !props.account) return;
    password.value = '';
    servers.value = serversOf(props.account);
    failure.value = null;
  },
  { immediate: true },
);
const canDismiss = useUnsavedFormOnOpen(TESTID, () => ({ password: password.value, servers: servers.value }), open);

async function save(): Promise<void> {
  if (!props.account) return;
  failure.value = null;
  try {
    await update.run({ account_id: props.account.id, password: password.value, ...servers.value });
    open.value = false;
  } catch (error) {
    failure.value = error as ApiError;
  }
}
</script>

<template>
  <FormModal
    v-model:open="open"
    size="md"
    phone-layout="fullscreen"
    :testid="TESTID"
    :title="t('email_inbox.fix.title', { address: account?.address ?? '' })"
    :submit-label="t('email_inbox.save')"
    :pending="update.pending.value"
    :error="failure"
    :can-dismiss="canDismiss"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div class="ei-fix">
        <PasswordField
          v-model="password"
          autocomplete="new-password"
          data-testid="email-inbox-fix-password"
          :label="t('email_inbox.fix.password')"
          :error="fieldErrors.password"
        />
        <ServerFields
          v-model="servers"
          :errors="fieldErrors"
        />
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.ei-fix {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
</style>

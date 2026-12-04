<script setup lang="ts">
// «Correct» an account: its password and its servers, as Settings knows them, tried with the server by «Save».
import { FormModal } from '@erplora/ui/components';
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { IonInput, IonInputPasswordToggle } from '@ionic/vue';
import { ref, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import { useT } from '../../../../base/frontend/lib/translate';
import { emptyServers, serversOf } from '../lib/servers';
import type { AccountOut, AccountServers } from '../operations/accounts';
import ServerFields from './ServerFields.vue';

const TESTID = 'email-inbox-fix';

const props = defineProps<{ account: AccountOut | null }>();
const open = defineModel<boolean>('open', { required: true });

const t = useT();
const update = useCommand('email_inbox.account.update');
const password = ref('');
const servers = ref<AccountServers>(emptyServers(''));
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
        <ion-input
          v-model="password"
          mode="md"
          fill="outline"
          label-placement="floating"
          type="password"
          autocomplete="new-password"
          name="password"
          data-testid="email-inbox-fix-password"
          :label="t('email_inbox.fix.password')"
          :error-text="fieldErrors.password"
          :class="{ 'ion-invalid ion-touched': fieldErrors.password }"
        >
          <ion-input-password-toggle
            slot="end"
            :show-label="t('email_inbox.connect.showPassword')"
            :hide-label="t('email_inbox.connect.hidePassword')"
          />
        </ion-input>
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

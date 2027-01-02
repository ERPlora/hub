<script setup lang="ts">
// «Who sees it» of a connected account: the team, with the people who see it now on and whoever connected it fixed;
// «Save» sends the whole list.
import { FormModal } from '@erplora/ui/components';
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { ref, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import { useT } from '../../../../base/frontend/lib/translate';
import type { EmailAccountOut } from '../../../../frontend/generated/operation-types/email_inbox';
import AccessPicker from './AccessPicker.vue';

const TESTID = 'email-inbox-access-window';

const props = defineProps<{ account: EmailAccountOut | null }>();
const open = defineModel<boolean>('open', { required: true });

const t = useT();
const setAccess = useCommand('email_inbox.account.set_access');
const people = ref<string[]>([]);
const failure = ref<ApiError | null>(null);

watch(
  open,
  (now) => {
    if (!now) return;
    people.value = (props.account?.people ?? []).map((person) => person.id);
    failure.value = null;
  },
  { immediate: true },
);
const canDismiss = useUnsavedFormOnOpen(TESTID, () => [...people.value].sort(), open);

async function save(): Promise<void> {
  if (!props.account) return;
  failure.value = null;
  try {
    await setAccess.run({ account_id: props.account.id, people: people.value });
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
    :title="t('email_inbox.access.title')"
    :submit-label="t('email_inbox.save')"
    :pending="setAccess.pending.value"
    :error="failure"
    :can-dismiss="canDismiss"
    @submit="save"
  >
    <AccessPicker
      v-if="account"
      v-model="people"
      :fixed="account.connected_by?.id ?? ''"
    />
  </FormModal>
</template>

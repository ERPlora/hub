<script setup lang="ts">
// The mark of a conversation before its subject in the list: «Draft» on the person's own reply being written, «Draft by
// Marta» on somebody else's; without one, «Scheduled» when an email is scheduled in it, or «Not sent» when one could not
// leave.
import { useSession } from '@erplora/ui/shell';
import { computed } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';

const props = withDefaults(
  defineProps<{ authorId: string | null | undefined; authorName: string | undefined; scheduledState?: '' | 'scheduled' | 'failed' }>(),
  { scheduledState: '' },
);

const t = useT();
const session = useSession();
const said = computed(() => {
  if (props.authorId) {
    return props.authorId === session.user.value?.id ? t('email_inbox.inbox.draft') : t('email_inbox.inbox.draftBy', { name: props.authorName ?? '' });
  }
  if (props.scheduledState === 'failed') return t('email_inbox.inbox.notSentMark');
  return props.scheduledState === 'scheduled' ? t('email_inbox.inbox.scheduledMark') : '';
});
const kind = computed(() => (props.authorId ? '' : `ei-draft-mark--${props.scheduledState}`));
</script>

<template>
  <span
    v-if="said"
    class="ei-draft-mark"
    :class="kind"
    data-testid="email-inbox-draft-mark"
  >{{ said }}</span>
</template>

<style scoped>
.ei-draft-mark {
  color: var(--ep-warning-text);
  font-weight: 700;
}
.ei-draft-mark--scheduled {
  color: var(--ep-primary-text);
}
.ei-draft-mark--failed {
  color: var(--ep-danger-text);
}
</style>

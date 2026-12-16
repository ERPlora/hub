<script setup lang="ts">
// The mark of a conversation with a reply being written, before its subject in the list: «Draft» on the person's own,
// «Draft by Marta» on somebody else's.
import { useSession } from '@erplora/ui/shell';
import { computed } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';

const props = defineProps<{ authorId: string | null | undefined; authorName: string | undefined }>();

const t = useT();
const session = useSession();
const said = computed(() =>
  props.authorId === session.user.value?.id ? t('email_inbox.inbox.draft') : t('email_inbox.inbox.draftBy', { name: props.authorName ?? '' }),
);
</script>

<template>
  <span
    v-if="authorId"
    class="ei-draft-mark"
    data-testid="email-inbox-draft-mark"
  >{{ said }}</span>
</template>

<style scoped>
.ei-draft-mark {
  color: var(--ep-warning-text);
  font-weight: 700;
}
</style>

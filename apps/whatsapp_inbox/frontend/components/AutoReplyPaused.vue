<script setup lang="ts">
// The automatic answer keeps quiet in the conversation because a person of the team has it (WHATSAPP_INBOX-F41): until
// when, and the button to resume it before. It goes away by itself at that time.
import { InlineFeedback } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { useBefore } from '../composables/useBefore';
import { formatMessageTime } from '../lib/format';

const props = withDefaults(
  defineProps<{
    /** When the pause ends; `null` when there is none. */
    until: string | null;
    pending?: boolean;
    /** «Now»; the device's clock unless a test pins it. */
    now?: Date;
  }>(),
  { pending: false, now: undefined },
);
const emit = defineEmits<{ resume: [] }>();

const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
const now = () => props.now ?? new Date();
const paused = useBefore(() => props.until, now);
const time = computed(() =>
  formatMessageTime(props.until, { locale: locale.value, yesterday: t('whatsapp_inbox.yesterday'), withTime: true, now: now(), timeZone: zone.value }),
);
</script>

<template>
  <InlineFeedback
    v-if="paused"
    data-testid="whatsapp-inbox-auto-reply-paused"
  >
    {{ $t('whatsapp_inbox.conversation.autoReplyPaused', { time }) }}
    <template #actions>
      <ion-button
        size="small"
        fill="clear"
        :disabled="pending"
        :aria-label="$t('whatsapp_inbox.conversation.autoReplyResume')"
        :title="$t('whatsapp_inbox.conversation.autoReplyResume')"
        data-testid="whatsapp-inbox-auto-reply-resume"
        @click="emit('resume')"
      >
        <HubIcon
          slot="icon-only"
          name="ion:play"
        />
      </ion-button>
    </template>
  </InlineFeedback>
</template>

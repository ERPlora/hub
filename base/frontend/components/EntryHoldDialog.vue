<script setup lang="ts">
// «Another device will be signed out» on the Access page (BASE-F57): the entry waits until the person enters anyway or
// cancels. «Upgrade plan» sells, so only on the web (surface.ts), and its click goes out by `openExternalLink`.
import { type ConfirmConsequence, ConfirmDialog, type FormModalError } from '@erplora/ui/components';
import { ApiError } from '@erplora/ui/sdk';
import { openExternalLink, useSurface } from '@erplora/ui/shell';
import { computed } from 'vue';

import type { HeldDevice, HeldEntry } from '../lib/held-entry';
import { useBaseI18n } from '../lib/i18n';

const props = defineProps<{ entry: HeldEntry | null; pending: boolean; error: unknown }>();
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ confirm: []; cancel: [] }>();

const { t } = useBaseI18n();
const { isWeb } = useSurface();

const count = computed(() => props.entry?.devices.length || 1);
// While it reads which devices, it says so; then how many the plan covers (closed by «Upgrade plan» on the web) and,
// right above the devices it names, what entering does to them.
const covers = computed(() =>
  props.entry ? t('base.access.held.covers', { n: props.entry.covered ?? 1 }) : t('base.access.held.checking'),
);

function consequence(device: HeldDevice): ConfirmConsequence {
  const name = device.name || device.agent || t('base.devices.unnamed');
  const who = device.last_user ? t('base.access.held.lastUser', { name, person: device.last_user }) : name;
  return { text: [who, ...device.duties].join(' · '), icon: device.duties.length ? 'lucide:receipt' : 'ion:desktop-outline' };
}

const consequences = computed(() => props.entry?.devices.map(consequence) ?? []);
const refusal = computed<FormModalError | null>(() => {
  if (!props.error) return null;
  const said = props.error instanceof ApiError ? props.error.message : '';
  return { message: said || t('base.access.held.failed') };
});
</script>

<template>
  <ConfirmDialog
    v-model:open="open"
    testid="entry-hold"
    tone="warning"
    :title="t('base.access.held.title', { n: count })"
    :confirm-label="t('base.access.held.enter')"
    :consequences="consequences"
    :pending="pending"
    :error="refusal"
    @confirm="emit('confirm')"
    @cancel="emit('cancel')"
  >
    <p class="entry-hold__text">
      {{ covers }}
      <a
        v-if="isWeb && entry?.plan_url"
        class="entry-hold__upgrade"
        data-testid="entry-hold-upgrade"
        :href="entry.plan_url"
        target="_blank"
        rel="noopener"
        @click="openExternalLink(entry.plan_url, $event)"
      >{{ t('base.access.notice.upgrade') }}</a>
    </p>
    <p
      v-if="entry"
      class="entry-hold__text"
    >
      {{ t('base.access.held.signsOut', { n: count }) }}
    </p>
  </ConfirmDialog>
</template>

<style scoped>
/* The dialog's own sentence, as ConfirmDialog paints its `message`: this one shares the slot with «Upgrade plan». */
.entry-hold__text {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.5;
  color: color-mix(in oklab, var(--ion-text-color, #1a1c20) 70%, transparent);
}

.entry-hold__text + .entry-hold__text {
  margin-top: 8px;
}

.entry-hold__upgrade {
  font-weight: 600;
  color: var(--ion-color-primary);
}
</style>

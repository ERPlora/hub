<script setup lang="ts">
// The question a change of a date of a series asks (APPOINTMENT-F04, F14), the same in the panel and after a drag.
import { useT } from '../composables/useT';
import ScopeDialog from './ScopeDialog.vue';

defineProps<{ testid: string; pending?: boolean }>();
const emit = defineEmits<{ choose: [scope: 'one' | 'following'] }>();
const open = defineModel<boolean>('open', { default: false });
const t = useT();
</script>

<template>
  <ScopeDialog
    v-model:open="open"
    :testid="testid"
    :title="t('appointment.scope.title')"
    :message="t('appointment.scope.message')"
    :this-label="t('appointment.scope.thisOnly')"
    :following-label="t('appointment.scope.following')"
    :pending="pending"
    @choose="emit('choose', $event)"
  />
</template>

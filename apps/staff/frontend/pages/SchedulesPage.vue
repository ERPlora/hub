<script setup lang="ts">
// Staff → Schedules (WORKBOOK «Pantallas · Horarios»): the Member picker (searched on the server) above
// the schedules of the chosen member (MemberSchedules) — the first one by name to begin with. The
// picker is the scope of the list, not a field of the form, and the member chosen goes in the address
// (`?member=<id>`), so a reload or a link shows theirs. With no member at all there is nobody to
// schedule: «No staff members yet» and «Add staff member», which opens Staff.
import { Combo, type ComboOption, EmptyState } from '@erplora/ui/components';
import { useLive, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, toastError } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import MemberSchedules from '../components/MemberSchedules.vue';
import { useT } from '../composables/useT';
import { asCombo, memberSearch } from '../lib/pickers';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';

interface Shown {
  id: string;
  name: string;
}

const tabs = useAppTabs('staff');
const t = useT();
const route = useRoute();
const router = useRouter();
const client = useLiveClient();

/** The first member by name: whether there is anyone, and whom to show when the address names nobody. */
const { data: first, status } = useLive('staff.member.list', { sort: 'name', limit: 1 });
const findMembers = asCombo(memberSearch(client));

/** The member the address names, if any. */
const named = computed(() => (typeof route.query.member === 'string' ? route.query.member : ''));
/** Whom the address names, once their name is known: picked, or read by their id from a link. */
const known = ref<Shown | null>(null);

watch(
  named,
  async (id) => {
    if (!id || known.value?.id === id) return;
    try {
      const found = await client.api.call('staff.member.detail', { id });
      if (named.value === id) known.value = { id, name: found.full_name };
    } catch (failure) {
      if (named.value !== id) return;
      toastError(failure instanceof Error ? failure.message : t('staff.members.form.loadError'));
      void router.replace({ path: route.path });
    }
  },
  { immediate: true },
);

const member = computed<Shown | null>(() => {
  if (named.value) return known.value?.id === named.value ? known.value : null;
  const row = first.value?.rows[0];
  return row ? { id: row.id, name: row.full_name } : null;
});
/** The Member field's choice. */
const choice = computed<ComboOption | null>(() => (member.value ? { id: member.value.id, label: member.value.name } : null));
const nobody = computed(() => first.value !== undefined && first.value.total === 0);
const waiting = computed(() => (status.value === 'loading' && !first.value) || (named.value !== '' && !member.value));

// A schedule opened on the first member by name: the address names that member before the record, so its link shows
// the same list.
watch(
  () => route.query.open,
  (open) => {
    if (!open || named.value || !member.value) return;
    known.value = member.value;
    void router.replace({ path: route.path, query: { member: member.value.id, ...route.query } });
  },
);

function pick(option: ComboOption | null): void {
  if (!option?.id) return;
  known.value = { id: option.id, name: option.label };
  void router.replace({ path: route.path, query: { member: option.id } });
}

function addMember(): void {
  void router.push('/staff/members');
}
</script>

<template>
  <AppPage
    :title="$t('staff.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('staff.tabs.label')"
  >
    <p
      v-if="waiting"
      class="staff-schedules__loading"
      data-testid="staff-schedules-members-loading"
    >
      {{ $t('staff.loading') }}
    </p>
    <EmptyState
      v-else-if="nobody"
      data-testid="staff-schedules-no-members"
      icon="people-outline"
      :heading="$t('staff.schedules.noMembers.title')"
      :message="$t('staff.schedules.noMembers.message')"
    >
      <template #action>
        <ion-button
          data-testid="staff-schedules-add-member"
          @click="addMember"
        >
          {{ $t('staff.schedules.noMembers.action') }}
        </ion-button>
      </template>
    </EmptyState>
    <template v-else-if="member">
      <header class="staff-schedules__scope">
        <Combo
          testid="staff-schedules-member"
          :label="$t('staff.schedules.member')"
          :model-value="choice"
          :search="findMembers"
          :empty-label="$t('staff.noResults')"
          :clearable="false"
          @update:model-value="pick"
        />
      </header>
      <MemberSchedules
        :key="member.id"
        :member-id="member.id"
      />
    </template>
  </AppPage>
</template>

<style scoped>
.staff-schedules__scope {
  max-width: 24rem;
  margin-bottom: 0.75rem;
}
.staff-schedules__loading {
  color: var(--ion-color-medium-shade, #5f5f5f);
}
</style>

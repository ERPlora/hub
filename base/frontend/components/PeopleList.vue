<script setup lang="ts">
// People are invited, given a role and removed on erplora.com («Members» of the business), which `hub-home` names only
// for a session opened with the account. «Invite on erplora.com» leaves the Hub by `openExternalLink`, because the
// installed app opens nothing on a `_blank` link and its system browser does; the Google Play copy never offers it
// (`managementOffered`). «Upgrade plan» sells, so only to the owner and on the web (`usePlanLink`).
import { DataTable, type DataTableColumn, InlineFeedback, StatusPill } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { HubIcon, openExternalLink, useSession } from '@erplora/ui/shell';
import { computed } from 'vue';
import { useRouter } from 'vue-router';

import { browserListQuery } from '../lib/browser-list-query';
import { type HubHome, readJsonBlock } from '../lib/embedded';
import { useBaseI18n } from '../lib/i18n';
import { managementOffered } from '../lib/management';
import { usePlanLink } from '../lib/plan-link';
import type { PersonOut } from '../../../frontend/generated/operation-types/base';
import PlanUpgradeLink from './PlanUpgradeLink.vue';
import ReconnectingNotice from './ReconnectingNotice.vue';
import { readFailed } from '../lib/live-read';

const { t, locale } = useBaseI18n();
const router = useRouter();
const session = useSession();

const admin = computed(() => session.can('base.administer_hub'));
const seesContact = computed(() => session.can('base.view_team_contact'));
const home = readJsonBlock<HubHome>('hub-home');
const membersUrl = home?.members_url ?? '';
const { planUrl, offered: planOffered } = usePlanLink();
const offered = managementOffered();

const { data, status, error: readError, refresh } = useLive('base.person.list', {});
/** What the table's «Download» and «Analyze» read: the people with the search on screen. */
const list = browserListQuery('base.person.list');

const rows = computed<PersonOut[]>(() => data.value?.people ?? []);
const seats = computed(() => data.value?.seats);
const failed = computed(() => readFailed(status.value, readError.value, data.value !== undefined) && data.value === undefined);
const number = (n: number) => new Intl.NumberFormat(locale.value).format(n);

const seatsText = computed(() => {
  const value = seats.value;
  if (!value) return '';
  // `n` picks the singular or the plural: of the places for «{used} of {limit}», of the people otherwise.
  if (value.limit !== null)
    return t('base.people.seats.used', { used: number(value.used), limit: number(value.limit), n: value.limit });
  return value.known
    ? t('base.people.seats.noLimit', { used: number(value.used), n: value.used })
    : t('base.people.seats.count', { used: number(value.used), n: value.used });
});

const columns = computed<DataTableColumn<PersonOut>[]>(() => [
  {
    key: 'name',
    label: t('base.people.columns.person'),
    identity: { person: true, subtitle: (row) => (row.me ? t('base.people.you') : undefined), testid: 'people-you' },
    minWidth: '9rem',
  },
  ...(seesContact.value
    ? [{ key: 'email', label: t('base.people.columns.email'), priority: 4, minWidth: '12rem', format: (value: unknown) => (value as string) || '—' }]
    : []),
  { key: 'role_name', label: t('base.people.columns.role'), priority: 2, minWidth: '8rem' },
  { key: 'access', label: t('base.people.columns.access'), priority: 3, minWidth: '12rem' },
  {
    key: 'entered',
    label: t('base.people.columns.status'),
    priority: 1,
    cell: 'status',
    exportOptions: [
      { value: 'true', label: t('base.people.status.active') },
      { value: 'false', label: t('base.people.status.notEntered') },
    ],
    minWidth: '8.5rem',
  },
]);

function open(row: PersonOut): void {
  if (admin.value) void router.push(`/employees/${row.id}`);
}
</script>

<template>
  <section class="people">
    <ReconnectingNotice :status="status" />
    <header class="people-head">
      <p
        v-if="seats"
        class="people-seats"
        data-testid="people-seats"
      >
        {{ seatsText }}
      </p>
      <a
        v-if="admin && membersUrl && offered"
        class="people-invite"
        data-testid="people-invite"
        :href="membersUrl"
        target="_blank"
        rel="noopener"
        @click="openExternalLink(membersUrl, $event)"
      >
        <HubIcon
          name="ion:person-add-outline"
          aria-hidden="true"
        />
        {{ t('base.people.invite') }}
      </a>
    </header>
    <InlineFeedback
      v-if="seats?.full"
      tone="warning"
      data-testid="people-full"
      :heading="t('base.people.full.heading')"
    >
      {{ t('base.people.full.body') }}
      <template
        v-if="planOffered"
        #actions
      >
        <PlanUpgradeLink
          class="people-upgrade"
          data-testid="people-upgrade"
          :url="planUrl"
        />
      </template>
    </InlineFeedback>
    <p class="people-managed">
      {{ t('base.people.managed') }}
    </p>
    <DataTable
      testid="people"
      :title="t('base.employees.tabs.personal')"
      :table="list"
      :columns="columns"
      :rows="rows"
      :page-size="20"
      :page-size-options="[]"
      :search-keys="['name', 'email']"
      :search-placeholder="t('base.people.search')"
      :empty-message="t('base.people.empty')"
      :loading="data === undefined && !failed"
      :error="failed ? t('base.people.error') : undefined"
      :row-clickable="admin"
      route-query
      @update:search="list.searched"
      @row-click="open"
      @retry="refresh()"
    >
      <template #status="{ row }">
        <StatusPill
          data-testid="people-status"
          size="sm"
          :tone="(row as PersonOut).entered ? 'success' : 'neutral'"
          :label="t((row as PersonOut).entered ? 'base.people.status.active' : 'base.people.status.notEntered')"
        />
      </template>
    </DataTable>
  </section>
</template>

<style scoped>
.people {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.people-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.people-seats,
.people-managed {
  margin: 0;
  color: var(--ion-color-medium-shade, #555);
  font-size: 0.875rem;
}

.people-invite,
.people-upgrade {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: var(--ep-radius, 12px);
  background: var(--ion-color-primary);
  color: var(--ion-color-primary-contrast, #fff);
  font-size: 0.875rem;
  font-weight: 600;
  text-decoration: none;
}
</style>

<script setup lang="ts">
// The inbox's accounts: «All» and each account the person has access to (the chat's first, as the server orders them),
// each with its unread conversations, and under them «Drafts» and «Scheduled», the person's own, for whoever may answer;
// on a phone, the same choice in a selector above the list.
import { HubIcon, useSession } from '@erplora/ui/shell';
import { IonButton, IonSelect, IonSelectOption } from '@ionic/vue';
import { computed } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';
import type { Folder } from '../composables/useFolders';
import type { AccountOut } from '../operations/accounts';

const props = defineProps<{
  accounts: readonly AccountOut[] | undefined;
  loading: boolean;
  /** The chosen account's id; `''` is «All». */
  selected: string;
  /** The folder shown instead of the conversations, if any. */
  folder: Folder | null;
  counts: Record<Folder, number>;
}>();
const emit = defineEmits<{ 'update:selected': [id: string]; 'update:folder': [folder: Folder | null]; connect: [] }>();

/** The selector's value for a folder: no account has it. */
const PREFIX = '__';

const t = useT();
const folders = computed(() => {
  const { drafts, scheduled } = props.counts;
  return [
    {
      id: 'drafts' as const,
      icon: 'ion:document-text-outline',
      label: t('email_inbox.drafts.title'),
      count: drafts,
      said: t('email_inbox.drafts.count', { count: drafts }),
    },
    {
      id: 'scheduled' as const,
      icon: 'ion:time-outline',
      label: t('email_inbox.scheduled.title'),
      count: scheduled,
      said: t('email_inbox.scheduled.count', { count: scheduled }),
    },
  ];
});

const session = useSession();
const canConfigure = computed(() => session.can('email_inbox.configure'));
const canWrite = computed(() => session.can('email_inbox.reply'));
const rows = computed(() => props.accounts ?? []);
const totalUnread = computed(() => rows.value.reduce((sum, row) => sum + row.unread, 0));

function parts(address: string): { local: string; domain: string } {
  const at = address.lastIndexOf('@');
  return at < 0 ? { local: address, domain: '' } : { local: address.slice(0, at + 1), domain: address.slice(at + 1) };
}

function choose(id: unknown): void {
  const value = typeof id === 'string' ? id : '';
  const folder = folders.value.find((one) => PREFIX + one.id === value);
  if (folder) {
    if (props.folder !== folder.id) emit('update:folder', folder.id);
    return;
  }
  if (props.folder) emit('update:folder', null);
  if (value !== props.selected) emit('update:selected', value);
}

const current = (id: string) => (!props.folder && props.selected === id ? 'true' : undefined);
</script>

<template>
  <nav
    class="ei-accounts ep-surface"
    :aria-label="$t('email_inbox.accounts.heading')"
    data-testid="email-inbox-accounts"
  >
    <div class="ei-accounts__head">
      <h2 class="ei-accounts__title">
        {{ $t('email_inbox.accounts.heading') }}
      </h2>
      <ion-button
        v-if="canConfigure"
        fill="clear"
        class="ei-accounts__connect"
        data-testid="email-inbox-account-connect"
        :aria-label="$t('email_inbox.accounts.connect')"
        :title="$t('email_inbox.accounts.connect')"
        @click="emit('connect')"
      >
        <HubIcon
          slot="icon-only"
          name="ion:add-outline"
        />
      </ion-button>
    </div>
    <p
      v-if="loading && !accounts"
      class="ei-accounts__loading"
      data-testid="email-inbox-accounts-loading"
    >
      {{ $t('email_inbox.accounts.loading') }}
    </p>
    <ul
      v-else
      class="ei-accounts__list"
    >
      <li>
        <button
          type="button"
          class="ei-accounts__item"
          data-testid="email-inbox-account-all"
          :aria-current="current('')"
          @click="choose('')"
        >
          <HubIcon
            class="ei-accounts__icon"
            name="ion:file-tray-outline"
          />
          <span class="ei-accounts__name">
            <strong>{{ $t('email_inbox.accounts.all') }}</strong>
          </span>
          <span
            v-if="totalUnread > 0"
            class="ei-accounts__badge"
            :aria-label="$t('email_inbox.accounts.unread', { count: totalUnread })"
          >{{ totalUnread }}</span>
        </button>
      </li>
      <li
        v-for="row in rows"
        :key="row.id"
      >
        <button
          type="button"
          class="ei-accounts__item"
          :data-testid="`email-inbox-account-${row.id}`"
          :aria-current="current(row.id)"
          @click="choose(row.id)"
        >
          <HubIcon
            class="ei-accounts__icon"
            :name="row.is_chat ? 'ion:chatbubbles-outline' : 'ion:mail-outline'"
          />
          <span class="ei-accounts__name">
            <strong>{{ parts(row.address).local }}</strong>
            <small>{{ parts(row.address).domain }}</small>
            <small
              v-if="row.is_chat"
              class="ei-accounts__chat"
            >{{ $t('email_inbox.accounts.chat') }}</small>
            <small
              v-if="row.status === 'password_rejected'"
              class="ei-accounts__warning"
              data-testid="email-inbox-account-check-password"
            >{{ row.transport === 'graph' ? $t('email_inbox.accounts.signInAgain') : $t('email_inbox.accounts.checkPassword') }}</small>
          </span>
          <span
            v-if="row.unread > 0"
            class="ei-accounts__badge"
            :aria-label="$t('email_inbox.accounts.unread', { count: row.unread })"
          >{{ row.unread }}</span>
        </button>
      </li>
    </ul>
    <ul
      v-if="canWrite && !(loading && !accounts)"
      class="ei-accounts__list ei-accounts__folders"
    >
      <li
        v-for="one in folders"
        :key="one.id"
      >
        <button
          type="button"
          class="ei-accounts__item"
          :data-testid="`email-inbox-${one.id}-folder`"
          :aria-current="folder === one.id ? 'true' : undefined"
          @click="choose(PREFIX + one.id)"
        >
          <HubIcon
            class="ei-accounts__icon"
            :name="one.icon"
          />
          <span class="ei-accounts__name">
            <strong>{{ one.label }}</strong>
          </span>
          <span
            v-if="one.count > 0"
            class="ei-accounts__badge ei-accounts__badge--muted"
            :aria-label="one.said"
          >{{ one.count }}</span>
        </button>
      </li>
    </ul>
  </nav>
  <ion-select
    class="ei-accounts-select"
    mode="md"
    fill="outline"
    label-placement="floating"
    interface="popover"
    data-testid="email-inbox-account-select"
    :label="$t('email_inbox.accounts.label')"
    :value="folder ? PREFIX + folder : selected"
    @ion-change="choose($event.detail.value)"
  >
    <!-- Each option is made again when its figure changes: the selector repaints what it shows only when an option
         comes or goes, never when the words of one change. -->
    <ion-select-option
      :key="`all-${totalUnread}`"
      value=""
    >
      {{ $t('email_inbox.accounts.allAccounts') }} ({{ totalUnread }})
    </ion-select-option>
    <ion-select-option
      v-for="row in rows"
      :key="`${row.id}-${row.unread}`"
      :value="row.id"
    >
      {{ row.address }} ({{ row.unread }})
    </ion-select-option>
    <template v-if="canWrite">
      <ion-select-option
        v-for="one in folders"
        :key="`${one.id}-${one.count}`"
        :value="PREFIX + one.id"
      >
        {{ one.label }} ({{ one.count }})
      </ion-select-option>
    </template>
  </ion-select>
</template>

<style scoped>
.ei-accounts {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
}
.ei-accounts__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 8px 8px 16px;
  border-bottom: 1px solid var(--ep-border);
}
.ei-accounts__title {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ep-text-muted);
}
.ei-accounts__connect {
  min-height: var(--ep-touch-min);
  min-width: var(--ep-touch-min);
}
.ei-accounts__loading {
  margin: 0;
  padding: 16px;
  color: var(--ep-text-muted);
}
.ei-accounts__list {
  margin: 0;
  padding: 4px 0;
  list-style: none;
}
.ei-accounts__item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 56px;
  padding: 8px 12px 8px 16px;
  border: 0;
  background: transparent;
  color: var(--ion-text-color);
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.ei-accounts__item:hover {
  background: var(--ep-surface-muted);
}
.ei-accounts__item[aria-current='true'] {
  background: var(--ep-primary-tint);
  color: var(--ep-primary-text);
}
.ei-accounts__icon {
  flex: none;
  font-size: 1.25rem;
}
.ei-accounts__name {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  overflow-wrap: anywhere;
}
.ei-accounts__name small {
  font-size: 0.75rem;
  color: var(--ep-text-muted);
}
.ei-accounts__chat {
  font-weight: 600;
}
.ei-accounts__warning.ei-accounts__warning {
  color: var(--ep-warning-text);
  font-weight: 600;
}
.ei-accounts__badge {
  flex: none;
  min-width: 1.5rem;
  padding: 0 6px;
  border-radius: 6px;
  background: var(--ion-color-primary);
  color: var(--ion-color-primary-contrast);
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.5rem;
  text-align: center;
}
.ei-accounts__folders {
  margin: 0 12px;
  padding: 4px 0;
  border-top: 1px solid var(--ep-border);
}
.ei-accounts__folders .ei-accounts__item {
  margin: 0 -12px;
  width: calc(100% + 24px);
}
.ei-accounts__badge--muted {
  background: var(--ep-surface-muted);
  color: var(--ep-text-muted);
}
.ei-accounts-select {
  display: none;
}
@media (max-width: 640px) {
  .ei-accounts {
    display: none;
  }
  .ei-accounts-select {
    display: block;
  }
}
</style>

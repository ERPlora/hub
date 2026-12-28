<script setup lang="ts">
// The servers of an account written by hand: the incoming (IMAP) and the outgoing (SMTP) server, each with its port, its
// security and its user. A refused field says why under it.
import { DecimalInput, serverWhole } from '@erplora/ui/components';
import { IonInput, IonSelect, IonSelectOption } from '@ionic/vue';
import { useTemplateRef, watch } from 'vue';

import FieldGroup from '../../../../base/frontend/components/FieldGroup.vue';
import { useT } from '../../../../base/frontend/lib/translate';
import type { AccountServers } from '../operations/accounts';

const servers = defineModel<AccountServers>({ required: true });
const props = withDefaults(defineProps<{ errors?: Readonly<Record<string, string>> }>(), { errors: () => ({}) });

const t = useT();
const root = useTemplateRef<HTMLElement>('root');
const SIDES = [
  { side: 'imap', label: 'email_inbox.connect.imapHost' },
  { side: 'smtp', label: 'email_inbox.connect.smtpHost' },
] as const;

function set(field: keyof AccountServers, value: unknown): void {
  const text = String(value ?? '');
  const parsed = field.endsWith('_port') ? (serverWhole(text) ?? 0) : text;
  servers.value = { ...servers.value, [field]: parsed };
}

// The form takes a field's reason away when it hears that field change, and it hears typing by itself. A value written in
// from outside (the servers the Hub found, the user that follows the address) says so the same way, from each changed
// field that still shows a reason: one the person just typed in no longer does.
watch(servers, (now, before) => {
  const changed = (Object.keys(now) as (keyof AccountServers)[]).filter((field) => now[field] !== before[field] && props.errors[field]);
  const fields = [...(root.value?.querySelectorAll('ion-input, ion-select') ?? [])];
  for (const name of changed) {
    fields.find((field) => (field as Element & { name?: unknown }).name === name)?.dispatchEvent(new Event('input', { bubbles: true }));
  }
});
</script>

<template>
  <div
    ref="root"
    class="ei-servers"
  >
    <FieldGroup
      v-for="{ side, label } in SIDES"
      :key="side"
      class="ei-servers__side"
    >
      <ion-input
        mode="md"
        fill="outline"
        label-placement="floating"
        class="ei-servers__host"
        :name="`${side}_host`"
        :data-testid="`email-inbox-${side}-host`"
        :label="t(label)"
        :value="servers[`${side}_host`]"
        :error-text="errors[`${side}_host`]"
        :class="{ 'ion-invalid ion-touched': errors[`${side}_host`] }"
        @ion-input="set(`${side}_host`, $event.detail.value)"
      />
      <DecimalInput
        whole
        class="ei-servers__port"
        :name="`${side}_port`"
        :testid="`email-inbox-${side}-port`"
        :label="t('email_inbox.connect.port')"
        :model-value="String(servers[`${side}_port`])"
        :error-text="errors[`${side}_port`]"
        @update:model-value="set(`${side}_port`, $event)"
      />
      <ion-select
        mode="md"
        fill="outline"
        label-placement="floating"
        interface="popover"
        class="ei-servers__security"
        :name="`${side}_security`"
        :data-testid="`email-inbox-${side}-security`"
        :label="t('email_inbox.connect.security')"
        :value="servers[`${side}_security`]"
        @ion-change="set(`${side}_security`, $event.detail.value)"
      >
        <ion-select-option value="ssl">
          SSL/TLS
        </ion-select-option>
        <ion-select-option value="starttls">
          STARTTLS
        </ion-select-option>
      </ion-select>
      <ion-input
        mode="md"
        fill="outline"
        label-placement="floating"
        class="ei-servers__user"
        :name="`${side}_username`"
        :data-testid="`email-inbox-${side}-username`"
        :label="t('email_inbox.connect.username')"
        :value="servers[`${side}_username`]"
        :error-text="errors[`${side}_username`]"
        :class="{ 'ion-invalid ion-touched': errors[`${side}_username`] }"
        @ion-input="set(`${side}_username`, $event.detail.value)"
      />
    </FieldGroup>
  </div>
</template>

<style scoped>
.ei-servers {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.ei-servers__side {
  display: grid;
  grid-template-areas:
    'host host port'
    'security user user';
  grid-template-columns: 9rem minmax(0, 1fr) 6.5rem;
  gap: 14px 12px;
}
.ei-servers__host {
  grid-area: host;
}
.ei-servers__port {
  grid-area: port;
}
.ei-servers__security {
  grid-area: security;
}
.ei-servers__user {
  grid-area: user;
}
@media (max-width: 640px) {
  .ei-servers__side {
    grid-template-columns: 8rem minmax(0, 1fr) 5.5rem;
  }
}
</style>

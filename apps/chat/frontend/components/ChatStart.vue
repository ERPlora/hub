<script setup lang="ts">
// The first step of the chat page: «Write to us» with the customer's name and email and «Start», without an account nor
// a code, and under it who uses those details. The browser judges the email as its own email field does; the server
// checks both again with the first message. The hidden field is the one a person leaves empty and a robot fills.
import { InlineFeedback } from '@erplora/ui/components';
import { HubIcon, openExternalLink } from '@erplora/ui/shell';
import { IonButton, IonInput } from '@ionic/vue';
import { shallowRef, useId } from 'vue';

import type { Contact } from '../composables/useConversation';
import { isEmailAddress } from '../lib/email';

type Field = 'name' | 'email';

const props = defineProps<{
  businessName: string;
  privacyPolicyUrl: string;
  /** Why the conversation this browser had opens nothing; '' when it does. */
  lost: string;
  /** What the customer wrote before, when the server refused it. */
  initial?: Contact | null;
  /** The server's words for what it refused, by field. */
  refused?: Partial<Record<Field, string>> | null;
}>();
const emit = defineEmits<{ start: [contact: Contact] }>();

const values = shallowRef<Record<Field, string>>({ name: props.initial?.name ?? '', email: props.initial?.email ?? '' });
const website = shallowRef(props.initial?.website ?? '');
/** What each field lacks, as the key of the page's words. */
const lacks = shallowRef<Partial<Record<Field, string>>>({});
/** What the server said of each field, until it is typed again. */
const told = shallowRef<Partial<Record<Field, string>>>({ ...props.refused });
const trapId = useId();

function judged(): Partial<Record<Field, string>> {
  const { name, email } = values.value;
  const found: Partial<Record<Field, string>> = {};
  if (!name.trim()) found.name = 'chat.start.nameRequired';
  if (!email.trim()) found.email = 'chat.start.emailRequired';
  else if (!isEmailAddress(email)) found.email = 'chat.start.emailInvalid';
  return found;
}

function typed(field: Field, value: unknown): void {
  values.value = { ...values.value, [field]: value === null || value === undefined ? '' : String(value) };
  lacks.value = { ...lacks.value, [field]: undefined };
  told.value = { ...told.value, [field]: undefined };
}

function begin(): void {
  lacks.value = judged();
  if (Object.values(lacks.value).some(Boolean)) return;
  emit('start', { name: values.value.name.trim(), email: values.value.email.trim(), website: website.value });
}

const marked = (field: Field): boolean => !!(lacks.value[field] || told.value[field]);
const invalid = (field: Field) => ({ 'ion-invalid': marked(field), 'ion-touched': marked(field) });
</script>

<template>
  <form
    class="chat-start"
    data-testid="chat-start"
    novalidate
    @submit.prevent="begin"
  >
    <InlineFeedback
      v-if="lost"
      tone="warning"
      role="alert"
      data-testid="chat-start-lost"
    >
      {{ lost }}
    </InlineFeedback>
    <span
      class="chat-start__icon"
      aria-hidden="true"
    >
      <HubIcon name="ion:chatbubbles-outline" />
    </span>
    <h2 class="chat-start__heading">
      {{ $t('chat.start.heading') }}
    </h2>
    <ion-input
      data-testid="chat-start-name"
      autocomplete="name"
      label-placement="floating"
      fill="outline"
      mode="md"
      :value="values.name"
      :label="$t('chat.start.name')"
      :maxlength="200"
      :error-text="lacks.name ? $t(lacks.name) : told.name"
      :class="invalid('name')"
      @ion-input="typed('name', $event.detail.value)"
    />
    <ion-input
      data-testid="chat-start-email"
      type="email"
      autocomplete="email"
      inputmode="email"
      label-placement="floating"
      fill="outline"
      mode="md"
      :value="values.email"
      :label="$t('chat.start.email')"
      :maxlength="254"
      :error-text="lacks.email ? $t(lacks.email) : told.email"
      :class="invalid('email')"
      @ion-input="typed('email', $event.detail.value)"
    />
    <div
      class="chat-start__trap"
      data-testid="chat-start-trap"
      aria-hidden="true"
      hidden
    >
      <label :for="trapId">{{ $t('chat.start.website') }}</label>
      <input
        :id="trapId"
        v-model="website"
        data-testid="chat-start-trap-input"
        name="website"
        type="text"
        :tabindex="-1"
        autocomplete="off"
      >
    </div>
    <ion-button
      type="submit"
      expand="block"
      data-testid="chat-start-begin"
    >
      {{ $t('chat.start.begin') }}
    </ion-button>
    <p
      class="chat-start__privacy"
      data-testid="chat-start-privacy"
    >
      {{ $t('chat.start.privacy', { business: businessName }) }}
      <a
        :href="privacyPolicyUrl"
        target="_blank"
        rel="noopener noreferrer"
        @click="openExternalLink(privacyPolicyUrl, $event)"
      >{{ $t('chat.start.privacyLink') }}</a>.
    </p>
  </form>
</template>

<style scoped>
.chat-start {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  max-width: 420px;
  margin: auto;
  padding: 32px 20px;
  box-sizing: border-box;
}
.chat-start__icon {
  display: grid;
  place-items: center;
  align-self: center;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--ep-primary-tint);
  color: var(--ep-primary-text);
  font-size: 32px;
}
.chat-start__heading {
  margin: 0;
  text-align: center;
  font-size: 1.25rem;
  font-weight: 600;
}
.chat-start ion-button {
  margin: 0;
  min-height: var(--ep-touch-min, 44px);
}
.chat-start__privacy {
  margin: 0;
  text-align: center;
  color: var(--ep-text-muted);
  font-size: 0.8125rem;
  line-height: 1.5;
}
.chat-start__privacy a {
  color: var(--ion-color-primary);
  text-decoration: underline;
  text-underline-offset: 2px;
}
.chat-start__trap {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>

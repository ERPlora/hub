<script setup lang="ts">
// Settings › General: the devices someone entered this hub on, mounted only for whoever runs the hub. A device's
// identifier is never shown. Removing the device in hand ends this session.
import { formatDateTime, InlineFeedback } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { HubIcon, useUnsavedScreen } from '@erplora/ui/shell';
import { IonButton, IonInput, IonSpinner } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { leaveTo } from '../lib/access';
import { useBaseI18n } from '../lib/i18n';
import { refusal } from '../lib/refusal';
import type { DeviceOut } from '../../../frontend/generated/operation-types/base';
import '../settings.css';
import { useBusinessZone } from '../lib/zone';
import { readFailed } from '../lib/live-read';

const { t, locale } = useBaseI18n();
const zone = useBusinessZone();
const { data, status, error } = useLive('base.device.list', {});
const rename = useCommand('base.device.rename');
const remove = useCommand('base.device.remove');
const prune = useCommand('base.device.prune');

const devices = computed(() => data.value?.devices ?? []);
const when = (value: string | null): string => formatDateTime(value, locale.value, { timeZone: zone.value });

/** «Chrome · Android · Asks for a PIN · In use right now»: what it is (only while it has no name), how it asks and
 *  when it was used; a part the browser did not tell is left out, never a dangling «·». */
function meta(device: DeviceOut): string {
  const mode = device.mode === 'shared' ? t('base.devices.modeShared') : t('base.devices.modePersonal');
  const use = device.in_use ? t('base.devices.inUse') : t('base.devices.lastUsed', { when: when(device.last_used_at) });
  return [device.name ? '' : device.agent, mode, use].filter(Boolean).join(' · ');
}

// One question or field open at a time, under its row.
const naming = ref<string | null>(null);
const draft = ref('');
useUnsavedScreen(() => naming.value !== null && draft.value.trim() !== (devices.value.find((device) => device.id === naming.value)?.name ?? ''));
const nameError = ref('');
watch(draft, () => (nameError.value = ''));
const removing = ref<string | null>(null);
const removeError = ref('');
const pruning = ref(false);
const pruneError = ref('');

function startNaming(device: DeviceOut): void {
  removing.value = null;
  naming.value = device.id;
  draft.value = device.name;
  nameError.value = '';
}

async function saveName(): Promise<void> {
  if (!naming.value || rename.pending.value) return;
  nameError.value = '';
  try {
    await rename.run({ id: naming.value, name: draft.value.trim() });
    naming.value = null;
  } catch (reason) {
    nameError.value = refusal(reason, t('base.devices.renameFailed'))?.message ?? '';
  }
}

function askRemove(device: DeviceOut): void {
  naming.value = null;
  removing.value = device.id;
  removeError.value = '';
}

async function confirmRemove(): Promise<void> {
  if (!removing.value || remove.pending.value) return;
  removeError.value = '';
  try {
    const answer = await remove.run({ id: removing.value });
    removing.value = null;
    if (answer.yours) leaveTo('/');
  } catch (reason) {
    removeError.value = refusal(reason, t('base.devices.removeFailed'))?.message ?? '';
  }
}

async function confirmPrune(): Promise<void> {
  if (prune.pending.value) return;
  pruneError.value = '';
  try {
    await prune.run({});
    pruning.value = false;
  } catch {
    pruneError.value = t('base.devices.pruneFailed');
  }
}
</script>

<template>
  <section
    class="settings-card"
    data-testid="devices-card"
  >
    <h2 class="settings-card__title">
      {{ t('base.devices.title') }}
    </h2>
    <InlineFeedback
      v-if="readFailed(status, error, data !== undefined) && !data"
      tone="danger"
      data-testid="devices-load-error"
      :heading="t('base.devices.loadError')"
    />
    <p
      v-else-if="!data"
      class="settings-card__note devices__loading"
    >
      <ion-spinner name="crescent" />
      {{ t('base.devices.loading') }}
    </p>
    <p
      v-else-if="devices.length === 0"
      class="settings-card__note"
      data-testid="devices-empty"
    >
      {{ t('base.devices.empty') }}
    </p>
    <ul
      v-else
      class="devices"
    >
      <li
        v-for="device in devices"
        :key="device.id"
        class="devices__row"
        data-testid="device-row"
      >
        <div class="devices__head">
          <HubIcon
            class="devices__icon"
            :name="device.mode === 'shared' ? 'ion:desktop-outline' : 'ion:laptop-outline'"
            aria-hidden="true"
          />
          <div class="devices__what">
            <p class="devices__name">
              {{ device.name || t('base.devices.unnamed') }}
              <span
                v-if="device.current"
                class="devices__current"
              >{{ t('base.devices.current') }}</span>
            </p>
            <p
              class="settings-card__note"
              data-testid="device-meta"
            >
              {{ meta(device) }}
            </p>
            <p
              v-if="device.session_until"
              class="settings-card__note"
            >
              {{ t('base.devices.sessionUntil', { when: when(device.session_until) }) }}
            </p>
            <p
              v-if="device.last_user"
              class="settings-card__note"
            >
              {{ t('base.devices.lastUser', { who: device.last_user }) }}
            </p>
          </div>
          <div class="devices__actions">
            <ion-button
              fill="clear"
              size="small"
              data-testid="device-rename"
              :aria-label="t('base.devices.rename')"
              :title="t('base.devices.rename')"
              @click="startNaming(device)"
            >
              <HubIcon
                slot="icon-only"
                name="ion:create-outline"
              />
            </ion-button>
            <ion-button
              fill="clear"
              size="small"
              color="danger"
              data-testid="device-remove"
              :aria-label="t('base.devices.remove')"
              :title="t('base.devices.remove')"
              @click="askRemove(device)"
            >
              <HubIcon
                slot="icon-only"
                name="ion:trash-outline"
              />
            </ion-button>
          </div>
        </div>

        <form
          v-if="naming === device.id"
          class="devices__inline"
          @submit.prevent="saveName"
        >
          <ion-input
            data-testid="device-name"
            :value="draft"
            :label="t('base.devices.renameLabel')"
            :placeholder="t('base.devices.renamePlaceholder')"
            label-placement="floating"
            fill="outline"
            mode="md"
            :maxlength="80"
            @ion-input="draft = String($event.detail.value ?? '')"
          />
          <p
            v-if="nameError"
            class="devices__error"
            role="alert"
            data-testid="device-name-error"
          >
            {{ nameError }}
          </p>
          <div class="devices__buttons">
            <ion-button
              size="small"
              type="submit"
              data-testid="device-name-save"
              :disabled="rename.pending.value"
              @click="saveName"
            >
              {{ t('base.devices.save') }}
            </ion-button>
            <ion-button
              size="small"
              fill="clear"
              data-testid="device-name-keep"
              @click="naming = null"
            >
              {{ t('base.devices.keep') }}
            </ion-button>
          </div>
        </form>

        <div
          v-if="removing === device.id"
          class="devices__inline"
          data-testid="device-remove-ask"
        >
          <p class="devices__ask">
            {{ t('base.devices.removeAsk') }}
          </p>
          <p class="settings-card__note">
            {{ device.current ? t('base.devices.removeYours') : t('base.devices.removeBody') }}
          </p>
          <p
            v-if="removeError"
            class="devices__error"
            role="alert"
            data-testid="device-remove-error"
          >
            {{ removeError }}
          </p>
          <div class="devices__buttons">
            <ion-button
              size="small"
              color="danger"
              data-testid="device-remove-confirm"
              :disabled="remove.pending.value"
              @click="confirmRemove"
            >
              {{ t('base.devices.remove') }}
            </ion-button>
            <ion-button
              size="small"
              fill="clear"
              data-testid="device-remove-keep"
              @click="removing = null"
            >
              {{ t('base.devices.keep') }}
            </ion-button>
          </div>
        </div>
      </li>
    </ul>

    <template v-if="data && data.unused > 0">
      <ion-button
        v-if="!pruning"
        fill="outline"
        size="small"
        class="devices__prune"
        data-testid="devices-prune"
        @click="pruning = true"
      >
        {{ t('base.devices.prune', { n: data.unused }) }}
      </ion-button>
      <div
        v-else
        class="devices__inline"
        data-testid="devices-prune-ask"
      >
        <p class="devices__ask">
          {{ t('base.devices.pruneAsk', { n: data.unused }) }}
        </p>
        <p class="settings-card__note">
          {{ t('base.devices.pruneBody') }}
        </p>
        <p
          v-if="pruneError"
          class="devices__error"
          role="alert"
          data-testid="devices-prune-error"
        >
          {{ pruneError }}
        </p>
        <div class="devices__buttons">
          <ion-button
            size="small"
            color="danger"
            data-testid="devices-prune-confirm"
            :disabled="prune.pending.value"
            @click="confirmPrune"
          >
            {{ t('base.devices.pruneConfirm') }}
          </ion-button>
          <ion-button
            size="small"
            fill="clear"
            data-testid="devices-prune-keep"
            @click="pruning = false"
          >
            {{ t('base.devices.keep') }}
          </ion-button>
        </div>
      </div>
    </template>
  </section>
</template>

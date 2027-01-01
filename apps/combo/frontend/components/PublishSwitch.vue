<script setup lang="ts">
// «Publish online» of the menu builder (COMBO-F16): saved the moment it moves. On, the address of the menus' public
// page, opened in another tab (in the installed app, in the system browser: `openExternalLink`), with «Share and QR»
// beside it, which opens the page's QR in the window every QR of the Hub opens (COMBO-F18), and, while the till does not
// offer the menu, that the page does not show it. A refusal puts the
// switch back and says why; whoever may not manage menus sees it and cannot move it.
import { InlineFeedback } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { HubIcon, openExternalLink, useSession } from '@erplora/ui/shell';
import { IonButton, IonToggle } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import QrCardsWindow from '../../../../base/frontend/components/QrCardsWindow.vue';
import QrShareActions from '../../../../base/frontend/components/QrShareActions.vue';
import type { ComboViewOut } from '../../../../frontend/generated/operation-types/combo';
import './publish-switch.css';

const props = defineProps<{ menu: ComboViewOut }>();

const session = useSession();
const canManage = computed(() => session.can('combo.manage'));
const publish = useCommand('combo.combo.publish');
const unpublish = useCommand('combo.combo.unpublish');
const pending = computed(() => publish.pending.value || unpublish.pending.value);
const error = computed(() => publish.error.value ?? unpublish.error.value);
const checked = ref(props.menu.is_published);
const sharing = ref(false);
const QR = '/api/combo/qr';

watch(
  () => props.menu.is_published,
  (now) => {
    checked.value = now;
  },
);

async function change(on: boolean): Promise<void> {
  if (on === props.menu.is_published) return;
  checked.value = on;
  publish.error.value = null;
  unpublish.error.value = null;
  try {
    await (on ? publish : unpublish).run({ id: props.menu.id });
  } catch {
    checked.value = props.menu.is_published; // Said under the switch.
  }
}
</script>

<template>
  <div
    class="combo-publish"
    data-testid="combo-publish"
  >
    <ion-toggle
      data-testid="combo-publish-toggle"
      :checked="checked"
      :disabled="!canManage || pending"
      label-placement="end"
      justify="start"
      @ion-change="change($event.detail.checked)"
    >
      {{ $t('combo.publish.label') }}
    </ion-toggle>
    <div
      v-if="menu.is_published"
      class="combo-publish__address"
    >
      <a
        class="combo-publish__url"
        data-testid="combo-publish-url"
        :href="menu.page_url"
        target="_blank"
        rel="noopener noreferrer"
        @click="openExternalLink(menu.page_url, $event)"
      >{{ menu.page_url }}</a>
      <ion-button
        fill="clear"
        size="small"
        data-testid="combo-share"
        :aria-label="$t('combo.share.action')"
        :title="$t('combo.share.action')"
        @click="sharing = true"
      >
        <HubIcon
          slot="icon-only"
          name="ion:qr-code-outline"
        />
      </ion-button>
    </div>
    <p
      v-if="menu.is_published && !menu.sellable"
      class="combo-publish__note"
      data-testid="combo-publish-hidden"
    >
      {{ $t('combo.publish.hidden') }}
    </p>
    <QrCardsWindow
      v-model:open="sharing"
      source="combo.qr.cards"
      :title="$t('combo.share.qr')"
      testid="combo-share"
    >
      <template #actions>
        <QrShareActions
          :url="menu.page_url"
          :qr="{ png: `${QR}?format=png`, svg: `${QR}?format=svg` }"
          testid="combo-share"
        />
      </template>
    </QrCardsWindow>
    <InlineFeedback
      v-if="error"
      tone="danger"
      answers
      data-testid="combo-publish-error"
    >
      {{ error.message }}
    </InlineFeedback>
  </div>
</template>

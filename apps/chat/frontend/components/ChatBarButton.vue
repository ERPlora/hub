<script setup lang="ts">
// The chat's piece of the Hub's topbar (a route marked `meta.topbar`): with Chat on in the business and the permission to
// answer it, «Chat» asks for the chat's window over the screen in view. The window lives beside the pane
// (ChatBarWindow), so it outlives the bar's «⋮», where a narrow page lists this button as the row «Chat».
import { TopbarButton } from '@erplora/ui/shell';
import { useRouter } from 'vue-router';

import { useAppOn } from '../../../../base/frontend/lib/use-app-on';
import { useT } from '../../../../base/frontend/lib/translate';
import { openBarWindow } from '../lib/bar-window';

const on = useAppOn('chat', 'chat.reply');
const t = useT();
const router = useRouter();
</script>

<template>
  <TopbarButton
    v-if="on"
    data-testid="chat-bar-button"
    aria-haspopup="dialog"
    icon="ion:chatbubbles-outline"
    :label="t('chat.bar.label')"
    @press="openBarWindow(router)"
  />
</template>

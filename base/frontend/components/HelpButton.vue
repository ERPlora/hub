<script setup lang="ts">
// The help's «?» of the screen in view, the last of base's piece of the topbar. It only asks for the help: the window
// lives beside the pane (HelpEntry), so it outlives the bar's «⋮», where a narrow page lists it as the row «Help».
import { TopbarButton } from '@erplora/ui/shell';

import { openHelp, useScreenHelp } from '../lib/help';
import { useBaseI18n } from '../lib/i18n';

const { t } = useBaseI18n();
const { available } = useScreenHelp();
</script>

<template>
  <TopbarButton
    v-if="available"
    data-testid="help-button"
    aria-haspopup="dialog"
    icon="ion:help-circle-outline"
    :label="t('base.help.open')"
    @press="openHelp"
  />
</template>

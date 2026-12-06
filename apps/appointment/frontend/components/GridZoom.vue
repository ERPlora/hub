<script setup lang="ts">
// The size of «By professional · Day» (APPOINTMENT-F29), as Phorest's zoom out and zoom in: a magnifier, then «Zoom
// out» (more hours) and «Zoom in» (more of each appointment), each only its icon. The page keeps the size.
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';

defineProps<{
  canZoomIn: boolean;
  canZoomOut: boolean;
}>();

const emit = defineEmits<{
  zoomIn: [];
  zoomOut: [];
}>();
</script>

<template>
  <div
    class="ion-display-inline-flex ion-align-items-center"
    role="group"
    data-testid="appointment-grid-zoom"
    :aria-label="$t('appointment.grid.zoom.label')"
  >
    <HubIcon
      name="ion:search-outline"
      decorative
    />
    <ion-button
      fill="clear"
      data-testid="appointment-grid-zoom-out"
      :disabled="!canZoomOut"
      :aria-label="$t('appointment.grid.zoom.out')"
      :title="$t('appointment.grid.zoom.out')"
      @click="emit('zoomOut')"
    >
      <HubIcon
        slot="icon-only"
        name="ion:remove-outline"
      />
    </ion-button>
    <ion-button
      fill="clear"
      data-testid="appointment-grid-zoom-in"
      :disabled="!canZoomIn"
      :aria-label="$t('appointment.grid.zoom.in')"
      :title="$t('appointment.grid.zoom.in')"
      @click="emit('zoomIn')"
    >
      <HubIcon
        slot="icon-only"
        name="ion:add-outline"
      />
    </ion-button>
  </div>
</template>

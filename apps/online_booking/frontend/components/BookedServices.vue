<script setup lang="ts">
import { useServiceTerms } from '../composables/useServiceTerms';
import type { BookedServiceOut } from '../../../../frontend/generated/operation-types/online_booking';

defineProps<{ services: BookedServiceOut[] }>();
const terms = useServiceTerms();
const line = (service: BookedServiceOut): string => [service.name, terms(service)].filter(Boolean).join(' · ');
</script>

<template>
  <div data-testid="ob-preview-booked-services">
    <p
      v-for="(service, index) in services"
      :key="index"
    >
      {{ line(service) }}
    </p>
  </div>
</template>

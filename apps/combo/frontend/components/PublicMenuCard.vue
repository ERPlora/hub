<script setup lang="ts">
// One menu of the menus' public page (COMBO-F17): its photo when it has one, its name and its closed price, then each
// course with what can be picked today, each with its supplement when it has one and its allergens. Read only: the
// customer orders at the table or at the counter.
import { AllergenRow, type Money } from '@erplora/ui/components';
import { IonCard, IonCardContent, IonCardHeader, IonCardSubtitle, IonCardTitle } from '@ionic/vue';
import { computed } from 'vue';

import { ownImageUrl } from '../../../../base/frontend/lib/own-image';
import { useLocale } from '../composables/useT';
import { formatDelta, formatMoney } from '../lib/format';
import type { PublicComboOut } from '../operations-public';

const props = defineProps<{
  menu: PublicComboOut;
  money: Money | undefined;
}>();

const locale = useLocale();
const photo = computed(() => ownImageUrl(props.menu.image_url));
const testid = computed(() => `combo-door-menu-${props.menu.id}`);
</script>

<template>
  <ion-card
    class="combo-door-menu ep-surface"
    :data-testid="testid"
  >
    <img
      v-if="photo"
      class="combo-door-menu__photo"
      :src="photo"
      :alt="$t('combo.door.photo', { name: menu.name })"
      loading="lazy"
    >
    <ion-card-header class="combo-door-menu__head">
      <ion-card-title
        class="combo-door-menu__name"
        :data-testid="`${testid}-name`"
      >
        {{ menu.name }}
      </ion-card-title>
      <ion-card-subtitle
        class="combo-door-menu__price"
        :data-testid="`${testid}-price`"
      >
        {{ formatMoney(menu.price, locale, money) }}
      </ion-card-subtitle>
    </ion-card-header>
    <ion-card-content class="combo-door-menu__courses">
      <section
        v-for="course in menu.groups"
        :key="course.id"
        class="combo-door-menu__course"
      >
        <h3 class="combo-door-menu__course-name">
          {{ course.name }}
        </h3>
        <ul class="combo-door-menu__choices">
          <li
            v-for="choice in course.options"
            :key="choice.id"
            :data-testid="`combo-door-choice-${choice.id}`"
          >
            <span class="combo-door-menu__dish">
              <span>{{ choice.product_name }}</span>
              <span
                v-if="choice.price_delta"
                class="combo-door-menu__delta"
              >{{ formatDelta(choice.price_delta, locale, money) }}</span>
            </span>
            <AllergenRow :codes="choice.allergens" />
          </li>
        </ul>
      </section>
    </ion-card-content>
  </ion-card>
</template>

<style scoped>
.combo-door-menu {
  margin: 0;
  overflow: hidden;
}
.combo-door-menu__photo {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
}
.combo-door-menu__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.25rem 0.75rem;
}
.combo-door-menu__name {
  overflow-wrap: anywhere;
}
.combo-door-menu__price {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--ion-text-color);
}
.combo-door-menu__courses {
  display: grid;
  gap: 1rem;
}
.combo-door-menu__course-name {
  margin: 0 0 0.375rem;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--ion-text-color);
}
.combo-door-menu__choices {
  display: grid;
  gap: 0.5rem;
}
.combo-door-menu__dish {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  color: var(--ion-text-color);
  overflow-wrap: anywhere;
}
.combo-door-menu__delta {
  flex: 0 0 auto;
  font-variant-numeric: tabular-nums;
}
</style>

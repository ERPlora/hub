<script setup lang="ts">
// One menu of the menus' public page (COMBO-F17): its photo when it has one, its name and its closed price, then each
// course with what can be picked today, each with its supplement when it has one and its allergens. Read only: the
// customer orders at the table or at the counter.
import { AllergenRow, type Money } from '@erplora/ui/components';
import { IonCard, IonCardContent } from '@ionic/vue';
import { computed } from 'vue';

import { ownImageUrl } from '../../../../base/frontend/lib/own-image';
import { useLocale } from '../composables/useT';
import { formatDelta, formatMoney } from '../lib/format';
import type { PublicComboOut } from '../../../../frontend/generated/operation-types/combo';
import './public-menu.css';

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
    <ion-card-content class="combo-door-menu__body">
      <div class="combo-door-menu__head">
        <h3
          class="combo-door-menu__name"
          :data-testid="`${testid}-name`"
        >
          {{ menu.name }}
        </h3>
        <span
          class="combo-door-menu__price"
          :data-testid="`${testid}-price`"
        >{{ formatMoney(menu.price, locale, money) }}</span>
      </div>
      <section
        v-for="course in menu.groups"
        :key="course.id"
      >
        <h4 class="combo-door-menu__course-name">
          {{ course.name }}
        </h4>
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

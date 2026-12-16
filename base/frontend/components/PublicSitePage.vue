<script setup lang="ts">
// A page of base's public door, worn in the look of the business's published website when its HTML carries one
// (`openPublicDoor(...).look`): the site's bar and footer around the page, in the site's colours and letters, so that
// going from the website to the page does not show. Without a published website it is the page alone, as the app paints
// it. The colours and letters go on the page's element as variables (`usePublicLook`); everything inside reads them.
import { openExternalLink } from '@erplora/ui/shell';
import { IonContent, IonPage } from '@ionic/vue';
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import { ownImageUrl } from '../lib/own-image';
import { type PublicLook, usePublicLook } from '../lib/public-look';
import './public-site.css';

const props = defineProps<{ look: PublicLook | null; testid: string }>();

const style = usePublicLook(() => props.look);
const route = useRoute();
const logo = computed(() => ownImageUrl(props.look?.logo_url ?? ''));
const year = new Date().getFullYear();
/** The credit's link, opened as every link out of the Hub (in the installed app, in the system browser). */
const ERPLORA = 'https://erplora.com';

function current(href: string): 'page' | undefined {
  return href === route.path ? 'page' : undefined;
}
</script>

<template>
  <ion-page
    :class="{ 'public-site': look }"
    :style="style"
    :data-testid="testid"
  >
    <ion-content>
      <header
        v-if="look"
        class="public-site__bar"
        :data-testid="`${testid}-site-bar`"
      >
        <div class="public-site__row">
          <a
            class="public-site__brand"
            href="/"
            :data-testid="`${testid}-site-home`"
          >
            <img
              v-if="logo"
              class="public-site__logo"
              :src="logo"
              alt=""
              width="40"
              height="40"
            >
            <span>{{ look.name }}</span>
          </a>
          <nav
            v-if="look.links.length"
            class="public-site__links"
          >
            <a
              v-for="link in look.links"
              :key="link.href"
              class="public-site__link"
              :href="link.href"
              :aria-current="current(link.href)"
            >{{ link.label }}</a>
          </nav>
        </div>
      </header>
      <slot />
      <footer
        v-if="look"
        class="public-site__footer"
        :data-testid="`${testid}-site-footer`"
      >
        <div class="public-site__row">
          <div class="public-site__signature">
            <a
              class="public-site__brand"
              href="/"
            >{{ look.name }}</a>
            <p
              v-if="look.footer_text"
              class="public-site__line"
            >
              {{ look.footer_text }}
            </p>
          </div>
          <div
            v-if="look.links.length"
            class="public-site__links public-site__links--column"
          >
            <a
              v-for="link in look.links"
              :key="link.href"
              class="public-site__link"
              :href="link.href"
              :aria-current="current(link.href)"
            >{{ link.label }}</a>
          </div>
        </div>
        <p class="public-site__credit">
          © {{ year }} <a
            :href="ERPLORA"
            target="_blank"
            rel="noopener"
            @click="openExternalLink(ERPLORA, $event)"
          >ERPlora</a>
        </p>
      </footer>
    </ion-content>
  </ion-page>
</template>

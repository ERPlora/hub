<script setup lang="ts">
// A page of base's public door, worn in the look of the business's published website when its HTML carries one
// (`openPublicDoor(...).look`): the site's bar and footer around the page, in the site's colours and letters, so that
// going from the website to the page does not show. Without a published website it is the page alone, as the app paints
// it. The colours and letters go on the page's element as variables (`usePublicLook`); everything inside reads them.
import { IonContent, IonPage } from '@ionic/vue';
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import { ownImageUrl } from '../lib/own-image';
import { type PublicLook, usePublicLook } from '../lib/public-look';

const props = defineProps<{ look: PublicLook | null; testid: string }>();

const style = usePublicLook(() => props.look);
const route = useRoute();
const logo = computed(() => ownImageUrl(props.look?.logo_url ?? ''));
const year = new Date().getFullYear();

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
            href="https://erplora.com"
            target="_blank"
            rel="noopener"
          >ERPlora</a>
        </p>
      </footer>
    </ion-content>
  </ion-page>
</template>

<style scoped>
/* The page's own background too: the shell rounds the content's corners, and the device's canvas would show there. */
.public-site {
  font-family: var(--ion-font-family);
  color: var(--ion-text-color);
  background: var(--ion-background-color);
}
.public-site__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 2rem;
  width: 100%;
  max-width: 1140px;
  margin: 0 auto;
  padding: 0 1rem;
  box-sizing: border-box;
}
.public-site__bar {
  padding-block: 0.75rem;
  border-bottom: 1px solid var(--ep-border);
  background: var(--ion-background-color);
}
.public-site__brand {
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  min-width: 0;
  color: var(--ion-text-color);
  font-family: var(--ep-display-font);
  font-size: 1.375rem;
  font-weight: 600;
  text-decoration: none;
  overflow-wrap: anywhere;
}
.public-site__logo {
  flex: none;
  width: 40px;
  height: 40px;
  object-fit: contain;
  border-radius: var(--ep-radius-sm);
}
.public-site__links {
  display: flex;
  flex-wrap: wrap;
  gap: 0 1.25rem;
}
.public-site__links--column {
  flex-direction: column;
}
.public-site__link {
  display: inline-flex;
  align-items: center;
  min-height: var(--ep-touch-min);
  color: var(--ep-text-muted);
  text-decoration: none;
}
.public-site__link:hover,
.public-site__link[aria-current='page'] {
  color: var(--ion-text-color);
}
.public-site__link[aria-current='page'] {
  text-decoration: underline 2px var(--ion-color-primary);
  text-underline-offset: 0.4em;
}
.public-site__footer {
  margin-top: 2.5rem;
  padding-block: 2rem 1.5rem;
  border-top: 1px solid var(--ep-border);
  background: var(--ep-surface-muted);
}
.public-site__footer .public-site__row {
  align-items: flex-start;
}
.public-site__signature {
  min-width: 0;
}
.public-site__line {
  margin: 0.5rem 0 0;
  color: var(--ep-text-muted);
  font-size: 0.875rem;
}
.public-site__credit {
  max-width: 1140px;
  margin: 1.5rem auto 0;
  padding: 1rem 1rem 0;
  box-sizing: border-box;
  border-top: 1px solid var(--ep-border);
  color: var(--ep-text-muted);
  font-size: 0.875rem;
}
.public-site__credit a {
  color: inherit;
}
</style>

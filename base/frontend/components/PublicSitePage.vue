<script setup lang="ts">
// A page of base's public door, worn in the look of the business's published website when its HTML carries one
// (`openPublicDoor(...).look`): the site's bar and footer around the page, with the links, «Log in», colours, letters
// and template the website paints its own with, so that going from the website to the page does not show. Without a
// published website it is the page alone, as the app paints it. The colours and letters go on the page's element as
// variables (`usePublicLook`), and on the bar and the footer those of a template that paints them dark. A page that is
// a screen of its own (`fill`, the chat) takes the screen under the bar, with the footer below it; one inside the
// website's own window (`bare`) wears the colours and letters without the bar and the footer, which the website shows.
// On a touch screen, Ionic scrolls the page to keep a field above the keyboard; a screen of its own goes back to its top
// once none of its fields has the keyboard, or the footer below would stay in sight and the screen's top out of it.
import { HubIcon, openExternalLink } from '@erplora/ui/shell';
import { IonContent, IonPage } from '@ionic/vue';
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';

import { useBaseI18n } from '../lib/i18n';
import { useMediaQuery } from '../lib/media-query';
import { ownImageUrl } from '../lib/own-image';
import { lookPartStyle, type PublicLook, usePublicLook } from '../lib/public-look';
import './public-site.css';

const props = defineProps<{ look: PublicLook | null; testid: string; fill?: boolean; bare?: boolean }>();

const { t } = useBaseI18n();
const style = usePublicLook(() => props.look);
const pageClass = computed(() => [
  ...(props.look ? ['public-site', `public-site--${props.look.template}`] : []),
  ...(props.fill ? ['public-site--fill'] : []),
]);
const route = useRoute();
const logo = computed(() => ownImageUrl(props.look?.logo_url ?? ''));
const barStyle = computed(() => (props.look ? lookPartStyle(props.look, 'bar') : {}));
const footerStyle = computed(() => (props.look ? lookPartStyle(props.look, 'footer') : {}));
const linksOpen = ref(false);
const linksId = `${props.testid}-site-links`;
const year = new Date().getFullYear();
/** The credit's link, opened as every link out of the Hub (in the installed app, in the system browser). */
const ERPLORA = 'https://erplora.com';

const touch = useMediaQuery('(pointer: coarse)');

function keyboardGone(event: FocusEvent): void {
  if (!props.fill || !touch.value) return;
  const content = (event.currentTarget as HTMLElement).closest('ion-content');
  // Focus moving to another field fires this first: only once it settles is the keyboard known to be gone.
  setTimeout(() => {
    if (document.activeElement?.closest('ion-input, ion-textarea')) return;
    void content?.scrollToTop(200);
  });
}

/** The link of the open page, which is also that of the addresses under it (an email's link to the chat). */
function current(href: string): 'page' | undefined {
  return href === route.path || route.path.startsWith(`${href}/`) ? 'page' : undefined;
}
</script>

<template>
  <ion-page
    :class="pageClass"
    :style="style"
    :data-testid="testid"
  >
    <ion-content>
      <div
        class="public-site__screen"
        :data-testid="`${testid}-screen`"
        @focusout="keyboardGone"
      >
        <header
          v-if="look && !bare"
          class="public-site__bar"
          :style="barStyle"
          :data-testid="`${testid}-site-bar`"
        >
          <nav class="public-site__nav">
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
              <div class="public-site__actions">
                <a
                  class="public-site__login"
                  :href="look.login.href"
                  :data-testid="`${testid}-site-login`"
                >{{ look.login.label }}</a>
                <button
                  v-if="look.bar_links.length"
                  type="button"
                  class="public-site__toggle"
                  :aria-label="t('base.publicSite.menu')"
                  :title="t('base.publicSite.menu')"
                  :aria-controls="linksId"
                  :aria-expanded="linksOpen ? 'true' : 'false'"
                  :data-testid="`${testid}-site-menu`"
                  @click="linksOpen = !linksOpen"
                >
                  <HubIcon name="ion:menu-outline" />
                </button>
              </div>
              <div
                v-if="look.bar_links.length"
                :id="linksId"
                class="public-site__links"
                :class="{ 'public-site__links--open': linksOpen }"
                :data-testid="`${testid}-site-links`"
              >
                <a
                  v-for="link in look.bar_links"
                  :key="link.href"
                  class="public-site__link"
                  :href="link.href"
                  :aria-current="current(link.href)"
                >{{ link.label }}</a>
              </div>
            </div>
          </nav>
        </header>
        <slot />
      </div>
      <footer
        v-if="look && !bare"
        class="public-site__footer"
        :style="footerStyle"
        :data-testid="`${testid}-site-footer`"
      >
        <div class="public-site__footer-body">
          <div class="public-site__columns">
            <div class="public-site__signature">
              <a
                class="public-site__footer-name"
                href="/"
              >{{ look.name }}</a>
              <p
                v-if="look.footer_text"
                class="public-site__line"
              >
                {{ look.footer_text }}
              </p>
            </div>
            <ul
              v-if="look.footer_links.length"
              class="public-site__footer-links"
            >
              <li
                v-for="link in look.footer_links"
                :key="link.href"
              >
                <a
                  :href="link.href"
                  :aria-current="current(link.href)"
                >{{ link.label }}</a>
              </li>
            </ul>
            <div class="public-site__footer-login">
              <a
                class="public-site__login"
                :href="look.login.href"
              >{{ look.login.label }}</a>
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
        </div>
      </footer>
    </ion-content>
  </ion-page>
</template>

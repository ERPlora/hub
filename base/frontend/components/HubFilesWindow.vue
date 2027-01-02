<script setup lang="ts">
// «Hub files»: the window the file picker of any field opens on Android to take a file already uploaded to Files. It
// opens on the folders and the newest files of every folder, opens a folder with its crumbs and searches every folder
// by name. What the field does not take is shown but cannot be chosen. The file chosen is read where Files serves it
// and handed to the field as a `File`, as one of the device would be.
import { acceptsFile, EmptyState, formatDateTime, InlineFeedback, syncSearchbarInputName } from '@erplora/ui/components';
import { ApiError, fetchFile, useLiveClient } from '@erplora/ui/sdk';
import { HubIcon, toastError } from '@erplora/ui/shell';
import { IonButton, IonButtons, IonContent, IonHeader, IonModal, IonSearchbar, IonSpinner, IonTitle, IonToolbar } from '@ionic/vue';
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue';

import { fileUrl } from '../lib/file-url';
import { childrenOf, extensionOf, type FilePreview, type FolderNode, formatSize, iconFor } from '../lib/files';
import { useBaseI18n } from '../lib/i18n';
import type { FileRecentItemOut } from '../../../frontend/generated/operation-types/base';
import { useBusinessZone } from '../lib/zone';

/** The newest files the window opens on, as many as a tablet shows under the folders. */
const RECENT = 6;
const TID = 'hub-files';

const props = defineProps<{ accept: string; multiple: boolean }>();
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ files: [files: File[]] }>();

const { t, locale } = useBaseI18n();
const zone = useBusinessZone();
const client = useLiveClient();
const tid = (part: string) => `${TID}-${part}`;

const searchToolbar = useTemplateRef<{ $el: Element }>('searchToolbar');
watch([searchToolbar, locale], ([toolbar]) => syncSearchbarInputName(toolbar?.$el, () => t('base.hubFiles.search')), { flush: 'post' });

const search = ref('');
const folder = ref('');
const status = ref<'loading' | 'ready' | 'error'>('loading');
const folders = shallowRef<FolderNode[]>([]);
const files = shallowRef<FileRecentItemOut[]>([]);
const crumbs = shallowRef<{ path: string; name: string }[]>([]);
/** The file being brought, while it comes. */
const bringing = ref('');
/** Each load's number: an answer to an older one is dropped. */
let seq = 0;

const searching = computed(() => search.value.trim() !== '');
const atRoot = computed(() => !searching.value && folder.value === '');
const empty = computed(() => status.value === 'ready' && !folders.value.length && !files.value.length);

async function read(): Promise<{ folders: FolderNode[]; files: FileRecentItemOut[]; crumbs: { path: string; name: string }[] }> {
  if (searching.value) {
    const found = await client.api.call('base.file.recent', { search: search.value.trim() });
    return { folders: [], files: found.files, crumbs: [] };
  }
  if (folder.value) {
    const here = await client.api.call('base.file.list', { folder: folder.value });
    return { folders: childrenOf(here.folders, folder.value), files: here.files, crumbs: here.crumbs };
  }
  const [top, recent] = await Promise.all([client.api.call('base.file.list', {}), client.api.call('base.file.recent', {})]);
  return { folders: childrenOf(top.folders, ''), files: recent.files.slice(0, RECENT), crumbs: [] };
}

async function load(): Promise<void> {
  const mine = ++seq;
  status.value = 'loading';
  try {
    const shown = await read();
    if (mine !== seq) return;
    folders.value = shown.folders;
    files.value = shown.files;
    crumbs.value = shown.crumbs;
    status.value = 'ready';
  } catch (failure) {
    if (mine !== seq) return;
    console.warn('[hub-files] the files could not be loaded', failure);
    status.value = 'error';
  }
}

watch(
  open,
  (isOpen) => {
    if (!isOpen) return;
    search.value = '';
    folder.value = '';
    void load();
  },
  { immediate: true },
);

function onSearch(value: unknown): void {
  search.value = value === null || value === undefined ? '' : String(value);
  void load();
}

function openFolder(path: string): void {
  folder.value = path;
  void load();
}

/** How Files shows a file of that type, for its icon: the newest files come without it. */
function kindOf(contentType: string): FilePreview {
  const type = contentType.toLowerCase();
  if (type.startsWith('image/')) return 'image';
  if (type === 'application/pdf') return 'pdf';
  if (type.startsWith('audio/')) return 'audio';
  if (type.startsWith('video/')) return 'video';
  if (type === 'text/csv' || type.includes('spreadsheet') || type.includes('excel')) return 'table';
  if (type.includes('json')) return 'json';
  return type.startsWith('text/') ? 'text' : '';
}

const takes = (item: FileRecentItemOut) => acceptsFile({ name: item.name, type: item.content_type }, props.accept);
const meta = (item: FileRecentItemOut) =>
  [
    extensionOf(item.name).toUpperCase(),
    formatSize(item.size, locale.value),
    formatDateTime(item.modified, locale.value, { only: 'day', timeZone: zone.value }),
  ]
    .filter(Boolean)
    .join(' · ');

const reasonOf = (failure: unknown) => (failure instanceof ApiError || failure instanceof Error ? failure.message : String(failure));

async function choose(item: FileRecentItemOut): Promise<void> {
  if (bringing.value) return;
  bringing.value = item.path;
  try {
    const { blob } = await fetchFile(fileUrl(item), item.content_type);
    emit('files', [new File([blob], item.name, { type: item.content_type })]);
    open.value = false;
  } catch (failure) {
    toastError(t('base.hubFiles.openFailed', { name: item.name, reason: reasonOf(failure) }));
  } finally {
    bringing.value = '';
  }
}
</script>

<template>
  <ion-modal
    :is-open="open"
    class="hub-files"
    :data-testid="TID"
    aria-labelledby="hub-files-title"
    @did-dismiss="open = false"
  >
    <ion-header>
      <ion-toolbar>
        <ion-title>
          <span
            id="hub-files-title"
            :data-testid="tid('title')"
          >{{ t('base.hubFiles.title') }}</span>
        </ion-title>
        <ion-buttons slot="end">
          <ion-button
            :data-testid="tid('close')"
            :aria-label="t('base.hubFiles.close')"
            :title="t('base.hubFiles.close')"
            @click="open = false"
          >
            <HubIcon
              slot="icon-only"
              name="ion:close"
            />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-toolbar ref="searchToolbar">
        <ion-searchbar
          :data-testid="tid('search')"
          :value="search"
          :placeholder="t('base.hubFiles.search')"
          :debounce="300"
          @ion-input="onSearch($event.detail.value)"
        />
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <InlineFeedback
        v-if="status === 'error'"
        tone="danger"
        :heading="t('base.files.error.heading')"
        :data-testid="tid('error')"
      >
        <template #actions>
          <ion-button
            :data-testid="tid('retry')"
            fill="outline"
            size="small"
            @click="load()"
          >
            {{ t('base.files.retry') }}
          </ion-button>
        </template>
      </InlineFeedback>
      <div
        v-else-if="status === 'loading'"
        class="hub-files__loading"
        role="status"
        :data-testid="tid('loading')"
      >
        <ion-spinner name="crescent" />
        <span>{{ t('base.hubFiles.loading') }}</span>
      </div>
      <p
        v-else-if="searching && !files.length"
        class="hub-files__empty"
        :data-testid="tid('no-match')"
      >
        {{ t('base.hubFiles.noMatch', { search: search.trim() }) }}
      </p>
      <EmptyState
        v-else-if="empty && atRoot"
        icon="folder-outline"
        :heading="t('base.files.empty')"
        :data-testid="tid('empty')"
      />
      <template v-else>
        <nav
          v-if="folder"
          class="hub-files__crumbs"
          :aria-label="t('base.hubFiles.crumbs')"
        >
          <button
            type="button"
            :data-testid="tid('crumb-root')"
            @click="openFolder('')"
          >
            {{ t('base.files.root') }}
          </button>
          <template
            v-for="(crumb, at) in crumbs"
            :key="crumb.path"
          >
            <HubIcon
              name="ion:chevron-forward"
              aria-hidden="true"
            />
            <span
              v-if="at === crumbs.length - 1"
              aria-current="page"
              :data-testid="tid(`crumb-${at}`)"
            >{{ crumb.name }}</span>
            <button
              v-else
              type="button"
              :data-testid="tid(`crumb-${at}`)"
              @click="openFolder(crumb.path)"
            >
              {{ crumb.name }}
            </button>
          </template>
        </nav>
        <template v-if="folders.length">
          <h3
            v-if="atRoot"
            class="hub-files__label"
            :data-testid="tid('folders-label')"
          >
            {{ t('base.hubFiles.folders') }}
          </h3>
          <ul class="hub-files__folders">
            <li
              v-for="node in folders"
              :key="node.path"
            >
              <button
                type="button"
                class="hub-files__folder"
                :data-testid="`hub-files-folder-${node.path}`"
                @click="openFolder(node.path)"
              >
                <HubIcon
                  name="ion:folder-outline"
                  aria-hidden="true"
                />
                <span class="hub-files__name">{{ node.name }}</span>
              </button>
            </li>
          </ul>
        </template>
        <h3
          v-if="atRoot && files.length"
          class="hub-files__label"
          :data-testid="tid('recent-label')"
        >
          {{ t('base.hubFiles.recent') }}
        </h3>
        <ul class="hub-files__list">
          <li
            v-for="(item, at) in files"
            :key="item.path"
          >
            <button
              type="button"
              class="hub-files__file"
              :disabled="!takes(item) || bringing !== ''"
              :data-testid="`hub-files-file-${at}`"
              @click="choose(item)"
            >
              <ion-spinner
                v-if="bringing === item.path"
                name="crescent"
              />
              <HubIcon
                v-else
                :name="iconFor(kindOf(item.content_type))"
                aria-hidden="true"
              />
              <span class="hub-files__text">
                <span class="hub-files__name">{{ item.name }}</span>
                <span class="hub-files__meta">{{ meta(item) }}</span>
              </span>
            </button>
          </li>
        </ul>
      </template>
    </ion-content>
  </ion-modal>
</template>

<style scoped>
/* As tall as the page allows, never measured by the screen. */
.hub-files {
  --height: calc(100% - 32px);
  --max-height: calc(100% - 32px);
  --width: min(600px, 100%);
}
.hub-files__loading {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--ep-text-muted);
}
.hub-files__empty {
  margin: 32px 8px;
  color: var(--ep-text-muted);
  text-align: center;
}
.hub-files__label {
  margin: 12px 8px 8px;
  color: var(--ep-text-muted);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.hub-files__folders,
.hub-files__list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.hub-files__folders {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 8px;
}
.hub-files__folder,
.hub-files__file {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 56px;
  padding: 8px 12px;
  border: 1px solid var(--ep-border);
  border-radius: 10px;
  background: var(--ion-card-background, var(--ion-background-color));
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.hub-files__file {
  min-height: 60px;
  padding-inline: 8px;
  border-width: 0 0 1px;
  border-radius: 0;
}
.hub-files__list li:last-child .hub-files__file {
  border-bottom: 0;
}
.hub-files__folder:hover,
.hub-files__file:hover:not(:disabled) {
  background: var(--ep-primary-tint);
}
.hub-files__file:disabled {
  cursor: default;
  opacity: 0.42;
}
.hub-files__folder ion-icon,
.hub-files__file ion-icon {
  flex: none;
  color: var(--ion-color-primary);
  font-size: 24px;
}
.hub-files__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.hub-files__name {
  min-width: 0;
  font-weight: 550;
}
.hub-files__meta {
  color: var(--ep-text-muted);
  font-size: 0.8rem;
}
.hub-files__crumbs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px;
  margin: 4px 0;
}
.hub-files__crumbs button {
  min-height: 44px;
  padding: 0 6px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--ep-primary-text, var(--ion-color-primary));
  font: inherit;
  cursor: pointer;
}
.hub-files__crumbs [aria-current] {
  padding: 0 6px;
  font-weight: 600;
}
</style>

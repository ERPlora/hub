<script setup lang="ts">
// The body of an email in the thread: a formatted one drawn element by element from the tree `mailNodes` keeps (never
// HTML painted: Trusted Types refuses it, and an email is a third party's), each quoted block folded under «View quoted
// text»; a plain one as its text, with what it quotes folded the same way. A link opens apart from the Hub.
import { openExternalLink } from '@erplora/ui/shell';
import { h, ref, type VNode, watch } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';
import { type MailNode, mailNodes } from '../lib/mailHtml';

const props = defineProps<{ html: string; text: string; quoted: string }>();

const t = useT();
const nodes = ref<MailNode[]>([]);

watch(
  () => props.html,
  async (html) => {
    nodes.value = html ? await mailNodes(html) : [];
  },
  { immediate: true },
);

function folded(children: (VNode | string)[]): VNode {
  return h('details', { class: 'ei-body__fold' }, [h('summary', t('email_inbox.thread.quoted')), ...children]);
}

function draw(node: MailNode): VNode | string {
  if (typeof node === 'string') return node;
  const children = node.children.map(draw);
  if (node.tag === 'a') {
    const href = node.attrs.href;
    return h('a', { ...node.attrs, target: '_blank', rel: 'noopener noreferrer', onClick: (event: Event) => openExternalLink(href, event) }, children);
  }
  const element = h(node.tag, { ...node.attrs }, children);
  return node.tag === 'blockquote' ? folded([element]) : element;
}

const Formatted = () => nodes.value.map(draw);
</script>

<template>
  <div
    class="ei-body"
    data-testid="email-inbox-body"
  >
    <div
      v-if="html"
      class="ei-body__html"
    >
      <Formatted />
    </div>
    <template v-else>
      <p
        class="ei-body__text"
        data-testid="email-inbox-text"
        v-text="text"
      />
      <details
        v-if="quoted"
        class="ei-body__fold"
      >
        <summary>{{ $t('email_inbox.thread.quoted') }}</summary>
        <p
          class="ei-body__quoted"
          v-text="quoted"
        />
      </details>
    </template>
  </div>
</template>

<style scoped>
.ei-body {
  overflow-wrap: anywhere;
  line-height: 1.5;
}
.ei-body__html {
  max-width: 100%;
  overflow-x: auto;
}
.ei-body__html :deep(table) {
  max-width: 100%;
  border-collapse: collapse;
}
.ei-body__html :deep(p) {
  margin: 0 0 0.75em;
}
.ei-body__text,
.ei-body__quoted {
  margin: 0;
  white-space: pre-wrap;
}
.ei-body__quoted {
  color: var(--ep-text-muted);
}
.ei-body :deep(.ei-body__fold) {
  margin-top: 8px;
}
.ei-body :deep(.ei-body__fold > summary) {
  display: inline-flex;
  align-items: center;
  min-height: var(--ep-touch-min);
  color: var(--ion-color-primary);
  font-weight: 600;
  cursor: pointer;
}
.ei-body :deep(blockquote) {
  margin: 0;
  padding-inline-start: 12px;
  border-inline-start: 3px solid var(--ep-border);
  color: var(--ep-text-muted);
}
</style>

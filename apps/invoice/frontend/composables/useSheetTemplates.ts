// The template of a quote's or a manual invoice's sheet (INVOICE-F39): the business's templates, followed live by whoever
// may read them; the one the sheet shows, with the logo and the colour its A4 shows (the one chosen, else the document's
// own, else the one for new documents; the business's logo without any); and choosing another. A new document does not
// open until it has the texts of the one for new documents: it always sends its own, and none is not the template's. With
// nothing written on it, another chosen brings its texts too; once written, or saved, only its logo and its colour.
import { useLive, useLiveClient } from '@erplora/ui/sdk';
import { toastError, useSession } from '@erplora/ui/shell';
import { computed, type Ref, shallowRef, watch } from 'vue';

import type { SheetMenuOption } from '../components/SheetMenu.vue';
import { refusal } from '../lib/refusal';
import type { PublicLookOut } from '../operations/public';
import type { TemplateOut, TemplateRowOut } from '../operations/templates';
import { useT } from './useT';

/** «Standard», no template at all: the choice of a sheet when no template is the one for new documents. */
export const STANDARD = 'standard';
const READ = 'invoice.add_quote';
const KEEP = 'invoice.manage_series';

/** What a sheet's draft gives: the template chosen for it, whether something was written, and starting from one. */
interface TemplatedDraft {
  templateId: Ref<string>;
  dirty: Readonly<Ref<boolean>>;
  start(template: TemplateOut | null): void;
}

export interface SheetTemplatesOptions {
  /** A document not saved yet, which its template fills. */
  fresh: boolean;
  /** The template a saved document has. */
  own?: () => string | undefined;
  /** It shows its own and no other (an invoice written from a quote). */
  fixed?: boolean;
  /** The business's logo. */
  logo: () => string;
}

/** The business's templates, once read; none to read for whoever may not. */
function useTemplateList() {
  const client = useLiveClient();
  const live = useSession().can(READ) ? useLive('invoice.template.list', () => ({})) : null;
  const list = computed<readonly TemplateRowOut[]>(() => live?.data.value?.templates ?? []);
  return {
    list,
    starting: computed(() => list.value.find((row) => row.is_default)),
    arrived: computed(() => !live || !!live.data.value),
    /** What it says is what the server says now, not what it said before the sheet was left. */
    current: computed(() => !live || (!!live.data.value && live.status.value !== 'loading')),
    error: computed(() => live?.error.value ?? null),
    again: () => live?.refresh(),
    none: !live,
    read: (id: string) => client.api.call('invoice.template.get', { template_id: id }),
  };
}

type TemplateList = ReturnType<typeof useTemplateList>;

/** A new document opens with the texts of the template for new documents; without them it says why. `again`, the same on
 *  a sheet left and opened as another new document. */
function useStart(draft: TemplatedDraft, fresh: boolean, from: TemplateList) {
  const t = useT();
  const ready = shallowRef(!fresh || from.none);
  const refused = shallowRef<unknown>(null);

  async function begin(): Promise<void> {
    refused.value = null;
    try {
      const first = from.starting.value;
      if (first) draft.start(await from.read(first.id));
      ready.value = true;
    } catch (error) {
      refused.value = error;
    }
  }

  watch(
    [from.current, ready],
    ([current]) => {
      if (current && !ready.value) void begin();
    },
    { immediate: true },
  );

  const why = computed(() => (ready.value ? null : (refused.value ?? from.error.value)));
  const failure = computed(() => (why.value ? (refusal(why.value, t('invoice.templates.readFailed'))?.message ?? null) : null));
  const retry = () => (from.arrived.value ? void begin() : from.again());
  const again = () => {
    ready.value = !fresh || from.none;
  };
  return { ready, failure, retry, again };
}

export function useSheetTemplates(draft: TemplatedDraft, options: SheetTemplatesOptions) {
  const t = useT();
  const session = useSession();
  const from = useTemplateList();
  const { list, starting, read } = from;
  const { ready, failure, retry, again } = useStart(draft, options.fresh, from);
  const own = () => options.own?.();
  const named = (id: string | undefined) => list.value.find((row) => row.id === id);

  const current = computed(() => named(draft.templateId.value) ?? named(own()) ?? starting.value ?? null);
  const look = computed<PublicLookOut>(() => {
    if (current.value) return { color: current.value.color, logo: current.value.logo_url };
    return { color: '', logo: from.arrived.value ? options.logo() : '' };
  });
  const canChoose = computed(() => !options.fixed && list.value.length > 0);
  const name = computed(() => current.value?.name ?? t('invoice.templates.standard'));
  const choices = computed<SheetMenuOption[]>(() => {
    const offered = list.value.map((row) => ({ id: row.id, label: row.name }));
    if (!starting.value && !named(own())) offered.unshift({ id: STANDARD, label: t('invoice.templates.standard') });
    const shown = current.value?.id ?? STANDARD;
    return offered.map((choice) => ({ ...choice, icon: 'ion:document-outline', checked: choice.id === shown }));
  });

  // One deleted elsewhere is no longer chosen.
  watch(list, () => {
    if (draft.templateId.value && !named(draft.templateId.value)) draft.templateId.value = '';
  });

  /** The template a saved document shows with none chosen for it, once `saved` is. */
  const shownAlone = (saved?: TemplateOut) => own() ?? (saved?.is_default ? saved.id : starting.value?.id);

  async function startFrom(id: string): Promise<void> {
    try {
      const template = id ? await read(id) : null;
      if (draft.dirty.value) draft.templateId.value = id;
      else draft.start(template);
    } catch (error) {
      toastError(refusal(error, t('invoice.templates.readFailed'))?.message ?? '');
    }
  }

  async function choose(choice: string): Promise<void> {
    const id = choice === STANDARD ? '' : choice;
    if (id === (current.value?.id ?? '')) return;
    if (options.fresh && !draft.dirty.value) await startFrom(id);
    else draft.templateId.value = !options.fresh && id === shownAlone() ? '' : id;
  }

  /** The sheet takes the template just saved from it. */
  function adopt(saved: TemplateOut): void {
    if (options.fixed) return;
    if (options.fresh && !draft.dirty.value) draft.start(saved);
    else draft.templateId.value = !options.fresh && saved.id === shownAlone(saved) ? '' : saved.id;
  }

  return { list, current, name, look, choices, canChoose, canKeep: session.can(KEEP), businessLogo: options.logo, ready, failure, retry, again, choose, adopt };
}

export type SheetTemplates = ReturnType<typeof useSheetTemplates>;

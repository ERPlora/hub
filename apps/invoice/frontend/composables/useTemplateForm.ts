// The window that saves a sheet as a template (INVOICE-F39): a new one or the one the sheet uses, with the sheet's free
// blocks and footnote. Its logo goes up once the template exists: one refused leaves the template saved, and another try
// changes it. Removing the template asks first.
import { type FormModalError, useConfirm } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { computed, type Ref, shallowRef, watch } from 'vue';

import type { LogoDraft } from '../components/TemplateLogoField.vue';
import { refusal } from '../lib/refusal';
import type { TemplateOut, TemplateRowOut } from '../../../../frontend/generated/operation-types/invoice';
import type { SheetTemplates } from './useSheetTemplates';
import type { TextsPayload } from './useSheetTexts';
import { useT } from './useT';

export const NEW_TEMPLATE = 'new';
/** The colour of the A4 before any template. */
const DOCUMENT_COLOR = '#0091ce';
/** `#rrggbb`, its «#» and its case as typed: what the colour field reads as one. */
export const isColor = (text: string): boolean => /^#?[0-9a-f]{6}$/i.test(text.trim());

export interface TemplateForm {
  /** The template it changes, or a new one. */
  target: string;
  name: string;
  color: string;
  isDefault: boolean;
  logo: LogoDraft;
}

const noLogo = (): LogoDraft => ({ url: '', upload: null });

function useTemplateCommands() {
  const create = useCommand('invoice.template.create');
  const update = useCommand('invoice.template.update');
  const logoSet = useCommand('invoice.template.logo_set');
  const logoRemove = useCommand('invoice.template.logo_remove');

  /** Its logo as the window says; `had` when it had one of its own. */
  async function keepLogo(saved: TemplateOut, logo: LogoDraft, had: boolean): Promise<TemplateOut> {
    if (logo.upload) return logoSet.run({ template_id: saved.id, ...logo.upload });
    return had && !logo.url ? logoRemove.run({ template_id: saved.id }) : saved;
  }

  return { create, update, keepLogo };
}

/** What the window says of a failure: the logo's under the logo, a template that is gone under «Save to». */
function useFailure() {
  const t = useT();
  const error = shallowRef<FormModalError | null>(null);
  const about = shallowRef('');

  function of(reason: unknown, step: 'template' | 'logo' | 'remove'): void {
    const fallback = { template: 'invoice.templates.form.failed', logo: 'invoice.templates.form.logoFailed', remove: 'invoice.templates.remove.failed' }[step];
    const said = refusal(reason, t(fallback)) as FormModalError;
    about.value = step;
    if (step === 'logo') {
      const message = Object.values(said.fields ?? {})[0] ?? said.message;
      error.value = { ...said, message, fields: { logo: message } };
    } else {
      error.value = said.code === 'invoice.template_not_found' ? { ...said, fields: { target: said.message } } : said;
    }
  }

  function clear(step?: string): void {
    if (!step || step === about.value) error.value = null;
  }

  return { error, of, clear };
}

/** What the window opens with, and its fields. */
function useFields(templates: SheetTemplates) {
  const t = useT();
  const blank = (): TemplateForm => ({
    target: NEW_TEMPLATE,
    name: '',
    color: templates.look.value.color || DOCUMENT_COLOR,
    isDefault: templates.list.value.length === 0,
    logo: noLogo(),
  });
  const formOf = (row: TemplateRowOut): TemplateForm => ({
    target: row.id,
    name: row.name,
    color: row.color,
    isDefault: row.is_default,
    logo: { url: row.own_logo ? row.logo_url : '', upload: null },
  });
  const form = shallowRef<TemplateForm>(blank());
  const opened = shallowRef(form.value);
  /** The template saved by a try whose logo was refused. */
  const savedId = shallowRef('');
  const shown = computed(() => (savedId.value ? null : templates.current.value));
  const editing = computed(() => (shown.value && form.value.target === shown.value.id ? shown.value : null));
  const targets = computed(() => {
    if (!shown.value) return [];
    return [
      { id: NEW_TEMPLATE, label: t('invoice.templates.form.new') },
      { id: shown.value.id, label: shown.value.name },
    ];
  });

  function choose(target: string): void {
    form.value = shown.value && target === shown.value.id ? formOf(shown.value) : blank();
    opened.value = form.value;
  }

  /** Something of the template it is saved to was changed. */
  const edited = computed(() => JSON.stringify(form.value) !== JSON.stringify(opened.value));

  return { form, edited, savedId, editing, targets, choose };
}

type Failure = ReturnType<typeof useFailure>;
type Fields = ReturnType<typeof useFields>;

/** Saving it: the template first and its logo after, its failure said where it happened. */
function useSaving(fields: Fields, failure: Failure, texts: () => TextsPayload) {
  const { create, update, keepLogo } = useTemplateCommands();
  const { form, editing, savedId } = fields;

  /** The template as the window says it, without its logo. */
  async function keep(): Promise<TemplateOut> {
    const { name, color, isDefault } = form.value;
    const { blocks, notes } = texts();
    const said = { name: name.trim(), color, is_default: isDefault, blocks, notes };
    const id = savedId.value || editing.value?.id;
    return id ? update.run({ template_id: id, ...said }) : create.run(said);
  }

  return async (): Promise<TemplateOut | null> => {
    let step: 'template' | 'logo' = 'template';
    const hadLogo = !!editing.value?.own_logo;
    try {
      const template = await keep();
      if (!editing.value) savedId.value = template.id;
      step = 'logo';
      return await keepLogo(template, form.value.logo, hadLogo);
    } catch (reason) {
      failure.of(reason, step);
      return null;
    }
  };
}

/** Removing it, once the person is sure; whether it is gone. */
function useRemoving(failure: Failure) {
  const t = useT();
  const { confirm } = useConfirm();
  const removal = useCommand('invoice.template.delete');

  return async (template: TemplateRowOut): Promise<boolean> => {
    const sure = await confirm({
      title: t('invoice.templates.remove.title', { name: template.name }),
      message: t(template.is_default ? 'invoice.templates.remove.defaultMessage' : 'invoice.templates.remove.message'),
      confirmLabel: t('invoice.templates.remove.button'),
      cancelLabel: t('invoice.cancel'),
      confirmIcon: 'ion:trash-outline',
      tone: 'danger',
    });
    if (!sure) return false;
    try {
      await removal.run({ template_id: template.id });
      toastSuccess(t('invoice.templates.remove.done', { name: template.name }));
      return true;
    } catch (reason) {
      failure.of(reason, 'remove');
      return false;
    }
  };
}

export function useTemplateForm(open: Ref<boolean>, templates: SheetTemplates, texts: () => TextsPayload) {
  const t = useT();
  const failure = useFailure();
  const fields = useFields(templates);
  const { form, edited, savedId, editing, targets, choose } = fields;
  const saved = useSaving(fields, failure, texts);
  const gone = useRemoving(failure);
  const pending = shallowRef(false);

  watch(
    open,
    (now) => {
      if (!now) return;
      savedId.value = '';
      choose(NEW_TEMPLATE);
      failure.clear();
    },
    { immediate: true },
  );

  function set<K extends keyof TemplateForm>(field: K, value: TemplateForm[K]): void {
    form.value = { ...form.value, [field]: value };
    if (field === 'logo') failure.clear('logo');
  }

  async function save(): Promise<void> {
    if (pending.value || !isColor(form.value.color)) return;
    pending.value = true;
    failure.clear();
    const template = await saved();
    pending.value = false;
    if (!template) return;
    toastSuccess(t('invoice.templates.form.saved', { name: template.name }));
    open.value = false;
    templates.adopt(template);
  }

  async function remove(): Promise<void> {
    if (editing.value && (await gone(editing.value))) open.value = false;
  }

  return { form, edited, editing, targets, error: failure.error, pending, set, choose, save, remove };
}

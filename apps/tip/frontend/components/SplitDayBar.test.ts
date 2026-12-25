// Tip pooling → «Preview», the day's state (TIP-F11): a day not approved offers «Approve», which asks first; an
// approved one says when and by whom and offers «Reopen». What the server would refuse is not offered: a day with a
// working day still open, or with tips paid out already, says why instead. What it refuses on pressing shows in the strip.
import { formatDateTime } from '@erplora/ui/components';
import { toastSuccess } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { flush } from '../../../../base/frontend/__tests__/mount-in-shell';
import { confirm } from '../__tests__/confirm-spy';
import { MANAGER, mountTip } from '../__tests__/mount-tip';
import type { PoolOut } from '../operations/pools';
import type { PreviewOut } from '../operations/split';
import SplitDayBar from './SplitDayBar.vue';

vi.mock('@erplora/ui/components', async (original) => (await import('../__tests__/confirm-spy')).componentsConfirming(original));
beforeEach(() => confirm.mockReset());

const DAY = '2026-11-25';
const PREVIEW: PreviewOut = { day: DAY, has_rules: true, open_shifts: false, rows: [], tips: 4200, declared: 500, unassigned: 0 };
const OPEN: PoolOut = {
  id: null,
  day: DAY,
  settled: false,
  settled_at: null,
  settled_by: '',
  settled_by_platform: false,
  paid: false,
  rows: [],
  tips: 0,
  declared: 0,
  unassigned: 0,
};
const SETTLED: PoolOut = { ...OPEN, id: 'p1', settled: true, settled_at: '2026-11-25T22:30:00Z', settled_by: 'Ana' };

interface Props {
  day?: string;
  pool?: PoolOut;
  preview?: PreviewOut;
}

async function setup(props: Props, locale: 'en' | 'es' = 'en') {
  const m = await mountTip(SplitDayBar, { path: '/tip/split', locale, session: MANAGER, props: { day: DAY, ...props } });
  await m.live();
  const bar = () => m.find('tip-split-day');
  const text = () => bar().text();
  const button = (name: string) => m.find(`tip-split-day-${name}`);
  const commands = () => m.sent().filter((call) => call.path.startsWith('/api/tip/pool'));
  return { ...m, bar, text, button, commands };
}

describe('SplitDayBar: nothing to say', () => {
  it.each<[string, Props]>([
    ['while the day is not known', { preview: PREVIEW }],
    ['without rules', { pool: OPEN, preview: { ...PREVIEW, has_rules: false } }],
    ['without a preview (no tips, Time clock off)', { pool: OPEN }],
    ['while the day just picked has not come', { pool: { ...OPEN, day: '2026-11-24' }, preview: PREVIEW }],
    ['while the preview of the day just picked has not come', { pool: OPEN, preview: { ...PREVIEW, day: '2026-11-24' } }],
  ])('%s', async (_, props) => {
    const s = await setup(props);
    expect(s.bar().exists()).toBe(false);
  });
});

describe('SplitDayBar: a day no person approved', () => {
  it.each([
    ['en', 'the platform'],
    ['es', 'la plataforma'],
  ] as const)('says the platform approved it, never its mark (%s)', async (locale, said) => {
    const s = await setup({ pool: { ...SETTLED, settled_by: 'system', settled_by_platform: true }, preview: PREVIEW }, locale);
    expect(s.text()).toContain(said);
    expect(s.text()).not.toContain('system');
  });
});

describe('SplitDayBar: a day not approved', () => {
  it('offers «Approve» with its icon alone, which asks first and approves the day', async () => {
    const s = await setup({ pool: OPEN, preview: PREVIEW });
    expect(s.text()).toContain("Not approved: each person's share still follows the tips and the rules.");
    const approve = s.button('approve');
    expect([approve.text(), approve.attributes('aria-label'), approve.attributes('title')]).toEqual(['', 'Approve', 'Approve']);
    expect(s.button('reopen').exists()).toBe(false);
    confirm.mockResolvedValue(true);
    s.answer(200, SETTLED);
    await approve.trigger('click');
    await flush();
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Approve this day's distribution?", confirmLabel: 'Approve', tone: 'primary' }),
    );
    expect(s.commands()).toEqual([{ method: 'POST', path: '/api/tip/pool/settle', query: {}, body: { day: DAY } }]);
    expect(toastSuccess).toHaveBeenCalledWith('Distribution approved.');
  });

  it('not confirmed, approves nothing', async () => {
    const s = await setup({ pool: OPEN, preview: PREVIEW });
    confirm.mockResolvedValue(false);
    await s.button('approve').trigger('click');
    await flush();
    expect(s.commands()).toEqual([]);
  });

  it('what the server refuses shows in the strip, until another day is picked', async () => {
    const s = await setup({ pool: OPEN, preview: PREVIEW });
    confirm.mockResolvedValue(true);
    s.answer(409, { error: { code: 'tip.day_settled', message: 'That day is already distributed.' } });
    await s.button('approve').trigger('click');
    await flush();
    expect(s.find('tip-split-day-refused').text()).toContain('That day is already distributed.');
    await s.wrapper.setProps({ day: '2026-11-24', pool: { ...OPEN, day: '2026-11-24' }, preview: { ...PREVIEW, day: '2026-11-24' } });
    await flush();
    expect(s.find('tip-split-day-refused').exists()).toBe(false);
  });

  it('with a working day still open says why, without «Approve»', async () => {
    const s = await setup({ pool: OPEN, preview: { ...PREVIEW, open_shifts: true } });
    expect(s.text()).toContain(
      'Some working days of that day are not closed or are pending review: correct them in Time clock before approving.',
    );
    expect(s.button('approve').exists()).toBe(false);
  });

  it('up to the last payout without rules says its tips are paid out, without «Approve»', async () => {
    const s = await setup({ pool: { ...OPEN, paid: true }, preview: { ...PREVIEW, open_shifts: true } });
    expect(s.text()).toBe('That day already has tips paid out.');
    expect(s.button('approve').exists()).toBe(false);
  });
});

describe('SplitDayBar: an approved day', () => {
  const when = formatDateTime(SETTLED.settled_at, 'en', { timeZone: 'Europe/Madrid' });

  it('says when and by whom, and «Reopen» reopens it at once', async () => {
    const s = await setup({ pool: SETTLED });
    expect(s.text()).toContain(`Approved on ${when} by Ana.`);
    expect(s.button('approve').exists()).toBe(false);
    const reopen = s.button('reopen');
    expect([reopen.text(), reopen.attributes('aria-label'), reopen.attributes('title')]).toEqual(['', 'Reopen', 'Reopen']);
    s.answer(200, OPEN);
    await reopen.trigger('click');
    await flush();
    expect(confirm).not.toHaveBeenCalled();
    expect(s.commands()).toEqual([{ method: 'POST', path: '/api/tip/pool/reopen', query: {}, body: { day: DAY } }]);
    expect(toastSuccess).toHaveBeenCalledWith('Distribution reopened.');
  });

  it('while the server answers, «Reopen» cannot be pressed again', async () => {
    const s = await setup({ pool: SETTLED });
    s.net.onApi(() => new Promise<Response>(() => undefined));
    expect((s.button('reopen').element as HTMLIonButtonElement).disabled).toBe(false);
    await s.button('reopen').trigger('click');
    await flush();
    expect((s.button('reopen').element as HTMLIonButtonElement).disabled).toBe(true);
  });

  it('with someone of it paid says so, without «Reopen»', async () => {
    const s = await setup({ pool: { ...SETTLED, paid: true }, preview: PREVIEW });
    expect(s.text()).toContain(`Approved on ${when} by Ana. That day already has tips paid out.`);
    expect(s.button('reopen').exists()).toBe(false);
  });
});

describe('SplitDayBar: in Spanish', () => {
  it('speaks Spanish', async () => {
    const s = await setup({ pool: OPEN, preview: PREVIEW }, 'es');
    expect(s.text()).toContain('Sin aprobar: lo de cada persona aún cambia con las propinas y las reglas.');
    expect(s.button('approve').attributes('aria-label')).toBe('Aprobar');
    const settled = await setup({ pool: SETTLED }, 'es');
    expect(settled.text()).toContain(`Aprobado el ${formatDateTime(SETTLED.settled_at, 'es', { timeZone: 'Europe/Madrid' })} por Ana.`);
    expect(settled.button('reopen').attributes('aria-label')).toBe('Reabrir');
  });
});

// STAFF-F06 «Dar de baja a un profesional»: «Terminate» on a row asks first, as the old alert did:
// «Terminate {name}? …», «Last day (today if empty)» and «Reason (optional)» (up to 500), and the red
// «Terminate». It sends `staff.member.terminate` with the day only when one is given; a refusal stays
// in the dialog.
import { DateField } from '@erplora/ui/components';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { pick } from '../../../../base/frontend/__tests__/date-time-fields';
import type { MemberRowOut } from '../../../../frontend/generated/operation-types/staff';
import { BUSINESS, business, click, ionValue, mountStaff, settle } from '../__tests__/mount-staff';
import TerminateDialog from './TerminateDialog.vue';

type Control = HTMLElement & { label?: string; value?: unknown; readonly?: boolean; disabled?: boolean; color?: string; errorText?: string };

const MEMBER = { id: 'm1', full_name: 'Ana López' } as MemberRowOut;

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountStaff(TerminateDialog, { props: { open: false, member: MEMBER }, locale });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  const date = () => m.inDoc('staff-member-terminate-termination_date') as Control;
  const reason = () => m.inDoc('staff-member-terminate-reason') as Control;
  const confirm = () => m.inDoc('staff-member-terminate-submit') as Control;
  return { ...m, date, reason, confirm };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('TerminateDialog (STAFF-F06)', () => {
  it('names the person and asks for the last day and the reason, both optional', async () => {
    const s = await setup();
    expect(s.inDoc('staff-member-terminate')?.getAttribute('aria-label')).toBe('Terminate member');
    expect(s.inDoc('staff-member-terminate-message')?.textContent).toContain('Terminate Ana López?');
    expect([s.date().label, s.date().readonly, s.reason().label]).toEqual(['Last day (today if empty)', true, 'Reason (optional)']);
    expect([s.confirm().textContent?.trim(), s.confirm().disabled, s.confirm().color]).toEqual(['Terminate', false, 'danger']);
  });

  it('sends staff.member.terminate without a day when none is given or it is cleared (today, on the server), then closes', async () => {
    const s = await setup();
    s.answer(200, { id: 'm1', termination_date: '2026-10-14' });
    await pick(s.date(), '2026-10-31');
    await pick(s.date(), '');
    await ionValue(s.reason(), 'Moves abroad', 'ionInput');
    await click(s.confirm());
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/staff/members/terminate', query: {}, body: { id: 'm1', reason: 'Moves abroad' } }]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('sends the last day when one is given', async () => {
    const s = await setup();
    s.answer(200, { id: 'm1', termination_date: '2026-10-31' });
    await pick(s.date(), '2026-10-31');
    expect(s.date().value).toBe('10/31/2026');
    await click(s.confirm());
    expect(s.sent()[0].body).toEqual({ id: 'm1', termination_date: '2026-10-31', reason: '' });
  });

  it('a refusal stays in the dialog', async () => {
    const s = await setup();
    s.answer(404, { error: { code: 'not_found', message: 'That staff member does not exist in this business.' } });
    await click(s.confirm());
    expect(s.inDoc('staff-member-terminate-error')?.textContent).toContain('That staff member does not exist in this business.');
    expect(s.wrapper.emitted('update:open')?.at(-1)).not.toEqual([false]);
  });

  it('offers no last day after today on the business\'s clock, and says the termination is at once (hub#4406)', async () => {
    // 22:30 UTC on the 18th is already the 19th in Madrid, and still the 18th in Mexico City.
    vi.useFakeTimers({ now: new Date('2026-08-18T22:30:00Z'), toFake: ['Date'] });
    const s = await setup();
    const max = () => s.wrapper.findComponent(DateField).props('max');
    await s.live();
    await s.result(BUSINESS, business());
    expect(max()).toBe('2026-08-19');
    await s.result(BUSINESS, business({ timezone: 'America/Mexico_City' }));
    expect(max()).toBe('2026-08-18');
    expect(s.inDoc('staff-member-terminate-message')?.textContent?.trim()).toBe(
      'Terminate Ana López? They leave the team at once: their record is closed and their future schedules and absences stop counting.',
    );
  });

  it('left open past midnight on the business\'s clock, the last day it offers moves to the new day by itself', async () => {
    vi.useFakeTimers({ now: new Date('2026-08-18T21:59:30Z'), toFake: ['Date', 'setInterval', 'clearInterval'] }); // 23:59:30 in Madrid
    const s = await setup();
    const max = () => s.wrapper.findComponent(DateField).props('max');
    await s.live();
    await s.result(BUSINESS, business());
    expect(max()).toBe('2026-08-18');
    vi.advanceTimersByTime(60_000);
    await settle();
    expect(max()).toBe('2026-08-19');
  });

  it('a later last day refused by the server is told under the field', async () => {
    const message = 'The last day cannot be later than today: terminating takes the person out of the team at once, so do it on their last day.';
    const s = await setup();
    s.answer(409, { error: { code: 'staff.termination_date_in_future', message, fields: { termination_date: message } } });
    await pick(s.date(), '2026-10-31');
    await click(s.confirm());
    expect(s.date().errorText).toBe(message);
    expect(s.wrapper.emitted('update:open')?.at(-1)).not.toEqual([false]);
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    expect(s.inDoc('staff-member-terminate-message')?.textContent?.trim()).toBe(
      '¿Dar de baja a Ana López? Sale del equipo en el acto: su ficha se cierra y sus horarios y ausencias futuras dejan de contar.',
    );
    expect(s.inDoc('staff-member-terminate')?.getAttribute('aria-label')).toBe('Dar de baja');
    expect([s.date().label, s.reason().label, s.confirm().textContent?.trim()]).toEqual([
      'Último día (hoy si se deja vacío)',
      'Motivo (opcional)',
      'Dar de baja',
    ]);
  });
});

describe('TerminateDialog: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('staff-member-terminate'),
      change: () => ionValue(s.reason(), 'Moves abroad', 'ionInput'),
      restore: () => ionValue(s.reason(), '', 'ionInput'),
    });
  });
});

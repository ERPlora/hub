// The «Block time» dialog's form and the commands it sends (APPOINTMENT-F16): a new block from a day and maybe a
// time and a professional, an existing one read back into the form, and what a change sends for one date or for
// it and the following ones.
import { describe, expect, it } from 'vitest';

import { LUNCH, REPEATED } from '../__tests__/blocks';
import { blockKinds, changeInput, createInput, draftOf, newDraft, onDay, repeatChanged, withTitle } from './blocks';

describe('newDraft', () => {
  it('starts on the day and time tapped, an hour long, for the professional of the column', () => {
    expect(newDraft({ day: '2026-12-09', time: '13:30', staffId: 's1', staffName: 'Ana López' })).toEqual({
      title: '',
      blockType: 'break',
      staff: { id: 's1', label: 'Ana López' },
      day: '2026-12-09',
      lastDay: '2026-12-09',
      start: '13:30',
      end: '14:30',
      allDay: false,
      repeats: '',
      until: '',
    });
  });

  it('without a time or a professional, leaves the hours to choose and blocks the whole business', () => {
    const draft = newDraft({ day: '2026-12-09' });
    expect([draft.start, draft.end, draft.staff]).toEqual(['', '', null]);
  });

  it('never ends past midnight', () => {
    expect(newDraft({ day: '2026-12-09', time: '23:30' }).end).toBe('23:59');
  });
});

describe('createInput', () => {
  it('sends the wall-clock times of the day, once, for one professional', () => {
    const draft = { ...newDraft({ day: '2026-12-09', time: '14:00', staffId: 's1', staffName: 'Ana' }), title: ' Lunch ', blockType: 'lunch' as const };
    expect(createInput(draft)).toEqual({
      title: 'Lunch',
      block_type: 'lunch',
      start: '2026-12-09T14:00',
      end: '2026-12-09T15:00',
      all_day: false,
      staff_id: 's1',
      repeat: null,
    });
  });

  it('a whole day goes from its day to its last day', () => {
    const draft = { ...newDraft({ day: '2026-12-09' }), allDay: true, lastDay: '2026-12-10' };
    expect(createInput(draft)).toMatchObject({
      start: '2026-12-09T00:00',
      end: '2026-12-10T00:00',
      all_day: true,
      staff_id: null,
    });
  });

  it('repeats until the day chosen', () => {
    const draft = { ...newDraft({ day: '2026-12-09', time: '14:00' }), repeats: 'weekly' as const, until: '2026-12-30' };
    expect(createInput(draft).repeat).toEqual({ frequency: 'weekly', until: '2026-12-30' });
  });
});

describe('withTitle', () => {
  it('an untitled block takes its type’s name; a title is kept without its spaces', () => {
    expect(withTitle({ ...newDraft({ day: '2026-12-09' }), title: '  ' }, 'Break').title).toBe('Break');
    expect(withTitle({ ...newDraft({ day: '2026-12-09' }), title: ' Lunch ' }, 'Break').title).toBe('Lunch');
  });
});

describe('draftOf', () => {
  it('reads a block back into the form', () => {
    expect(draftOf(REPEATED)).toEqual({
      title: 'Lunch',
      blockType: 'lunch',
      staff: { id: 's1', label: 'Ana López' },
      day: '2026-12-09',
      lastDay: '2026-12-09',
      start: '14:00',
      end: '15:00',
      allDay: false,
      repeats: 'daily',
      until: '2026-12-31',
    });
  });

  it('a whole-day block ends at the midnight after its last day: the form shows that last day', () => {
    const holiday = { ...LUNCH, all_day: true, staff_id: null, start: '2026-12-24T00:00:00+01:00', end: '2026-12-26T00:00:00+01:00' };
    expect(draftOf(holiday)).toMatchObject({ day: '2026-12-24', lastDay: '2026-12-25', allDay: true, staff: null });
  });
});

describe('a block over several days with its hours', () => {
  const WEEKEND = { ...LUNCH, start: '2026-12-11T18:00:00+01:00', end: '2026-12-14T09:00:00+01:00' };

  it('keeps its last day: saved as it was opened, it is not cut to its first day', () => {
    const draft = draftOf(WEEKEND);
    expect([draft.day, draft.lastDay, draft.start, draft.end]).toEqual(['2026-12-11', '2026-12-14', '18:00', '09:00']);
    expect(changeInput(WEEKEND, draft, 'one')).toMatchObject({ start: '2026-12-11T18:00', end: '2026-12-14T09:00' });
  });

  it('moved to another day, keeps its length in days', () => {
    expect(onDay(draftOf(WEEKEND), '2026-12-18')).toMatchObject({ day: '2026-12-18', lastDay: '2026-12-21' });
    expect(onDay(newDraft({ day: '2026-12-09' }), '2026-12-12')).toMatchObject({ day: '2026-12-12', lastDay: '2026-12-12' });
    expect(onDay(newDraft({ day: '' }), '2026-12-12')).toMatchObject({ day: '2026-12-12', lastDay: '2026-12-12' });
  });
});

describe('changeInput', () => {
  it('sends the whole form for one date, without its repetition', () => {
    const draft = { ...draftOf(REPEATED), end: '15:30', staff: null };
    expect(changeInput(REPEATED, draft, 'one')).toEqual({
      id: 'b2',
      title: 'Lunch',
      block_type: 'lunch',
      start: '2026-12-09T14:00',
      end: '2026-12-09T15:30',
      all_day: false,
      staff_id: null,
      scope: 'one',
    });
  });

  it('for it and the following ones, sends the repetition too', () => {
    const draft = { ...draftOf(REPEATED), until: '2027-01-15' };
    expect(changeInput(REPEATED, draft, 'following')).toMatchObject({
      scope: 'following',
      repeat: { frequency: 'daily', until: '2027-01-15' },
    });
  });
});

describe('repeatChanged', () => {
  it('says whether the repetition is no longer the block’s', () => {
    expect(repeatChanged(REPEATED, draftOf(REPEATED))).toBe(false);
    expect(repeatChanged(REPEATED, { ...draftOf(REPEATED), repeats: 'weekly' })).toBe(true);
    expect(repeatChanged(REPEATED, { ...draftOf(REPEATED), until: '2027-01-15' })).toBe(true);
    expect(repeatChanged(LUNCH, draftOf(LUNCH))).toBe(false);
  });
});

describe('blockKinds', () => {
  it('offers break, lunch, meeting, maintenance and other; a holiday or a vacation only to the block that has it', () => {
    expect(blockKinds(null)).toEqual(['break', 'lunch', 'meeting', 'maintenance', 'other']);
    expect(blockKinds({ ...LUNCH, block_type: 'holiday' })).toEqual(['break', 'lunch', 'meeting', 'maintenance', 'other', 'holiday']);
    expect(blockKinds(LUNCH)).toEqual(['break', 'lunch', 'meeting', 'maintenance', 'other']);
  });
});

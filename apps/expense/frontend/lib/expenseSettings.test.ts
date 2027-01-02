import { describe, expect, it } from 'vitest';

import type { LastSendOut, SettingsOut } from '../../../../frontend/generated/operation-types/expense';
import { dayLabel, emailsOf, periodLabel, toForm, toServer } from './expenseSettings';

const SETTINGS: SettingsOut = {
  send_enabled: true,
  send_to: ['ana@gestoria.es', 'luis@gestoria.es'],
  send_from: 'citas@bar.example',
  send_every: 'quarter',
  remind_enabled: false,
  remind_days: 3,
  updated_at: '2026-11-14T11:00:00Z',
  next_send: null,
  last_send: null,
  due: null,
  recipients: [
    { name: 'Ana', email: 'ana@gestoria.es' },
    { name: 'Luis', email: 'luis@gestoria.es' },
  ],
  senders: ['citas@bar.example'],
};

describe('the settings form', () => {
  it('holds the people chosen as their emails, the address it leaves from and the days as typed', () => {
    expect(toForm(SETTINGS)).toStrictEqual({
      send_enabled: true,
      send_to: ['ana@gestoria.es', 'luis@gestoria.es'],
      send_from: 'citas@bar.example',
      send_every: 'quarter',
      remind_enabled: false,
      remind_days: '3',
    });
  });

  it('sends the people chosen as the list the server takes, and the rest as they are', () => {
    expect(toServer({ send_to: ['ana@gestoria.es', 'luis@gestoria.es'], remind_days: 5 })).toEqual({
      send_to: ['ana@gestoria.es', 'luis@gestoria.es'],
      remind_days: 5,
    });
    expect(toServer({ send_enabled: false })).toEqual({ send_enabled: false });
  });
});

describe('the period of a sending', () => {
  it('names a quarter by its months and a month by itself', () => {
    expect(periodLabel('2026-10-01', '2026-12-31', 'es-ES')).toBe('oct–dic 2026');
    expect(periodLabel('2026-11-01', '2026-11-30', 'en-GB')).toBe('Nov 2026');
  });
});

describe('the day of a sending', () => {
  it('is said with its short month, as the language writes it', () => {
    expect(dayLabel('2027-01-01', 'es-ES')).toBe('1 ene 2027');
    expect(dayLabel('2027-01-01', 'en-US')).toBe('Jan 1, 2027');
  });
});

describe('the emails of the last sending', () => {
  it('counts the ones that went and the ones on their way, and keeps the ones that did not go', () => {
    const last: LastSendOut = {
      period_from: '2026-07-01',
      period_to: '2026-09-30',
      emails: [
        { to_address: 'ana@gestoria.es', status: 'sent', failure: '' },
        { to_address: 'luis@gestoria.es', status: 'failed', failure: 'refused' },
        { to_address: 'eva@gestoria.es', status: 'queued', failure: '' },
        { to_address: 'jon@gestoria.es', status: 'sending', failure: '' },
      ],
    };
    expect(emailsOf(last)).toEqual({
      sent: 1,
      going: 2,
      failed: [{ to_address: 'luis@gestoria.es', status: 'failed', failure: 'refused' }],
    });
  });
});

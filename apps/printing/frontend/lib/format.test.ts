// What the printing screens paint from the server's rows: how long a job has waited («3 min»), a job's
// name («Receipt T-000123», or «Receipt · 14/10/26, 23:05» without a number), its detail line, a printer's
// address and paper, and the tone of each status.
import { createShellI18n } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import en from '../locale/en.json';
import es from '../locale/es.json';
import type { JobOut } from '../operations/jobs';
import type { PrinterOut } from '../operations/printers';
import { JOB_TONE, jobDetail, jobFlags, jobTitle, printerAddress, printerName, printerPaper, printerState, STATE_TONE, waited } from './format';

const i18n = createShellI18n({ locale: 'en', messages: { en, es } });
const t = (key: string, named?: Record<string, unknown>) => (named ? i18n.global.t(key, named) : i18n.global.t(key));

const NOW = new Date('2026-10-14T21:10:00Z');

const job = (more: Partial<JobOut> = {}): JobOut =>
  ({
    id: 'j1',
    kind: 'document',
    document_type: 'receipt',
    reference: 'T-000123',
    status: 'pending',
    leased_until: null,
    last_error: '',
    stale: false,
    detail: '',
    retried_by: '',
    cancelled_by: '',
    cancel_reason: '',
    created_at: '2026-10-14T21:05:00Z',
    ...more,
  }) as JobOut;

const printer = (more: Partial<PrinterOut> = {}): PrinterOut =>
  ({ kind: 'network', address: '192.168.1.50', port: 9100, paper_width: 80, ...more }) as PrinterOut;

describe('waited', () => {
  it('says seconds, minutes or hours, rounded down', () => {
    expect(waited('2026-10-14T21:09:35Z', NOW, t)).toBe('25\u00a0s');
    expect(waited('2026-10-14T21:07:00Z', NOW, t)).toBe('3\u00a0min');
    expect(waited('2026-10-14T18:00:00Z', NOW, t)).toBe('3\u00a0h');
    expect(waited('2026-10-14T21:11:00Z', NOW, t)).toBe('0\u00a0s');
  });

  it('keeps the number with its unit: a narrow card never breaks «0» from «s»', () => {
    const inSpanish = (key: string, named?: Record<string, unknown>) => i18n.global.t(key, named ?? {}, { locale: 'es' });
    for (const [translate, from] of [
      [t, '2026-10-14T21:09:35Z'],
      [t, '2026-10-14T21:07:00Z'],
      [t, '2026-10-14T18:00:00Z'],
      [inSpanish, '2026-10-14T21:09:35Z'],
      [inSpanish, '2026-10-14T21:07:00Z'],
      [inSpanish, '2026-10-14T18:00:00Z'],
    ] as const) {
      const age = waited(from, NOW, translate);
      expect(age, age).toMatch(/^\d+ (s|min|h)$/);
    }
  });
});

describe('jobTitle', () => {
  const MADRID = { locale: 'en', timeZone: 'Europe/Madrid' };

  it('names a job by its document and its number', () => {
    expect(jobTitle(job(), t, MADRID)).toBe('Receipt T-000123');
    expect(jobTitle(job({ document_type: 'kitchen_order', reference: '42' }), t, MADRID)).toBe('Kitchen order 42');
  });

  it('a test page and the drawer are named by what they are', () => {
    expect(jobTitle(job({ kind: 'test_page', document_type: '', reference: 'Kitchen' }), t, MADRID)).toBe('Test page Kitchen');
    expect(jobTitle(job({ kind: 'drawer', document_type: '', reference: 'T-1' }), t, MADRID)).toBe('Open the drawer T-1');
  });

  it('without a number, by when it was asked for, on the business’s clock', () => {
    const asked = job({ reference: '', created_at: '2026-12-24T06:34:00Z' });

    expect(jobTitle(asked, t, MADRID).replace(/\s/g, ' ')).toBe('Receipt · Dec 24, 2026, 7:34 AM');
    expect(jobTitle(asked, t, { locale: 'en', timeZone: 'America/Los_Angeles' }).replace(/\s/g, ' ')).toBe('Receipt · Dec 23, 2026, 10:34 PM');
  });
});

describe('jobDetail', () => {
  it('says why a job is where it is in the server’s words', () => {
    expect(jobDetail(job(), t, NOW)).toBe('');
    expect(jobDetail(job({ status: 'failed', detail: 'Last error: out of paper' }), t, NOW)).toBe('Last error: out of paper');
  });

  it('adds that its device did not answer once its lease ended since it was read, and says it once', () => {
    const sent = { status: 'sent', leased_until: '2026-10-14T21:09:00Z' } as const;
    expect(jobDetail(job({ ...sent, stale: false, detail: 'Sent again by Ana' }), t, NOW)).toBe('Sent again by Ana · No answer from the device');
    expect(jobDetail(job({ ...sent, stale: true, detail: 'No answer from the device' }), t, NOW)).toBe('No answer from the device');
  });
});

describe('jobFlags', () => {
  it('reads from the clock whether a sent job is still the device’s', () => {
    const sent = job({ status: 'sent', leased_until: '2026-10-14T21:10:30Z' });
    expect(jobFlags(sent, NOW)).toEqual({ stale: false, retryable: false, cancellable: false });
    expect(jobFlags(sent, new Date('2026-10-14T21:11:00Z'))).toEqual({ stale: true, retryable: true, cancellable: true });
  });

  it('a queued, failed or unknown job is retried and cancelled; a printed or cancelled one, neither', () => {
    expect(jobFlags(job({ status: 'pending' }), NOW)).toEqual({ stale: false, retryable: true, cancellable: true });
    expect(jobFlags(job({ status: 'failed' }), NOW)).toEqual({ stale: false, retryable: true, cancellable: true });
    expect(jobFlags(job({ status: 'unknown' }), NOW)).toEqual({ stale: false, retryable: true, cancellable: true });
    expect(jobFlags(job({ status: 'done' }), NOW)).toEqual({ stale: false, retryable: false, cancellable: false });
    expect(jobFlags(job({ status: 'cancelled' }), NOW)).toEqual({ stale: false, retryable: false, cancellable: false });
  });
});

describe('an unknown job', () => {
  const inSpanish = (key: string) => i18n.global.t(key, {}, { locale: 'es' });

  it('is named as the paper a person has to check, in both languages', () => {
    expect([t('printing.status.unknown'), inSpanish('printing.status.unknown')]).toEqual([
      'Unknown: check the paper',
      'Desconocido: revisa el papel',
    ]);
  });
});

describe('the lettered test', () => {
  const inSpanish = (key: string, named: Record<string, unknown> = {}) => i18n.global.t(key, named, { locale: 'es' });

  it('asks which line shows the € right, letter by letter, in both languages', () => {
    expect([t('printing.modal.probe.question'), inSpanish('printing.modal.probe.question')]).toEqual([
      'Which line shows € correctly?',
      '¿Qué línea muestra bien el €?',
    ]);
    expect([t('printing.modal.probe.line', { label: 'D' }), inSpanish('printing.modal.probe.line', { label: 'D' })]).toEqual([
      'Line D',
      'Línea D',
    ]);
    expect([t('printing.modal.probe.none'), inSpanish('printing.modal.probe.none')]).toEqual(['None of them', 'Ninguna']);
  });
});

describe('printerState', () => {
  it('waits once its oldest job has waited over a minute, by the clock', () => {
    const queued = printer({ is_active: true, last_printed_at: null, last_failed_at: null, oldest_pending_at: '2026-10-14T21:09:30Z' });
    expect(printerState(queued, NOW)).toBe('ready');
    expect(printerState(queued, new Date('2026-10-14T21:10:31Z'))).toBe('waiting');
  });

  it('is inactive, or failing while its last failure is newer than its last paper', () => {
    expect(printerState(printer({ is_active: false }), NOW)).toBe('inactive');
    const failing = printer({ is_active: true, last_failed_at: '2026-10-14T21:00:00Z', last_printed_at: '2026-10-14T20:00:00Z', oldest_pending_at: null });
    expect(printerState(failing, NOW)).toBe('failing');
    expect(printerState({ ...failing, last_printed_at: '2026-10-14T21:05:00Z' }, NOW)).toBe('ready');
  });
});

describe('a printer', () => {
  it('shows its address as the app reaches it', () => {
    expect(printerAddress(printer())).toBe('192.168.1.50:9100');
    expect(printerAddress(printer({ kind: 'bluetooth', address: 'AA:BB:CC:DD:EE:FF', port: null }))).toBe('AA:BB:CC:DD:EE:FF');
    expect(printerAddress(printer({ kind: 'system', address: '', port: null }))).toBe('—');
  });

  it('shows its paper', () => {
    expect(printerPaper(printer(), t)).toBe('80 mm');
    expect(printerPaper(printer({ paper_width: 58 }), t)).toBe('58 mm');
    expect(printerPaper(printer({ kind: 'system' }), t)).toBe('A4');
  });

  it('is named as it is, and says «(inactive)» while it is switched off', () => {
    const inSpanish = (key: string, named?: Record<string, unknown>) => i18n.global.t(key, named ?? {}, { locale: 'es' });
    expect(printerName(printer({ name: 'Kitchen', is_active: true }), t)).toBe('Kitchen');
    expect(printerName(printer({ name: 'Kitchen', is_active: false }), t)).toBe('Kitchen (inactive)');
    expect(printerName(printer({ name: 'Cocina', is_active: false }), inSpanish)).toBe('Cocina (inactiva)');
  });
});

describe('tones', () => {
  it('give each state and status its colour', () => {
    expect(STATE_TONE).toEqual({ ready: 'success', waiting: 'warning', failing: 'danger', inactive: 'neutral' });
    expect(JOB_TONE).toEqual({
      pending: 'warning',
      sent: 'info',
      done: 'success',
      failed: 'danger',
      unknown: 'warning',
      cancelled: 'neutral',
    });
  });
});

// One appointment of «By professional · Day»: who and what it says, the lines its height holds, its state's look,
// and the bottom grip only what may move carries, whose press does not reach the block.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it, vi } from 'vitest';

import type { AppointmentRow } from '../../../../frontend/generated/operation-types/appointment';
import { mountAppointment } from '../__tests__/mount-appointment';
import DayGridBlock from './DayGridBlock.vue';

const ROW = { id: 'a1', customer_name: 'Lucía Pérez', service_names: 'Haircut', status: 'confirmed' } as AppointmentRow;
const LABEL = '10:00 AM Lucía Pérez — Haircut';

async function setup(props: Record<string, unknown> = {}) {
  return mountAppointment(DayGridBlock, { props: { row: ROW, movable: true, label: LABEL, lines: 3, ...props } });
}

describe('DayGridBlock', () => {
  it('says who and what with the lines it is told, its state and movability in its classes, and the whole appointment as its name and title', async () => {
    const m = await setup();
    const block = m.wrapper.find('[data-testid="appointment-grid-appointment"]');
    expect(block.attributes('data-id')).toBe('a1');
    expect(block.attributes('aria-label')).toBe(LABEL);
    expect(block.attributes('title')).toBe(LABEL);
    expect(block.classes()).toContain('day-grid__appointment--confirmed');
    expect(block.classes()).toContain('day-grid__appointment--movable');
    expect(block.find('strong').text()).toBe('Lucía Pérez');
    expect(block.find('.day-grid__text').text()).toContain('Haircut');
    expect(block.find('.day-grid__text').attributes('style')).toBe('--day-grid-lines: 3;');
  });

  it('only what may move carries the grip, with its hint; pressing it says so without reaching the block', async () => {
    const m = await setup();
    const block = m.wrapper.find('[data-testid="appointment-grid-appointment"]');
    const grip = m.wrapper.find('[data-testid="appointment-grid-resize"]');
    expect(grip.attributes('title')).toBe('Drag to change the duration');
    expect(grip.attributes('aria-hidden')).toBe('true');
    const onBlock = vi.fn();
    block.element.addEventListener('pointerdown', onBlock);
    const event = new PointerEvent('pointerdown', { bubbles: true });
    grip.element.dispatchEvent(event);
    expect(m.wrapper.emitted('resizeDown')).toEqual([[event]]);
    expect(onBlock).not.toHaveBeenCalled();

    const fixed = await setup({ movable: false });
    expect(fixed.wrapper.find('[data-testid="appointment-grid-resize"]').exists()).toBe(false);
    expect(fixed.wrapper.find('[data-testid="appointment-grid-appointment"]').classes()).not.toContain('day-grid__appointment--movable');
  });

  it('a finger on the grip never scrolls the agenda: the browser leaves its moves to the stretch', () => {
    const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'DayGridBlock.css'), 'utf8');
    const grip = /\.day-grid__grip\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(grip).toMatch(/(^|;)\s*touch-action:\s*none\s*;/);
  });
});

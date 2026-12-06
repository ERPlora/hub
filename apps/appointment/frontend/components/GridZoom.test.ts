// The size of «By professional · Day» (APPOINTMENT-F29): a magnifier and two buttons that are only their icon, «Zoom
// out» (more hours) and «Zoom in» (more of each appointment), each with its label as its name and title; the one that
// has reached its end is off.
import { describe, expect, it } from 'vitest';

import { iconOnly, iconOnlyNamed } from '../../../../base/frontend/__tests__/icon-only';
import { mountAppointment } from '../__tests__/mount-appointment';
import GridZoom from './GridZoom.vue';

async function setup(props: { canZoomIn: boolean; canZoomOut: boolean }) {
  return mountAppointment(GridZoom, { props });
}

describe('GridZoom', () => {
  it('a group named «Agenda size» with «Zoom out» and «Zoom in», only their icons', async () => {
    const s = await setup({ canZoomIn: true, canZoomOut: true });
    const group = s.find('appointment-grid-zoom');
    expect(group.attributes('role')).toBe('group');
    expect(group.attributes('aria-label')).toBe('Agenda size');
    expect(iconOnly(s.find('appointment-grid-zoom-out'))).toEqual(iconOnlyNamed('Zoom out'));
    expect(iconOnly(s.find('appointment-grid-zoom-in'))).toEqual(iconOnlyNamed('Zoom in'));
  });

  it('each button asks for its step', async () => {
    const s = await setup({ canZoomIn: true, canZoomOut: true });
    await s.find('appointment-grid-zoom-in').trigger('click');
    expect(s.wrapper.emitted('zoomIn'), '«Zoom in» asks to zoom in').toHaveLength(1);
    expect(s.wrapper.emitted('zoomOut'), '«Zoom in» does not zoom out').toBeUndefined();
    await s.find('appointment-grid-zoom-out').trigger('click');
    expect(s.wrapper.emitted('zoomIn')).toHaveLength(1);
    expect(s.wrapper.emitted('zoomOut')).toHaveLength(1);
  });

  it('the button that has reached its end is off', async () => {
    const s = await setup({ canZoomIn: false, canZoomOut: true });
    const off = (testid: string) => (s.find(testid).element as HTMLElement & { disabled?: boolean }).disabled;
    expect(off('appointment-grid-zoom-in')).toBe(true);
    expect(off('appointment-grid-zoom-out')).toBe(false);
  });
});

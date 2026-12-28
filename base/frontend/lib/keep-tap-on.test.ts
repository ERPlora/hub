import { afterEach, describe, expect, it, vi } from 'vitest';

import { keepTapOn } from './keep-tap-on';

afterEach(() => {
  document.body.innerHTML = '';
});

function page() {
  document.body.innerHTML = '<div id="control"><span id="knob"></span></div><button id="other"></button>';
  const other = document.getElementById('other')!;
  const reached = vi.fn();
  other.addEventListener('click', reached);
  return { control: document.getElementById('control')!, knob: document.getElementById('knob')!, other, reached };
}

function click(element: Element, pointerType: string, detail = 1): PointerEvent {
  const event = new PointerEvent('click', { bubbles: true, cancelable: true, composed: true, pointerType, detail });
  element.dispatchEvent(event);
  return event;
}

const press = (element: Element, type: 'pointerdown' | 'keydown') =>
  element.dispatchEvent(type === 'keydown' ? new KeyboardEvent('keydown', { bubbles: true, key: 'Tab' }) : new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));

describe('keepTapOn', () => {
  it('stops the finger’s click that lands outside the control before anything sees it', () => {
    const { control, other, reached } = page();
    keepTapOn(control);
    const event = click(other, 'touch');
    expect(reached).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(true);
  });

  it('stops a pen’s click the same way', () => {
    const { control, other, reached } = page();
    keepTapOn(control);
    click(other, 'pen');
    expect(reached).not.toHaveBeenCalled();
  });

  it('lets the click through when it lands on the control, inside it too', () => {
    const { control, knob } = page();
    const onControl = vi.fn();
    control.addEventListener('click', onControl);
    keepTapOn(control);
    const event = click(knob, 'touch');
    expect(onControl).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(false);
  });

  it('only weighs the next click: the one after goes wherever it lands', () => {
    const { control, other, reached } = page();
    keepTapOn(control);
    click(control, 'touch');
    click(other, 'touch');
    expect(reached).toHaveBeenCalledTimes(1);
  });

  it.each(['pointerdown', 'keydown'] as const)('a new %s is somebody’s own: its click goes through', (type) => {
    const { control, other, reached } = page();
    keepTapOn(control);
    press(other, type);
    click(other, 'touch');
    expect(reached).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['the keyboard', '', 0],
    ['a mouse', 'mouse', 1],
  ])('never stops a click of %s', (_who, pointerType, detail) => {
    const { control, other, reached } = page();
    keepTapOn(control);
    click(other, pointerType, detail);
    expect(reached).toHaveBeenCalledTimes(1);
  });
});

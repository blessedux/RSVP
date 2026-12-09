import { describe, expect, test } from 'bun:test';
import { chooseDisplay, placeStrip, stripHeight } from './geometry';
import { DisplayMetrics } from './types';

const notched: DisplayMetrics = {
  id: 'built-in:0:0',
  name: 'Built-in Retina Display',
  x: 0,
  y: 0,
  width: 1512,
  height: 982,
  scaleFactor: 2,
  menuBarHeight: 37,
  safeTop: 37,
  hasNotch: true,
  isBuiltin: true,
  isPrimary: true,
};

describe('placeStrip', () => {
  test('centres under the notch and clears the menu bar', () => {
    const frame = placeStrip(notched, 680, 4, 36);
    expect(frame).toEqual({
      x: (1512 - 680) / 2,
      y: 41,
      width: 680,
      height: stripHeight(36),
    });
  });

  test('uses the safe area when it is taller than the menu bar', () => {
    const frame = placeStrip({ ...notched, menuBarHeight: 24, safeTop: 40 }, 680, 0, 36);
    expect(frame.y).toBe(40);
  });

  test('sits below a classic menu bar on a display without a notch', () => {
    const frame = placeStrip({
      ...notched,
      hasNotch: false,
      safeTop: 0,
      menuBarHeight: 24,
    }, 680, 4, 36);
    expect(frame.y).toBe(28);
  });

  test('centres on an external display arranged beside the laptop', () => {
    const frame = placeStrip({
      id: 'external:1512:0',
      name: 'Studio Display',
      x: 1512,
      y: -200,
      width: 2560,
      height: 1440,
      scaleFactor: 2,
      menuBarHeight: 0,
      safeTop: 0,
      hasNotch: false,
      isBuiltin: false,
      isPrimary: false,
    }, 800, 8, 36);
    expect(frame.x).toBe(1512 + (2560 - 800) / 2);
    expect(frame.y).toBe(-192);
  });

  test('a negative offset tucks the strip closer to the lens', () => {
    const frame = placeStrip(notched, 680, -12, 36);
    expect(frame.y).toBe(25);
  });

  test('does not grow wider than the display', () => {
    const frame = placeStrip({ ...notched, width: 500 }, 900, 0, 36);
    expect(frame.width).toBe(500);
    expect(frame.x).toBe(0);
  });
});

describe('chooseDisplay', () => {
  const external: DisplayMetrics = {
    ...notched,
    id: 'studio:1512:0',
    name: 'Studio Display',
    x: 1512,
    isBuiltin: false,
    isPrimary: false,
    hasNotch: false,
  };

  test('prefers the built-in display', () => {
    expect(chooseDisplay([external, notched], 'builtin')?.id).toBe(notched.id);
  });

  test('follows an explicit display id', () => {
    expect(chooseDisplay([notched, external], external.id)?.name).toBe('Studio Display');
  });

  test('falls back to the built-in display when the saved id is gone', () => {
    expect(chooseDisplay([external, notched], 'missing')?.isBuiltin).toBe(true);
  });
});

describe('stripHeight', () => {
  test('stays inside a slim band', () => {
    expect(stripHeight(12)).toBe(52);
    expect(stripHeight(36)).toBe(79);
    expect(stripHeight(200)).toBe(180);
  });
});

import { DisplayMetrics, StripFrame } from './types';

/** Window height for a font size, in logical points. */
export function stripHeight(fontSize: number): number {
  return Math.round(Math.min(180, Math.max(52, fontSize * 1.65 + 20)));
}

/**
 * Centre a strip on a display, as close to the camera as the menu bar allows.
 *
 * The inset is the larger of the menu-bar height and the screen's top safe
 * area (the notch on a MacBook Pro). offsetTop then nudges down, or up when
 * negative. Coordinates are global logical points, top-left origin, matching
 * the desktop shell.
 */
export function placeStrip(
  display: DisplayMetrics,
  width: number,
  offsetTop: number,
  fontSize: number,
): StripFrame {
  const inset = Math.max(0, display.safeTop, display.menuBarHeight);
  const height = stripHeight(fontSize);
  const clampedWidth = Math.min(Math.max(200, width), Math.max(200, display.width));
  const x = display.x + (display.width - clampedWidth) / 2;
  const y = display.y + inset + offsetTop;
  return { x, y, width: clampedWidth, height };
}

export function chooseDisplay(displays: DisplayMetrics[], displayId: string): DisplayMetrics | null {
  if (displays.length === 0) return null;
  const exact = displays.find(display => display.id === displayId);
  if (exact) return exact;
  if (displayId === 'primary') {
    return displays.find(display => display.isPrimary) ?? displays[0];
  }
  return displays.find(display => display.isBuiltin)
    ?? displays.find(display => display.isPrimary)
    ?? displays[0];
}

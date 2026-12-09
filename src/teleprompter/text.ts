import { clampWPM } from '../reader/clock';
import { tokenize } from '../reader/tokenize';
import { DEFAULT_SETTINGS, PrompterMode, TeleprompterSettings } from './types';

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function isMode(value: unknown): value is PrompterMode {
  return value === 'rsvp' || value === 'scroll' || value === 'titles';
}

export function normalizeSettings(input: unknown): TeleprompterSettings {
  const src = (input && typeof input === 'object' ? input : {}) as Partial<TeleprompterSettings>;
  const defaults = DEFAULT_SETTINGS;
  return {
    script: typeof src.script === 'string' ? src.script : defaults.script,
    mode: isMode(src.mode) ? src.mode : defaults.mode,
    wpm: clampWPM(typeof src.wpm === 'number' && Number.isFinite(src.wpm) ? src.wpm : defaults.wpm),
    fontSize: clamp(src.fontSize, 18, 84, defaults.fontSize),
    opacity: clamp(src.opacity, 0, 1, defaults.opacity),
    width: clamp(src.width, 320, 1400, defaults.width),
    offsetTop: clamp(src.offsetTop, -80, 240, defaults.offsetTop),
    mirror: typeof src.mirror === 'boolean' ? src.mirror : defaults.mirror,
    excludeFromCapture: typeof src.excludeFromCapture === 'boolean' ? src.excludeFromCapture : defaults.excludeFromCapture,
    displayId: typeof src.displayId === 'string' && src.displayId.trim() ? src.displayId : defaults.displayId,
    stripVisible: typeof src.stripVisible === 'boolean' ? src.stripVisible : defaults.stripVisible,
    wordIndex: Math.round(clamp(src.wordIndex, 0, 1_000_000, 0)),
    titleIndex: Math.round(clamp(src.titleIndex, 0, 1_000_000, 0)),
  };
}

/** One title per non-empty line. */
export function parseTitles(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line.length > 0);
}

/**
 * Word index where each blank-line-separated block begins.
 * The concatenation matches tokenize() of the whole script.
 */
export function paragraphStartIndices(text: string): number[] {
  const starts: number[] = [];
  let count = 0;
  for (const part of text.split(/\n\s*\n/)) {
    const tokens = tokenize(part);
    if (tokens.length === 0) continue;
    starts.push(count);
    count += tokens.length;
  }
  return starts.length > 0 ? starts : [0];
}

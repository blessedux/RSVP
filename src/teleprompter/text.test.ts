import { describe, expect, test } from 'bun:test';
import { tokenize } from '../reader/tokenize';
import { normalizeSettings, paragraphStartIndices, parseTitles } from './text';

describe('parseTitles', () => {
  test('uses one non-empty line per title', () => {
    expect(parseTitles('  The Quiet Hour  \n\nNorth Light\n  \nCut to the smile\r\n')).toEqual([
      'The Quiet Hour',
      'North Light',
      'Cut to the smile',
    ]);
  });

  test('returns nothing for blank input', () => {
    expect(parseTitles(' \n\n ')).toEqual([]);
  });
});

describe('paragraphStartIndices', () => {
  test('matches tokenizing the whole script', () => {
    const script = 'Hold your eyes.\n\nOn the lens.\nStill one paragraph';
    const starts = paragraphStartIndices(script);
    const tokens = tokenize(script);
    expect(starts).toEqual([0, 3]);
    expect(tokenize('Hold your eyes.').length + tokenize('On the lens.\nStill one paragraph').length).toBe(tokens.length);
  });

  test('ignores empty blocks', () => {
    expect(paragraphStartIndices('\n\nHello there\n\n')).toEqual([0]);
  });
});

describe('normalizeSettings', () => {
  test('fills defaults for an empty file', () => {
    const settings = normalizeSettings({});
    expect(settings.mode).toBe('rsvp');
    expect(settings.wpm).toBe(150);
    expect(settings.excludeFromCapture).toBe(true);
    expect(settings.displayId).toBe('builtin');
  });

  test('clamps speed, size, and a bad mode', () => {
    const settings = normalizeSettings({
      mode: 'karaoke',
      wpm: 163,
      fontSize: 4,
      opacity: 2,
      width: 20,
      offsetTop: -500,
      mirror: true,
    });
    expect(settings.mode).toBe('rsvp');
    expect(settings.wpm).toBe(175);
    expect(settings.fontSize).toBe(18);
    expect(settings.opacity).toBe(1);
    expect(settings.width).toBe(320);
    expect(settings.offsetTop).toBe(-80);
    expect(settings.mirror).toBe(true);
  });
});

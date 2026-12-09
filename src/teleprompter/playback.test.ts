import { describe, expect, test } from 'bun:test';
import { playbackContext, reducePlayback } from './playback';
import { PlaybackState } from './types';

const script = 'Hold your eyes on the lens.\n\nThen smile for the cut.';
const idle: PlaybackState = { playing: false, wordIndex: 0, titleIndex: 0 };

describe('rsvp transport', () => {
  const ctx = playbackContext(script, 'rsvp');

  test('plays, ticks, and stops on the last word', () => {
    let state = reducePlayback(idle, 'play', ctx);
    expect(state.playing).toBe(true);
    for (let i = 0; i < ctx.wordCount + 2; i += 1) {
      state = reducePlayback(state, 'tick', ctx);
    }
    expect(state.playing).toBe(false);
    expect(state.wordIndex).toBe(ctx.wordCount - 1);
  });

  test('play at the end starts over', () => {
    const ended = reducePlayback({ playing: false, wordIndex: ctx.wordCount - 1, titleIndex: 0 }, 'play', ctx);
    expect(ended).toEqual({ playing: true, wordIndex: 0, titleIndex: 0 });
  });

  test('word steps pause and title steps jump paragraphs without pausing', () => {
    const mid = { playing: true, wordIndex: 1, titleIndex: 0 };
    expect(reducePlayback(mid, 'next-word', ctx).playing).toBe(false);
    expect(reducePlayback(mid, 'next-word', ctx).wordIndex).toBe(2);
    const jumped = reducePlayback(mid, 'next-title', ctx);
    expect(jumped.playing).toBe(true);
    expect(jumped.wordIndex).toBe(ctx.paragraphStarts[1]);
    expect(reducePlayback(jumped, 'prev-title', ctx).wordIndex).toBe(0);
  });

  test('restart returns to the start and keeps rolling', () => {
    const state = reducePlayback({ playing: true, wordIndex: 4, titleIndex: 1 }, 'restart', ctx);
    expect(state).toEqual({ playing: true, wordIndex: 0, titleIndex: 0 });
  });
});

describe('titles transport', () => {
  const titles = 'The Quiet Hour\nNorth Light\nCut to the smile';
  const ctx = playbackContext(titles, 'titles');

  test('steps one title at a time and stops after the last', () => {
    let state = reducePlayback(idle, 'play', ctx);
    expect(state.titleIndex).toBe(0);
    state = reducePlayback(state, 'tick', ctx);
    expect(state.titleIndex).toBe(1);
    state = reducePlayback(state, 'next-title', ctx);
    expect(state.titleIndex).toBe(2);
    expect(state.playing).toBe(true);
    state = reducePlayback(state, 'tick', ctx);
    expect(state.playing).toBe(false);
    expect(state.titleIndex).toBe(2);
  });

  test('arrow keys cue the previous title', () => {
    const state = reducePlayback({ playing: true, wordIndex: 0, titleIndex: 2 }, 'prev-word', ctx);
    expect(state.titleIndex).toBe(1);
    expect(state.playing).toBe(false);
  });
});

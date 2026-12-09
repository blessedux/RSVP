import { tokenize } from '../reader/tokenize';
import { paragraphStartIndices, parseTitles } from './text';
import { PlaybackAction, PlaybackState, PrompterMode } from './types';

export interface PlaybackContext {
  mode: PrompterMode;
  wordCount: number;
  titleCount: number;
  paragraphStarts: number[];
}

export function playbackContext(script: string, mode: PrompterMode): PlaybackContext {
  return {
    mode,
    wordCount: tokenize(script).length,
    titleCount: parseTitles(script).length,
    paragraphStarts: paragraphStartIndices(script),
  };
}

function previousParagraph(wordIndex: number, starts: number[]): number {
  let target = starts[0] ?? 0;
  for (const start of starts) {
    if (start < wordIndex) target = start;
    else break;
  }
  return target;
}

function nextParagraph(wordIndex: number, starts: number[]): number {
  for (const start of starts) {
    if (start > wordIndex) return start;
  }
  return wordIndex;
}

/**
 * Pure transport for the strip.
 * Word steps pause so a line can be cued. Title steps keep rolling.
 * Pressing play at the end starts again from the first word or title.
 */
export function reducePlayback(
  state: PlaybackState,
  action: PlaybackAction,
  ctx: PlaybackContext,
): PlaybackState {
  const lastWord = Math.max(0, ctx.wordCount - 1);
  const lastTitle = Math.max(0, ctx.titleCount - 1);
  const clampWord = (index: number) => ctx.wordCount === 0 ? 0 : Math.min(lastWord, Math.max(0, index));
  const clampTitle = (index: number) => ctx.titleCount === 0 ? 0 : Math.min(lastTitle, Math.max(0, index));

  const clamped: PlaybackState = {
    ...state,
    wordIndex: clampWord(state.wordIndex),
    titleIndex: clampTitle(state.titleIndex),
  };

  const startPlaying = (): PlaybackState => {
    if (ctx.mode === 'titles') {
      if (ctx.titleCount === 0) return { ...clamped, playing: false };
      if (clamped.titleIndex >= lastTitle) return { ...clamped, playing: true, titleIndex: 0 };
      return { ...clamped, playing: true };
    }
    if (ctx.wordCount === 0) return { ...clamped, playing: false };
    if (clamped.wordIndex >= lastWord) return { ...clamped, playing: true, wordIndex: 0 };
    return { ...clamped, playing: true };
  };

  switch (action) {
    case 'clamp':
      return clamped;
    case 'pause':
      return { ...clamped, playing: false };
    case 'play':
      return clamped.playing ? clamped : startPlaying();
    case 'toggle':
      return clamped.playing ? { ...clamped, playing: false } : startPlaying();
    case 'restart':
      return { ...clamped, wordIndex: 0, titleIndex: 0 };
    case 'prev-word':
      if (ctx.mode === 'titles') {
        return { ...clamped, playing: false, titleIndex: clampTitle(clamped.titleIndex - 1) };
      }
      return { ...clamped, playing: false, wordIndex: clampWord(clamped.wordIndex - 1) };
    case 'next-word':
      if (ctx.mode === 'titles') {
        return { ...clamped, playing: false, titleIndex: clampTitle(clamped.titleIndex + 1) };
      }
      return { ...clamped, playing: false, wordIndex: clampWord(clamped.wordIndex + 1) };
    case 'prev-title':
      if (ctx.mode === 'titles') {
        return { ...clamped, titleIndex: clampTitle(clamped.titleIndex - 1) };
      }
      return { ...clamped, wordIndex: previousParagraph(clamped.wordIndex, ctx.paragraphStarts) };
    case 'next-title':
      if (ctx.mode === 'titles') {
        return { ...clamped, titleIndex: clampTitle(clamped.titleIndex + 1) };
      }
      return { ...clamped, wordIndex: nextParagraph(clamped.wordIndex, ctx.paragraphStarts) };
    case 'tick': {
      if (!clamped.playing) return clamped;
      if (ctx.mode === 'titles') {
        if (ctx.titleCount === 0 || clamped.titleIndex >= lastTitle) {
          return { ...clamped, playing: false };
        }
        return { ...clamped, titleIndex: clamped.titleIndex + 1 };
      }
      if (ctx.wordCount === 0 || clamped.wordIndex >= lastWord) {
        return { ...clamped, playing: false };
      }
      return { ...clamped, wordIndex: clamped.wordIndex + 1 };
    }
  }
}

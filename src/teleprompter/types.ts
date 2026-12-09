export type PrompterMode = 'rsvp' | 'scroll' | 'titles';

export interface TeleprompterSettings {
  script: string;
  mode: PrompterMode;
  wpm: number;
  fontSize: number;
  /** Background darkness of the strip. 0 is fully clear. */
  opacity: number;
  /** Strip width in logical points. */
  width: number;
  /** Points added below the notch or menu bar. Negative tucks the strip upward. */
  offsetTop: number;
  mirror: boolean;
  excludeFromCapture: boolean;
  /** 'builtin', 'primary', or a display id from the shell. */
  displayId: string;
  stripVisible: boolean;
  wordIndex: number;
  titleIndex: number;
}

export interface DisplayMetrics {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  scaleFactor: number;
  menuBarHeight: number;
  safeTop: number;
  hasNotch: boolean;
  isBuiltin: boolean;
  isPrimary: boolean;
}

export interface StripFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PlaybackState {
  playing: boolean;
  wordIndex: number;
  titleIndex: number;
}

export type PlaybackAction =
  | 'toggle'
  | 'play'
  | 'pause'
  | 'restart'
  | 'prev-word'
  | 'next-word'
  | 'prev-title'
  | 'next-title'
  | 'tick'
  | 'clamp';

export const DEFAULT_SETTINGS: TeleprompterSettings = {
  script: '',
  mode: 'rsvp',
  wpm: 150,
  fontSize: 36,
  opacity: 0.82,
  width: 680,
  offsetTop: 4,
  mirror: false,
  excludeFromCapture: true,
  displayId: 'builtin',
  stripVisible: false,
  wordIndex: 0,
  titleIndex: 0,
};

export interface ShortcutHint {
  keys: string;
  combo: string;
  action: string;
  id: string;
}

/** Control+Option, so the shortcuts stay out of the way of recording apps. */
export const SHORTCUTS: ShortcutHint[] = [
  { keys: 'Ctrl+Opt+Space', combo: 'ctrl+alt+space', action: 'Play / Pause', id: 'toggle' },
  { keys: 'Ctrl+Opt+R', combo: 'ctrl+alt+r', action: 'Restart', id: 'restart' },
  { keys: 'Ctrl+Opt+Left', combo: 'ctrl+alt+arrowleft', action: 'Previous word', id: 'prev-word' },
  { keys: 'Ctrl+Opt+Right', combo: 'ctrl+alt+arrowright', action: 'Next word', id: 'next-word' },
  { keys: 'Ctrl+Opt+Up', combo: 'ctrl+alt+arrowup', action: 'Previous title', id: 'prev-title' },
  { keys: 'Ctrl+Opt+Down', combo: 'ctrl+alt+arrowdown', action: 'Next title', id: 'next-title' },
  { keys: 'Ctrl+Opt+T', combo: 'ctrl+alt+t', action: 'Show / hide strip', id: 'toggle-strip' },
  { keys: 'Ctrl+Opt+M', combo: 'ctrl+alt+m', action: 'Mirror on / off', id: 'toggle-mirror' },
  { keys: 'Ctrl+Opt+,', combo: 'ctrl+alt+comma', action: 'Open controls', id: 'show-controls' },
];

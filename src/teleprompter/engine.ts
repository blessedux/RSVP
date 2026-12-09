import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getTokenDuration } from '../reader/clock';
import { tokenize } from '../reader/tokenize';
import { dispatchAction, inTauri, loadSettings, previewSettings, publish, saveProgress, saveSettings, subscribe } from './bridge';
import { playbackContext, reducePlayback } from './playback';
import { parseTitles } from './text';
import { PlaybackAction, PlaybackState, TeleprompterSettings } from './types';
import { applyPrompterWindow } from './window';

const ACTIONS = new Set<PlaybackAction>([
  'toggle', 'play', 'pause', 'restart', 'prev-word', 'next-word', 'prev-title', 'next-title', 'tick', 'clamp',
]);

function isAction(value: unknown): value is PlaybackAction {
  return typeof value === 'string' && ACTIONS.has(value as PlaybackAction);
}

export function usePrompterEngine(role: 'overlay' | 'panel') {
  const runsClock = role === 'overlay' || (role === 'panel' && !inTauri());
  const [settings, setSettings] = useState<TeleprompterSettings | null>(() => previewSettings());
  const [playback, setPlayback] = useState<PlaybackState>(() => {
    const preview = previewSettings();
    return {
      playing: false,
      wordIndex: preview?.wordIndex ?? 0,
      titleIndex: preview?.titleIndex ?? 0,
    };
  });
  const [anchorAt, setAnchorAt] = useState(() => performance.now());
  const [error, setError] = useState<string | null>(null);
  const settingsRef = useRef<TeleprompterSettings | null>(null);
  const playbackRef = useRef(playback);
  const settingsSaveTimer = useRef<number | null>(null);
  const progressSaveTimer = useRef<number | null>(null);
  settingsRef.current = settings;
  playbackRef.current = playback;

  const script = settings?.script ?? '';
  const mode = settings?.mode ?? 'rsvp';
  const tokens = useMemo(() => tokenize(script), [script]);
  const titles = useMemo(() => parseTitles(script), [script]);
  const context = useMemo(() => playbackContext(script, mode), [script, mode]);

  useEffect(() => {
    let cancelled = false;
    void loadSettings().then(loaded => {
      if (cancelled) return;
      settingsRef.current = loaded;
      setSettings(loaded);
      setPlayback({
        playing: false,
        wordIndex: loaded.wordIndex,
        titleIndex: loaded.titleIndex,
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return subscribe('teleprompter://settings', payload => {
      const next = payload as TeleprompterSettings;
      if (!next || typeof next !== 'object') return;
      const current = settingsRef.current;
      if (current && JSON.stringify(current) === JSON.stringify(next)) return;
      settingsRef.current = next;
      setSettings(next);
    });
  }, []);

  useEffect(() => {
    if (!settings) return;
    setPlayback(prev => {
      const next = reducePlayback(prev, 'clamp', context);
      if (next.playing === prev.playing && next.wordIndex === prev.wordIndex && next.titleIndex === prev.titleIndex) {
        return prev;
      }
      return next;
    });
  }, [context, settings]);

  useEffect(() => {
    if (!runsClock) {
      return subscribe('teleprompter://playback', payload => {
        const next = payload as PlaybackState;
        if (!next || typeof next.wordIndex !== 'number') return;
        setPlayback({
          playing: Boolean(next.playing),
          wordIndex: next.wordIndex,
          titleIndex: next.titleIndex,
        });
      });
    }

    return subscribe('teleprompter://action', payload => {
      if (!isAction(payload) || !settingsRef.current) return;
      setPlayback(prev => reducePlayback(prev, payload, playbackContext(settingsRef.current!.script, settingsRef.current!.mode)));
      setAnchorAt(performance.now());
    });
  }, [runsClock]);

  useEffect(() => {
    if (!runsClock || !settings) return;
    publish('teleprompter://playback', playback);
    if (progressSaveTimer.current) window.clearTimeout(progressSaveTimer.current);
    progressSaveTimer.current = window.setTimeout(() => {
      void saveProgress(playback.wordIndex, playback.titleIndex);
    }, 400);
    return () => {
      if (progressSaveTimer.current) window.clearTimeout(progressSaveTimer.current);
    };
  }, [runsClock, settings, playback]);

  useEffect(() => {
    if (!runsClock || !playback.playing || !settings) return;
    let delay = 400;
    if (settings.mode === 'titles') {
      const title = titles[playback.titleIndex] ?? '';
      const parts = tokenize(title);
      const total = parts.reduce((sum, token) => sum + getTokenDuration(token, settings.wpm), 0);
      delay = Math.max(900, total);
    } else {
      const token = tokens[playback.wordIndex];
      if (!token) return;
      delay = getTokenDuration(token, settings.wpm);
    }
    const timer = window.setTimeout(() => {
      setPlayback(prev => reducePlayback(prev, 'tick', playbackContext(settings.script, settings.mode)));
      setAnchorAt(performance.now());
    }, delay);
    return () => window.clearTimeout(timer);
  }, [runsClock, playback, settings, titles, tokens]);

  useEffect(() => {
    if (role !== 'overlay' || !settings) return;
    void applyPrompterWindow(settings).then(message => {
      if (message) setError(message);
    });
  }, [
    role,
    settings?.width,
    settings?.offsetTop,
    settings?.fontSize,
    settings?.displayId,
    settings?.stripVisible,
    settings?.excludeFromCapture,
  ]);

  const updateSettings = (patch: Partial<TeleprompterSettings>) => {
    const current = settingsRef.current;
    if (!current) return;
    const next = { ...current, ...patch };
    settingsRef.current = next;
    setSettings(next);
    if (settingsSaveTimer.current) window.clearTimeout(settingsSaveTimer.current);
    settingsSaveTimer.current = window.setTimeout(() => {
      const latest = settingsRef.current;
      if (latest) {
        void saveSettings(latest).catch(err => {
          setError(err instanceof Error ? err.message : 'Could not save settings');
        });
      }
    }, 80);
  };

  const send = useCallback((action: PlaybackAction | 'show-controls') => {
    void dispatchAction(action);
  }, []);

  return {
    ready: settings !== null,
    settings,
    playback,
    anchorAt,
    tokens,
    titles,
    error,
    setError,
    updateSettings,
    send,
    runsClock,
  };
}

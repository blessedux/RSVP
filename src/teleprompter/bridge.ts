import { normalizeSettings } from './text';
import { TeleprompterSettings } from './types';

const STORAGE_KEY = 'rsvp.teleprompter.settings';

export function inTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

type Handler = (payload: unknown) => void;

export function publish(topic: string, payload: unknown): void {
  if (inTauri()) {
    void import('@tauri-apps/api/event').then(({ emit }) => emit(topic, payload));
    return;
  }
  window.dispatchEvent(new CustomEvent(topic, { detail: payload }));
  channel()?.postMessage({ topic, payload });
}

export function subscribe(topic: string, handler: Handler): () => void {
  if (inTauri()) {
    let stop: (() => void) | undefined;
    let cancelled = false;
    void import('@tauri-apps/api/event').then(async ({ listen }) => {
      const unlisten = await listen(topic, event => handler(event.payload));
      if (cancelled) unlisten();
      else stop = unlisten;
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }

  const onLocal = (event: Event) => handler((event as CustomEvent).detail);
  const onMessage = (event: MessageEvent) => {
    if (event.data?.topic === topic) handler(event.data.payload);
  };
  window.addEventListener(topic, onLocal);
  channel()?.addEventListener('message', onMessage);
  return () => {
    window.removeEventListener(topic, onLocal);
    channel()?.removeEventListener('message', onMessage);
  };
}

function channel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  const existing = (channel as { current?: BroadcastChannel }).current;
  if (existing) return existing;
  const created = new BroadcastChannel('rsvp-teleprompter');
  (channel as { current?: BroadcastChannel }).current = created;
  return created;
}

export async function loadSettings(): Promise<TeleprompterSettings> {
  const preview = previewSettings();
  if (preview) return preview;
  try {
    if (inTauri()) {
      const { invoke } = await import('@tauri-apps/api/core');
      const value = await invoke('teleprompter_get_settings');
      return normalizeSettings(value);
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    return normalizeSettings(raw ? JSON.parse(raw) : {});
  } catch (error) {
    console.error('Failed to load teleprompter settings', error);
    return normalizeSettings({});
  }
}

export async function saveSettings(settings: TeleprompterSettings): Promise<void> {
  const normalized = normalizeSettings(settings);
  if (inTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('teleprompter_save_settings', { settings: normalized });
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  publish('teleprompter://settings', normalized);
}

export async function saveProgress(wordIndex: number, titleIndex: number): Promise<void> {
  if (!inTauri()) return;
  const { invoke } = await import('@tauri-apps/api/core');
  await invoke('teleprompter_save_progress', { wordIndex, titleIndex });
}

export async function dispatchAction(action: string): Promise<void> {
  if (inTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('teleprompter_action', { action });
    return;
  }
  publish('teleprompter://action', action);
}

/** Browser-only stills for screenshots. The desktop app never takes this path. */
export function previewSettings(): TeleprompterSettings | null {
  if (typeof window === 'undefined' || inTauri()) return null;
  const preview = new URLSearchParams(window.location.search).get('preview');
  if (!preview) return null;
  const base = {
    stripVisible: true,
    opacity: 0.88,
    fontSize: 36,
    width: 680,
    offsetTop: 4,
    mirror: false,
  };
  if (preview === 'scroll') {
    return normalizeSettings({
      ...base,
      mode: 'scroll',
      script: 'Hold your eyes on the camera and read the line without looking down.',
      wordIndex: 5,
    });
  }
  if (preview === 'titles') {
    return normalizeSettings({
      ...base,
      mode: 'titles',
      script: 'The Quiet Hour\nNorth Light, 6am\nCut to the smile\nOne more, then we are done',
      titleIndex: 1,
    });
  }
  if (preview === 'rsvp' || preview === 'panel') {
    return normalizeSettings({
      ...base,
      mode: 'rsvp',
      script: 'Hold your eyes on the camera. This line is for the lens.',
      wordIndex: 5,
    });
  }
  return null;
}

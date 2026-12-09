import { chooseDisplay, placeStrip } from './geometry';
import { inTauri } from './bridge';
import { DisplayMetrics, TeleprompterSettings } from './types';

export async function loadDisplays(): Promise<DisplayMetrics[]> {
  if (!inTauri()) return [];
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<DisplayMetrics[]>('teleprompter_displays');
}

/** Move, size, and show the overlay from the measured display geometry. */
export async function applyPrompterWindow(settings: TeleprompterSettings): Promise<string | null> {
  if (!inTauri()) return null;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    const displays = await invoke<DisplayMetrics[]>('teleprompter_displays');
    const display = chooseDisplay(displays, settings.displayId);
    if (display) {
      const frame = placeStrip(display, settings.width, settings.offsetTop, settings.fontSize);
      await invoke('teleprompter_place', { frame });
    }
    await invoke('teleprompter_capture_excluded', { excluded: settings.excludeFromCapture });
    await invoke('teleprompter_visible', { visible: settings.stripVisible });
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : 'Could not place the teleprompter';
  }
}

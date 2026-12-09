import { useEffect, useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { invoke } from '@tauri-apps/api/core';
import { inTauri } from './bridge';
import { usePrompterEngine } from './engine';
import { stripHeight } from './geometry';
import { StripView } from './Strip';
import { DisplayMetrics, SHORTCUTS } from './types';
import { loadDisplays } from './window';
import './Panel.css';

interface PanelProps {
  onBack: () => void;
}

export function TeleprompterPanel({ onBack }: PanelProps) {
  const engine = usePrompterEngine('panel');
  const [displays, setDisplays] = useState<DisplayMetrics[]>([]);
  const { settings, playback, tokens, titles, updateSettings, send } = engine;

  useEffect(() => {
    let cancelled = false;
    void loadDisplays().then(found => {
      if (!cancelled) setDisplays(found);
    });
    return () => {
      cancelled = true;
    };
  }, [settings?.displayId, settings?.stripVisible]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT' || tag === 'BUTTON') return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === ' ') {
        event.preventDefault();
        send('toggle');
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        send('prev-word');
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        send('next-word');
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        send('prev-title');
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        send('next-title');
      } else if (event.key === 'r' || event.key === 'R') {
        send('restart');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [send]);

  if (!settings) {
    return <div className="panel">Loading teleprompter…</div>;
  }

  const activeDisplay = displays.find(display => display.id === settings.displayId)
    ?? displays.find(display => settings.displayId === 'builtin' && display.isBuiltin)
    ?? displays.find(display => settings.displayId === 'primary' && display.isPrimary)
    ?? null;
  const currentWord = settings.mode === 'titles'
    ? (titles[playback.titleIndex] ?? '—')
    : (tokens[playback.wordIndex]?.word ?? '—');
  const position = settings.mode === 'titles'
    ? `Title ${titles.length === 0 ? 0 : playback.titleIndex + 1} of ${titles.length}`
    : `Word ${tokens.length === 0 ? 0 : playback.wordIndex + 1} of ${tokens.length}`;

  const loadScript = async () => {
    try {
      if (!inTauri()) {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.txt,.md,.text,.markdown';
        input.onchange = async () => {
          const file = input.files?.[0];
          if (!file) return;
          updateSettings({ script: (await file.text()).replace(/^\uFEFF/, '') });
          send('restart');
        };
        input.click();
        return;
      }
      const selected = await open({
        multiple: false,
        filters: [{ name: 'Script', extensions: ['txt', 'md', 'text', 'markdown'] }],
      });
      if (typeof selected !== 'string') return;
      const text = await invoke<string>('teleprompter_read_file', { path: selected });
      updateSettings({ script: text.replace(/^\uFEFF/, '') });
      send('restart');
    } catch (error) {
      engine.setError(error instanceof Error ? error.message : 'Could not load that file');
    }
  };

  const pasteScript = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        engine.setError('Clipboard is empty');
        return;
      }
      updateSettings({ script: text });
      send('restart');
      engine.setError(null);
    } catch {
      engine.setError('Clipboard is not available. Click the script and paste.');
    }
  };

  return (
    <div className="panel">
      <header className="panel-top">
        <div>
          <h1>Teleprompter</h1>
          <p>A strip under the camera. The red letter stays on the lens.</p>
        </div>
        <div className="panel-actions">
          <button type="button" onClick={onBack}>Library</button>
          <button
            type="button"
            className="primary"
            onClick={() => updateSettings({ stripVisible: !settings.stripVisible })}
          >
            {settings.stripVisible ? 'Hide strip' : 'Show strip'}
          </button>
        </div>
      </header>

      <div className="monitor-wrap">
        <div className="monitor-label">
          <span>{playback.playing ? 'Rolling' : 'Cued'} · {position}</span>
          <span>{currentWord}</span>
        </div>
        <div className="monitor" style={{ height: stripHeight(settings.fontSize) }}>
          <StripView
            settings={settings}
            playback={playback}
            anchorAt={engine.anchorAt}
            tokens={tokens}
          />
        </div>
      </div>

      <div className="panel-grid">
        <section className="script-box">
          <div className="script-actions">
            <button type="button" onClick={() => void pasteScript()}>Paste</button>
            <button type="button" onClick={() => void loadScript()}>Load file</button>
          </div>
          <textarea
            value={settings.script}
            spellCheck={false}
            placeholder={'Paste a script, or one title per line.\n\nBlank lines split a script into sections you can jump with the title keys.'}
            onChange={event => updateSettings({ script: event.target.value })}
          />
          <div className="script-meta">
            {tokens.length.toLocaleString()} {tokens.length === 1 ? 'word' : 'words'}
            {' · '}
            {titles.length.toLocaleString()} {titles.length === 1 ? 'title' : 'titles'}
          </div>
        </section>

        <section className="controls-box">
          <div className="mode-switch" role="tablist" aria-label="Reading mode">
            {([
              ['rsvp', 'RSVP'],
              ['scroll', 'Scroll'],
              ['titles', 'Titles'],
            ] as const).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                className={settings.mode === mode ? 'active' : ''}
                onClick={() => updateSettings({ mode })}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="transport">
            <button type="button" className="primary" onClick={() => send('toggle')}>
              {playback.playing ? 'Pause' : 'Play'}
            </button>
            <button type="button" onClick={() => send('restart')}>Restart</button>
            <button type="button" onClick={() => send('prev-title')}>Previous</button>
            <button type="button" onClick={() => send('next-title')}>Next</button>
          </div>

          <label className="field">
            <span>Words per minute</span>
            <span className="value">{settings.wpm}</span>
            <input
              type="range"
              min={100}
              max={1000}
              step={25}
              value={settings.wpm}
              onChange={event => updateSettings({ wpm: Number(event.target.value) })}
            />
          </label>
          <label className="field">
            <span>Font size</span>
            <span className="value">{settings.fontSize}</span>
            <input
              type="range"
              min={18}
              max={84}
              step={1}
              value={settings.fontSize}
              onChange={event => updateSettings({ fontSize: Number(event.target.value) })}
            />
          </label>
          <label className="field">
            <span>Strip width</span>
            <span className="value">{settings.width}</span>
            <input
              type="range"
              min={320}
              max={1400}
              step={10}
              value={settings.width}
              onChange={event => updateSettings({ width: Number(event.target.value) })}
            />
          </label>
          <label className="field">
            <span>Offset from the lens</span>
            <span className="value">{settings.offsetTop}</span>
            <input
              type="range"
              min={-80}
              max={240}
              step={1}
              value={settings.offsetTop}
              onChange={event => updateSettings({ offsetTop: Number(event.target.value) })}
            />
          </label>
          <label className="field">
            <span>Background opacity</span>
            <span className="value">{Math.round(settings.opacity * 100)}%</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={settings.opacity}
              onChange={event => updateSettings({ opacity: Number(event.target.value) })}
            />
          </label>

          <div className="section-label">Display</div>
          <select
            value={settings.displayId}
            onChange={event => updateSettings({ displayId: event.target.value })}
          >
            <option value="builtin">Built-in display (the camera)</option>
            <option value="primary">Primary display</option>
            {displays.map(display => (
              <option key={display.id} value={display.id}>
                {display.name}
                {display.hasNotch ? ' · notch' : ''}
                {display.isBuiltin ? ' · built-in' : ''}
              </option>
            ))}
          </select>
          <p className="display-note">
            {activeDisplay
              ? `${activeDisplay.name} · menu bar ${Math.round(activeDisplay.menuBarHeight)} pt${activeDisplay.hasNotch ? ' · notch detected, strip sits just under it' : ''}`
              : 'The strip centres on the built-in display when this Mac has one, otherwise the primary display. It clears the menu bar, then applies the offset.'}
          </p>

          <label className="check">
            <input
              type="checkbox"
              checked={settings.mirror}
              onChange={event => updateSettings({ mirror: event.target.checked })}
            />
            <span>Mirror. Leave off when you read the screen. Turn on only if a glass or beamsplitter flips the image.</span>
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={settings.excludeFromCapture}
              onChange={event => updateSettings({ excludeFromCapture: event.target.checked })}
            />
            <span>Hide the strip from screen capture and screen sharing. Your camera recording is unchanged.</span>
          </label>

          <div className="section-label">Shortcuts</div>
          <p className="hint">These work while another app is in front. macOS may ask the first time a global shortcut is registered.</p>
          <dl className="shortcuts">
            {SHORTCUTS.map(shortcut => (
              <span key={shortcut.id} style={{ display: 'contents' }}>
                <dt>{shortcut.keys}</dt>
                <dd>{shortcut.action}</dd>
              </span>
            ))}
          </dl>
          {engine.error && <p className="panel-error">{engine.error}</p>}
        </section>
      </div>
    </div>
  );
}

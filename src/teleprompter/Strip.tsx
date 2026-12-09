import { useEffect, useLayoutEffect, useRef } from 'react';
import { getTokenDuration } from '../reader/clock';
import { splitWord } from '../reader/orp';
import { Token } from '../reader/tokenize';
import { inTauri } from './bridge';
import { usePrompterEngine } from './engine';
import { stripHeight } from './geometry';
import { parseTitles } from './text';
import { PlaybackState, TeleprompterSettings } from './types';
import './Strip.css';

interface StripViewProps {
  settings: TeleprompterSettings;
  playback: PlaybackState;
  anchorAt: number;
  tokens: Token[];
}

export function StripView({ settings, playback, anchorAt, tokens }: StripViewProps) {
  const titles = parseTitles(settings.script);
  const word = tokens[playback.wordIndex]?.word ?? '';
  const title = titles[playback.titleIndex] ?? '';
  const empty = settings.mode === 'titles' ? titles.length === 0 : tokens.length === 0;

  return (
    <div className="strip-root">
      <div
        className="strip"
        style={{ background: `rgba(8, 8, 10, ${settings.opacity})` }}
      >
        <div className="lens-tick" />
        <div className={settings.mirror ? 'mirror-layer mirrored' : 'mirror-layer'}>
          {empty && <div className="empty-line" style={{ fontSize: Math.min(settings.fontSize, 28) }}>Paste a script</div>}
          {!empty && settings.mode === 'rsvp' && (
            <FocalWord word={word} fontSize={settings.fontSize} />
          )}
          {!empty && settings.mode === 'scroll' && (
            <ScrollLine
              tokens={tokens}
              index={playback.wordIndex}
              playing={playback.playing}
              anchorAt={anchorAt}
              wpm={settings.wpm}
              fontSize={settings.fontSize}
            />
          )}
          {!empty && settings.mode === 'titles' && (
            <TitleLine title={title} fontSize={settings.fontSize} />
          )}
        </div>
      </div>
    </div>
  );
}

function FocalWord({ word, fontSize }: { word: string; fontSize: number }) {
  const beforeRef = useRef<HTMLSpanElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const parts = splitWord(word || ' ');

  useLayoutEffect(() => {
    const before = beforeRef.current;
    const node = wordRef.current;
    if (!before || !node) return;
    const beforeWidth = before.getBoundingClientRect().width;
    const available = (node.parentElement?.parentElement?.clientWidth ?? node.parentElement?.clientWidth ?? 0) - 28;
    const needed = node.scrollWidth;
    const scale = needed > 0 && available > 0 && needed > available ? available / needed : 1;
    node.style.transform = `translate(${-beforeWidth * scale}px, -50%) scale(${scale})`;
  }, [word, fontSize, parts.before, parts.focal, parts.after]);

  return (
    <div className="pin">
      <div className="focal-word" ref={wordRef} style={{ fontSize }}>
        <span className="before" ref={beforeRef}>{parts.before}</span>
        <span className="focal">{parts.focal}</span>
        <span className="after">{parts.after}</span>
      </div>
    </div>
  );
}

function ScrollLine({
  tokens,
  index,
  playing,
  anchorAt,
  wpm,
  fontSize,
}: {
  tokens: Token[];
  index: number;
  playing: boolean;
  anchorAt: number;
  wpm: number;
  fontSize: number;
}) {
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const place = () => {
      const track = trackRef.current;
      if (!track) return;
      const words = track.querySelectorAll<HTMLElement>('[data-word]');
      const focalOf = (el: HTMLElement | undefined) => {
        if (!el) return 0;
        const before = el.querySelector('.before');
        const beforeWidth = before ? before.getBoundingClientRect().width : 0;
        return el.offsetLeft + beforeWidth;
      };
      const current = words[index];
      const upcoming = words[Math.min(tokens.length - 1, index + 1)];
      const start = focalOf(current);
      const end = focalOf(upcoming);
      const duration = tokens[index] ? getTokenDuration(tokens[index], wpm) : 1;
      const t = playing ? Math.min(1, Math.max(0, (performance.now() - anchorAt) / duration)) : 0;
      const shift = start + (end - start) * (index >= tokens.length - 1 ? 0 : t);
      track.style.transform = `translate(${-shift}px, -50%)`;
      frame = window.requestAnimationFrame(place);
    };
    frame = window.requestAnimationFrame(place);
    return () => window.cancelAnimationFrame(frame);
  }, [tokens, index, playing, anchorAt, wpm, fontSize]);

  return (
    <div className="pin">
      <div className="scroll-track" ref={trackRef} style={{ fontSize }}>
        {tokens.map((token, i) => {
          const parts = splitWord(token.word);
          const near = Math.abs(i - index) === 1;
          const current = i === index;
          const className = current ? 'scroll-word current' : near ? 'scroll-word near' : 'scroll-word';
          return (
            <span key={`${token.word}-${i}`} data-word className={className}>
              <span className="before">{parts.before}</span>
              <span className="focal">{parts.focal}</span>
              <span className="after">{parts.after}</span>
              {i < tokens.length - 1 ? '\u00A0' : ''}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function TitleLine({ title, fontSize }: { title: string; fontSize: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = 'translate(-50%, -50%)';
    const available = (el.parentElement?.clientWidth ?? 0) - 28;
    const needed = el.scrollWidth;
    const scale = needed > 0 && available > 0 && needed > available ? available / needed : 1;
    el.style.transform = `translate(-50%, -50%) scale(${scale})`;
  }, [title, fontSize]);

  return (
    <div className="title-line" ref={ref} style={{ fontSize }}>
      {title}
    </div>
  );
}

export function PrompterStrip() {
  const engine = usePrompterEngine('overlay');
  const preview = !inTauri() && new URLSearchParams(window.location.search).has('preview');

  useEffect(() => {
    document.documentElement.style.background = preview ? '' : 'transparent';
    document.body.style.background = preview ? '' : 'transparent';
  }, [preview]);

  if (!engine.settings) {
    return <div className="strip-root" />;
  }

  const view = (
    <StripView
      settings={engine.settings}
      playback={engine.playback}
      anchorAt={engine.anchorAt}
      tokens={engine.tokens}
    />
  );

  if (!preview) return view;

  return (
    <div className="preview-stage">
      <div className="preview-notch" />
      <div
        className="preview-frame"
        style={{ width: engine.settings.width, height: stripHeight(engine.settings.fontSize) }}
      >
        {view}
      </div>
    </div>
  );
}

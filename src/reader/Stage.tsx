import { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import { Token } from './tokenize';
import { splitWord } from './orp';
import { getTokenDuration, getMinutesRemaining, adjustWPM } from './clock';
import { Chapter } from '../library/types';
import './Stage.css';

interface StageProps {
  tokens: Token[];
  chapterTitle: string;
  chapters?: Chapter[];
  onExit: () => void;
  initialWordIndex?: number;
  initialWPM?: number;
}

export function Stage({ 
  tokens, 
  chapterTitle,
  chapters,
  onExit, 
  initialWordIndex = 0,
  initialWPM = 250 
}: StageProps) {
  const [wordIndex, setWordIndex] = useState(initialWordIndex);
  const [wpm, setWPM] = useState(initialWPM);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [showContext, setShowContext] = useState(false);
  const [showChapterList, setShowChapterList] = useState(false);
  const [fontSize, setFontSize] = useState(6); // rem units, default 6rem
  const timerRef = useRef<number | null>(null);
  const controlsTimeoutRef = useRef<number | null>(null);
  const beforeRef = useRef<HTMLSpanElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const scrollTimeoutRef = useRef<number | null>(null);
  const lastScrollTimeRef = useRef<number>(0);
  const lastClickTimeRef = useRef<number>(0);
  const audioContextRef = useRef<AudioContext | null>(null);
  const paperBufferRef = useRef<AudioBuffer | null>(null);
  const woodBlockBufferRef = useRef<AudioBuffer | null>(null);

  const currentToken = tokens[wordIndex] || { word: '', pauseMultiplier: 1 };
  const parts = splitWord(currentToken.word);

  // Preload audio files on mount
  useEffect(() => {
    const loadAudio = async () => {
      try {
        audioContextRef.current = new AudioContext();
        const ctx = audioContextRef.current;

        // Load paper sound
        const paperResponse = await fetch(new URL('../assets/paper.wav', import.meta.url).href);
        const paperArrayBuffer = await paperResponse.arrayBuffer();
        paperBufferRef.current = await ctx.decodeAudioData(paperArrayBuffer);

        // Load wood block sound
        const woodResponse = await fetch(new URL('../assets/click.wav', import.meta.url).href);
        const woodArrayBuffer = await woodResponse.arrayBuffer();
        woodBlockBufferRef.current = await ctx.decodeAudioData(woodArrayBuffer);

        console.log('🔊 Audio samples preloaded');
      } catch (error) {
        console.error('Failed to preload audio:', error);
      }
    };

    loadAudio();
  }, []);

  // Debug: Log chapters when component mounts
  useEffect(() => {
    if (chapters && chapters.length > 0) {
      console.log(`📚 Chapters loaded: ${chapters.length} chapters found`);
      console.log('Chapter titles:', chapters.map(c => c.title));
    } else {
      console.log('⚠️ No chapters available');
    }
  }, [chapters]);
  const minutesLeft = getMinutesRemaining(tokens.slice(wordIndex), wpm);
  
  // Context words (previous and next)
  const prevWord = wordIndex > 0 ? tokens[wordIndex - 1]?.word : '';
  const nextWord = wordIndex < tokens.length - 1 ? tokens[wordIndex + 1]?.word : '';

  // Position word BEFORE paint so it never appears in wrong position
  // useLayoutEffect runs synchronously after DOM mutations but before paint
  useLayoutEffect(() => {
    if (beforeRef.current && wordRef.current) {
      const beforeWidth = beforeRef.current.getBoundingClientRect().width;
      // Set transform immediately - this happens before the browser paints
      // In context mode, also apply translateY to center vertically
      const transform = showContext 
        ? `translate(-${beforeWidth}px, -50%)`
        : `translateX(-${beforeWidth}px)`;
      wordRef.current.style.transform = transform;
      // Fade in after positioning
      wordRef.current.style.opacity = '1';
    }
  }, [wordIndex, parts.before, parts.focal, parts.after, showContext]);

  // Auto-hide controls after 2 seconds of no movement
  const resetControlsTimer = useCallback(() => {
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    setShowControls(true);
    if (isPlaying) {
      controlsTimeoutRef.current = window.setTimeout(() => {
        setShowControls(false);
      }, 2000);
    }
  }, [isPlaying]);

  // Play paper sound for scroll feedback - macOS-style haptic ticking
  const playPaperSound = useCallback(() => {
    if (!audioContextRef.current || !paperBufferRef.current) return;
    
    try {
      const source = audioContextRef.current.createBufferSource();
      const gainNode = audioContextRef.current.createGain();
      
      source.buffer = paperBufferRef.current;
      source.connect(gainNode);
      gainNode.connect(audioContextRef.current.destination);
      
      // Allow overlapping for rapid fire ticking like macOS
      gainNode.gain.value = 0.2;
      source.playbackRate.value = 1.0; // Original pitch/speed
      
      source.start(0);
    } catch (error) {
      console.error('Paper sound error:', error);
    }
  }, []);

  // Play wood block sound for play/pause feedback
  const playWoodBlockSound = useCallback(() => {
    if (!audioContextRef.current || !woodBlockBufferRef.current) return;
    
    try {
      const source = audioContextRef.current.createBufferSource();
      const gainNode = audioContextRef.current.createGain();
      
      source.buffer = woodBlockBufferRef.current;
      source.connect(gainNode);
      gainNode.connect(audioContextRef.current.destination);
      
      gainNode.gain.value = 0.2;
      source.playbackRate.value = 1.0; // Original pitch/speed
      
      source.start(0);
    } catch (error) {
      console.error('Wood block sound error:', error);
    }
  }, []);

  // Play/pause
  const togglePlay = useCallback(() => {
    setIsPlaying(prev => !prev);
    setShowControls(true);
    playWoodBlockSound();
  }, [playWoodBlockSound]);

  // Navigate by word
  const goToWord = useCallback((index: number) => {
    const newIndex = Math.max(0, Math.min(tokens.length - 1, index));
    setWordIndex(newIndex);
    setIsPlaying(false);
    setShowControls(true);
  }, [tokens.length]);

  // Navigate by sentence
  const goToSentence = useCallback((direction: -1 | 1) => {
    // Find current sentence
    let sentenceStart = wordIndex;
    let sentenceEnd = wordIndex;

    // Find sentence boundaries
    if (direction === -1) {
      // Go to previous sentence
      // First, go back to start of current sentence
      while (sentenceStart > 0) {
        const prevWord = tokens[sentenceStart - 1].word;
        const lastChar = prevWord[prevWord.length - 1];
        if (lastChar === '.' || lastChar === '?' || lastChar === '!') {
          break;
        }
        sentenceStart--;
      }
      
      // If we're not at the start of current sentence, go there
      if (sentenceStart < wordIndex) {
        goToWord(sentenceStart);
        return;
      }
      
      // Otherwise, go to previous sentence
      if (sentenceStart > 0) {
        let prevSentenceEnd = sentenceStart - 1;
        let prevSentenceStart = prevSentenceEnd;
        while (prevSentenceStart > 0) {
          const prevWord = tokens[prevSentenceStart - 1].word;
          const lastChar = prevWord[prevWord.length - 1];
          if (lastChar === '.' || lastChar === '?' || lastChar === '!') {
            break;
          }
          prevSentenceStart--;
        }
        goToWord(prevSentenceStart);
      }
    } else {
      // Go to next sentence
      while (sentenceEnd < tokens.length) {
        const word = tokens[sentenceEnd].word;
        const lastChar = word[word.length - 1];
        sentenceEnd++;
        if (lastChar === '.' || lastChar === '?' || lastChar === '!') {
          break;
        }
      }
      goToWord(Math.min(sentenceEnd, tokens.length - 1));
    }
  }, [wordIndex, tokens, goToWord]);

  // Adjust speed
  const changeSpeed = useCallback((delta: number) => {
    setWPM(prev => adjustWPM(prev, delta));
    setShowControls(true);
  }, []);

  // Change font size (zoom)
  const changeFontSize = useCallback((delta: number) => {
    setFontSize(prev => {
      const newSize = prev + delta;
      // Clamp between 3rem and 12rem
      return Math.max(3, Math.min(12, newSize));
    });
    setShowControls(true);
  }, []);

  // Toggle context window
  const toggleContext = useCallback(() => {
    setShowContext(prev => !prev);
    setShowControls(true);
  }, []);

  // Toggle chapter list
  const toggleChapterList = useCallback(() => {
    setShowChapterList(prev => !prev);
    setShowControls(true);
    if (!showChapterList) {
      setIsPlaying(false); // Pause when opening chapter list
    }
  }, [showChapterList]);

  // Jump to chapter
  const goToChapter = useCallback((chapterIndex: number) => {
    if (chapters && chapters[chapterIndex]) {
      const chapter = chapters[chapterIndex];
      goToWord(chapter.index);
      setShowChapterList(false);
    }
  }, [chapters, goToWord]);

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case ' ':
          e.preventDefault();
          togglePlay();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          goToSentence(-1);
          break;
        case 'ArrowRight':
          e.preventDefault();
          goToSentence(1);
          break;
        case 'ArrowUp':
          e.preventDefault();
          changeSpeed(25);
          break;
        case 'ArrowDown':
          e.preventDefault();
          changeSpeed(-25);
          break;
        case 'c':
        case 'C':
          e.preventDefault();
          toggleContext();
          break;
        case 'i':
        case 'I':
          e.preventDefault();
          toggleChapterList();
          break;
        case '=':
        case '+':
          e.preventDefault();
          changeFontSize(0.5);
          break;
        case '-':
        case '_':
          e.preventDefault();
          changeFontSize(-0.5);
          break;
        case 'Escape':
          e.preventDefault();
          if (showChapterList) {
            setShowChapterList(false);
          } else {
            onExit();
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, goToSentence, changeSpeed, changeFontSize, toggleContext, toggleChapterList, showChapterList, onExit]);

  // Mouse movement shows controls
  useEffect(() => {
    const handleMouseMove = () => {
      resetControlsTimer();
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [resetControlsTimer]);

  // Scroll wheel navigation with speed-based feedback
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      
      const now = Date.now();
      lastScrollTimeRef.current = now;
      
      // Calculate scroll velocity (faster scroll = more words skipped)
      // deltaY is typically 100 for one "notch" of scroll
      // Very high threshold for precise one-word scrolling
      const scrollSpeed = Math.abs(e.deltaY);
      const wordsToSkip = Math.max(1, Math.floor(scrollSpeed / 400));
      
      // Direction: negative deltaY = scroll up = go back
      const direction = e.deltaY < 0 ? -1 : 1;
      const newIndex = Math.max(0, Math.min(tokens.length - 1, wordIndex + (direction * wordsToSkip)));
      
      if (newIndex !== wordIndex) {
        setWordIndex(newIndex);
        
        // Dynamic throttle based on scroll speed for crescendo effect
        // Slow scroll = 300ms delay (smooth, gentle)
        // Fast scroll = 30ms delay (rapid, responsive)
        const minDelay = 30;   // Fastest (30ms = ~33 clicks/sec)
        const maxDelay = 300;  // Slowest (300ms = ~3.3 clicks/sec)
        
        // Map scroll speed to delay (inverse relationship)
        // More sensitive transition - reaches max speed at 250 instead of 500
        const normalizedSpeed = Math.min(scrollSpeed / 250, 1); // Cap at 250 for sensitivity
        const clickDelay = maxDelay - (normalizedSpeed * (maxDelay - minDelay));
        
        const timeSinceLastClick = now - lastClickTimeRef.current;
        if (timeSinceLastClick >= clickDelay) {
          playPaperSound();
          lastClickTimeRef.current = now;
        }
        
        setShowControls(true);
        
        // Pause playback when scrolling
        if (isPlaying) {
          setIsPlaying(false);
        }
      }
      
      // Clear any existing scroll timeout
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
      
      // Auto-resume after 1 second of no scrolling (optional)
      scrollTimeoutRef.current = window.setTimeout(() => {
        // Could auto-resume here if desired
      }, 1000);
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      window.removeEventListener('wheel', handleWheel);
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, [wordIndex, tokens.length, isPlaying, playPaperSound]);

  // Playback timer
  useEffect(() => {
    if (isPlaying && wordIndex < tokens.length - 1) {
      const duration = getTokenDuration(currentToken, wpm);
      timerRef.current = window.setTimeout(() => {
        setWordIndex(prev => prev + 1);
      }, duration);

      return () => {
        if (timerRef.current) {
          clearTimeout(timerRef.current);
        }
      };
    } else if (wordIndex >= tokens.length - 1) {
      setIsPlaying(false);
      setShowControls(true);
    }
  }, [isPlaying, wordIndex, tokens.length, currentToken, wpm]);

  // Get current sentence for display when paused
  const getCurrentSentence = () => {
    let start = wordIndex;
    let end = wordIndex;

    // Find sentence start
    while (start > 0) {
      const prevWord = tokens[start - 1].word;
      const lastChar = prevWord[prevWord.length - 1];
      if (lastChar === '.' || lastChar === '?' || lastChar === '!') {
        break;
      }
      start--;
    }

    // Find sentence end
    while (end < tokens.length) {
      const word = tokens[end].word;
      const lastChar = word[word.length - 1];
      end++;
      if (lastChar === '.' || lastChar === '?' || lastChar === '!') {
        break;
      }
    }

    return tokens.slice(start, end).map(t => t.word).join(' ');
  };

  return (
    <div className="stage" onClick={togglePlay}>
      <div className="word-container">
        {showContext && (
          <div className="context-container">
            <div className="context-column left-column">
              <span className="context-word prev-word" style={{ fontSize: `${fontSize}rem` }}>{prevWord}</span>
            </div>
            <div className="context-column center-column">
              <div className="word" ref={wordRef} style={{ fontSize: `${fontSize}rem` }}>
                <span className="before" ref={beforeRef}>{parts.before}</span>
                <span className="focal">{parts.focal}</span>
                <span className="after">{parts.after}</span>
              </div>
            </div>
            <div className="context-column right-column">
              <span className="context-word next-word" style={{ fontSize: `${fontSize}rem` }}>{nextWord}</span>
            </div>
          </div>
        )}
        
        {!showContext && (
          <div className="word" ref={wordRef} style={{ fontSize: `${fontSize}rem` }}>
            <span className="before" ref={beforeRef}>{parts.before}</span>
            <span className="focal">{parts.focal}</span>
            <span className="after">{parts.after}</span>
          </div>
        )}
        
        {!isPlaying && (
          <div className="sentence-preview">
            {getCurrentSentence()}
          </div>
        )}
      </div>

      {/* Index Button - Shows when chapters available and menu closed */}
      {!showChapterList && chapters && chapters.length > 0 && (
        <button 
          className="index-toggle-btn"
          onClick={() => setShowChapterList(true)}
          title="Press I to open index"
        >
          INDEX ({chapters.length})
        </button>
      )}

      {/* Chapter Navigation - Top Left Menu */}
      {showChapterList && chapters && chapters.length > 0 && (
        <div className="chapter-list">
          <div className="chapter-list-header">
            <h2>Index</h2>
            <button onClick={() => setShowChapterList(false)} className="close-btn">✕</button>
          </div>
          <div className="chapter-list-content">
            {chapters.map((chapter, idx) => {
              const isCurrentChapter = wordIndex >= chapter.index && 
                (idx === chapters.length - 1 || wordIndex < chapters[idx + 1].index);
              return (
                <button
                  key={idx}
                  className={`chapter-item ${isCurrentChapter ? 'current' : ''}`}
                  onClick={() => goToChapter(idx)}
                >
                  <span className="chapter-title">{chapter.title}</span>
                  {chapter.wordCount && (
                    <span className="chapter-words">{chapter.wordCount.toLocaleString()} words</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className={`controls ${showControls ? 'visible' : 'hidden'}`}>
        <div className="meta">
          <span className="chapter">{chapterTitle}</span>
          <span className="wpm">{wpm} WPM</span>
          <span className="time-left">{minutesLeft} MIN LEFT</span>
        </div>
        
        <div className="progress">
          <input
            type="range"
            min="0"
            max={tokens.length - 1}
            value={wordIndex}
            onChange={(e) => goToWord(parseInt(e.target.value))}
            className="scrubber"
          />
        </div>

        <div className="help">
          SPACE: play/pause · ← →: prev/next sentence · ↑ ↓: speed · +/−: zoom · C: context {showContext ? 'on' : 'off'} · I: index · ESC: exit
        </div>
      </div>
    </div>
  );
}

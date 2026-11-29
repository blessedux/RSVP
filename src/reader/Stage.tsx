import { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import { Token } from './tokenize';
import { splitWord } from './orp';
import { getTokenDuration, getMinutesRemaining, adjustWPM } from './clock';
import './Stage.css';

interface StageProps {
  tokens: Token[];
  chapterTitle: string;
  onExit: () => void;
  initialWordIndex?: number;
  initialWPM?: number;
}

export function Stage({ 
  tokens, 
  chapterTitle, 
  onExit, 
  initialWordIndex = 0,
  initialWPM = 250 
}: StageProps) {
  const [wordIndex, setWordIndex] = useState(initialWordIndex);
  const [wpm, setWPM] = useState(initialWPM);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [showContext, setShowContext] = useState(false);
  const timerRef = useRef<number | null>(null);
  const controlsTimeoutRef = useRef<number | null>(null);
  const beforeRef = useRef<HTMLSpanElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);

  const currentToken = tokens[wordIndex] || { word: '', pauseMultiplier: 1 };
  const parts = splitWord(currentToken.word);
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
      wordRef.current.style.transform = `translateX(-${beforeWidth}px)`;
      // Fade in after positioning
      wordRef.current.style.opacity = '1';
    }
  }, [wordIndex, parts.before, parts.focal, parts.after]);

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

  // Play/pause
  const togglePlay = useCallback(() => {
    setIsPlaying(prev => !prev);
    setShowControls(true);
  }, []);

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

  // Toggle context window
  const toggleContext = useCallback(() => {
    setShowContext(prev => !prev);
    setShowControls(true);
  }, []);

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
        case 'Escape':
          e.preventDefault();
          onExit();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, goToSentence, changeSpeed, toggleContext, onExit]);

  // Mouse movement shows controls
  useEffect(() => {
    const handleMouseMove = () => {
      resetControlsTimer();
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [resetControlsTimer]);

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
            {prevWord && (
              <div className="context-word prev-word">
                {prevWord}
              </div>
            )}
            <div className="word" ref={wordRef}>
              <span className="before" ref={beforeRef}>{parts.before}</span>
              <span className="focal">{parts.focal}</span>
              <span className="after">{parts.after}</span>
            </div>
            {nextWord && (
              <div className="context-word next-word">
                {nextWord}
              </div>
            )}
          </div>
        )}
        
        {!showContext && (
          <div className="word" ref={wordRef}>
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
          SPACE: play/pause · ← →: prev/next sentence · ↑ ↓: speed · C: context {showContext ? 'on' : 'off'} · ESC: exit
        </div>
      </div>
    </div>
  );
}

/**
 * Tokenize text into words with pause markers
 */

export interface Token {
  word: string;
  pauseMultiplier: number; // 1.0 for normal word, 1.8 for comma, 2.6 for period/paragraph
}

/**
 * Split text into tokens, preserving punctuation on words
 * and adding pause multipliers based on punctuation
 */
export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  
  // Split on whitespace while preserving the words
  const words = text.split(/\s+/).filter(word => word.length > 0);
  
  for (const word of words) {
    const pauseMultiplier = getPauseMultiplier(word);
    tokens.push({ word, pauseMultiplier });
  }
  
  return tokens;
}

/**
 * Get pause multiplier based on punctuation at end of word
 */
function getPauseMultiplier(word: string): number {
  // Check last character
  const lastChar = word[word.length - 1];
  
  // Period, question mark, exclamation point: long pause
  if (lastChar === '.' || lastChar === '?' || lastChar === '!') {
    return 2.6;
  }
  
  // Comma, semicolon, colon: medium pause
  if (lastChar === ',' || lastChar === ';' || lastChar === ':') {
    return 1.8;
  }
  
  // Long word (>8 letters): slightly longer pause
  // Strip punctuation for counting
  const letterCount = word.replace(/[^a-zA-Z0-9]/g, '').length;
  if (letterCount > 8) {
    return 1.15;
  }
  
  // Normal word
  return 1.0;
}

/**
 * Tokenize chapters into tokens, adding paragraph break multipliers
 */
export function tokenizeChapters(chapters: string[]): Token[][] {
  return chapters.map(chapter => {
    // Split by double newline to detect paragraph breaks
    const paragraphs = chapter.split(/\n\n+/);
    const tokens: Token[] = [];
    
    for (let i = 0; i < paragraphs.length; i++) {
      const paragraphTokens = tokenize(paragraphs[i]);
      
      // Add paragraph break pause to last token
      if (paragraphTokens.length > 0 && i < paragraphs.length - 1) {
        const lastToken = paragraphTokens[paragraphTokens.length - 1];
        // If already has punctuation pause, keep the max
        lastToken.pauseMultiplier = Math.max(lastToken.pauseMultiplier, 2.6);
      }
      
      tokens.push(...paragraphTokens);
    }
    
    return tokens;
  });
}

/**
 * Find sentence boundaries in a token array
 * Returns array of [start, end) indices for each sentence
 */
export function findSentences(tokens: Token[]): [number, number][] {
  const sentences: [number, number][] = [];
  let start = 0;
  
  for (let i = 0; i < tokens.length; i++) {
    const word = tokens[i].word;
    const lastChar = word[word.length - 1];
    
    // Sentence ends on period, question mark, exclamation point
    if (lastChar === '.' || lastChar === '?' || lastChar === '!') {
      sentences.push([start, i + 1]);
      start = i + 1;
    }
  }
  
  // Last sentence if it doesn't end with punctuation
  if (start < tokens.length) {
    sentences.push([start, tokens.length]);
  }
  
  return sentences;
}

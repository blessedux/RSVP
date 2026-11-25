/**
 * Calculate the Optimal Recognition Point (ORP) for a word
 * The ORP is the focal letter that should be highlighted in red
 */

/**
 * Find the index of the focal letter in a word
 * Uses standard RSVP offsets based on word length
 * Returns index of the letter/digit to highlight
 */
export function getORP(word: string): number {
  // Extract only letters and digits for ORP calculation
  const chars = word.split('');
  const letterIndices: number[] = [];
  
  for (let i = 0; i < chars.length; i++) {
    if (/[a-zA-Z0-9]/.test(chars[i])) {
      letterIndices.push(i);
    }
  }
  
  // If no letters/digits, return first character
  if (letterIndices.length === 0) {
    return 0;
  }
  
  // ORP offset rules (1-indexed in the letter sequence)
  // 1 letter: 1st
  // 2-5 letters: 2nd
  // 6-9 letters: 3rd
  // 10-13 letters: 4th
  // 14+ letters: 5th
  
  const letterCount = letterIndices.length;
  let orpLetterIndex: number;
  
  if (letterCount === 1) {
    orpLetterIndex = 0;
  } else if (letterCount <= 5) {
    orpLetterIndex = 1;
  } else if (letterCount <= 9) {
    orpLetterIndex = 2;
  } else if (letterCount <= 13) {
    orpLetterIndex = 3;
  } else {
    orpLetterIndex = 4;
  }
  
  // Map back to actual character index
  return letterIndices[orpLetterIndex];
}

/**
 * Split a word into before, focal, and after parts
 */
export interface WordParts {
  before: string;
  focal: string;
  after: string;
  focalIndex: number; // Index in original word
}

export function splitWord(word: string): WordParts {
  const focalIndex = getORP(word);
  
  return {
    before: word.slice(0, focalIndex),
    focal: word[focalIndex],
    after: word.slice(focalIndex + 1),
    focalIndex
  };
}

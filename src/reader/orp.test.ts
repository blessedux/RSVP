import { describe, test, expect } from 'bun:test';
import { getORP, splitWord } from './orp';

describe('getORP', () => {
  test('1 letter word: focal at position 0', () => {
    expect(getORP('I')).toBe(0);
    expect(getORP('a')).toBe(0);
  });

  test('2-5 letter words: focal at position 1', () => {
    expect(getORP('is')).toBe(1);       // "is" -> i[s]
    expect(getORP('the')).toBe(1);      // "the" -> t[h]e
    expect(getORP('word')).toBe(1);     // "word" -> w[o]rd
    expect(getORP('hello')).toBe(1);    // "hello" -> h[e]llo
  });

  test('6-9 letter words: focal at position 2', () => {
    expect(getORP('reading')).toBe(2);  // "reading" -> re[a]ding
    expect(getORP('example')).toBe(2);  // "example" -> ex[a]mple
    expect(getORP('wonderful')).toBe(2); // "wonderful" -> wo[n]derful
  });

  test('10-13 letter words: focal at position 3', () => {
    expect(getORP('understand')).toBe(3);     // "understand" -> und[e]rstand
    expect(getORP('presentation')).toBe(3);   // "presentation" -> pre[s]entation
  });

  test('14+ letter words: focal at position 4', () => {
    expect(getORP('incomprehensible')).toBe(4);  // 16 letters -> inco[m]prehensible
    expect(getORP('uncharacteristically')).toBe(4);  // 20 letters
  });

  test('words with punctuation: ignores non-letters', () => {
    expect(getORP('Hello,')).toBe(1);    // H[e]llo,
    expect(getORP('"word"')).toBe(2);    // "[w]ord"
    expect(getORP("can't")).toBe(1);     // c[a]n't
  });

  test('words with numbers: treats numbers as letters', () => {
    expect(getORP('2024')).toBe(1);      // 2[0]24
    expect(getORP('COVID-19')).toBe(2);  // CO[V]ID-19
  });

  test('punctuation only: returns 0', () => {
    expect(getORP('...')).toBe(0);
    expect(getORP('---')).toBe(0);
  });
});

describe('splitWord', () => {
  test('splits word correctly', () => {
    const parts = splitWord('reading');
    expect(parts.before).toBe('re');
    expect(parts.focal).toBe('a');
    expect(parts.after).toBe('ding');
    expect(parts.focalIndex).toBe(2);
  });

  test('splits word with punctuation', () => {
    const parts = splitWord('Hello,');
    expect(parts.before).toBe('H');
    expect(parts.focal).toBe('e');
    expect(parts.after).toBe('llo,');
  });

  test('splits single letter word', () => {
    const parts = splitWord('I');
    expect(parts.before).toBe('');
    expect(parts.focal).toBe('I');
    expect(parts.after).toBe('');
  });

  test('splits word with quotes', () => {
    const parts = splitWord('"word"');
    expect(parts.before).toBe('"w');
    expect(parts.focal).toBe('o');
    expect(parts.after).toBe('rd"');
  });
});

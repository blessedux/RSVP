import { describe, test, expect } from 'bun:test';
import { tokenize, tokenizeChapters, findSentences } from './tokenize';

describe('tokenize', () => {
  test('splits simple text into tokens', () => {
    const tokens = tokenize('Hello world');
    expect(tokens).toHaveLength(2);
    expect(tokens[0].word).toBe('Hello');
    expect(tokens[1].word).toBe('world');
  });

  test('preserves punctuation on words', () => {
    const tokens = tokenize('Hello, world!');
    expect(tokens).toHaveLength(2);
    expect(tokens[0].word).toBe('Hello,');
    expect(tokens[1].word).toBe('world!');
  });

  test('applies correct pause multiplier for periods', () => {
    const tokens = tokenize('End.');
    expect(tokens[0].pauseMultiplier).toBe(2.6);
  });

  test('applies correct pause multiplier for commas', () => {
    const tokens = tokenize('Hello, world');
    expect(tokens[0].pauseMultiplier).toBe(1.8);
  });

  test('applies correct pause multiplier for semicolons', () => {
    const tokens = tokenize('First; second');
    expect(tokens[0].pauseMultiplier).toBe(1.8);
  });

  test('applies longer pause for long words', () => {
    const tokens = tokenize('extraordinary');
    expect(tokens[0].pauseMultiplier).toBe(1.15);
  });

  test('normal words have 1.0 multiplier', () => {
    const tokens = tokenize('hello world');
    expect(tokens[0].pauseMultiplier).toBe(1.0);
    expect(tokens[1].pauseMultiplier).toBe(1.0);
  });

  test('handles multiple spaces', () => {
    const tokens = tokenize('hello    world');
    expect(tokens).toHaveLength(2);
  });

  test('handles empty string', () => {
    const tokens = tokenize('');
    expect(tokens).toHaveLength(0);
  });

  test('handles question and exclamation marks', () => {
    const tokens = tokenize('Really? Yes!');
    expect(tokens[0].pauseMultiplier).toBe(2.6);
    expect(tokens[1].pauseMultiplier).toBe(2.6);
  });
});

describe('tokenizeChapters', () => {
  test('tokenizes single chapter', () => {
    const chapters = ['Hello world. How are you?'];
    const result = tokenizeChapters(chapters);
    expect(result).toHaveLength(1);
    expect(result[0]).toHaveLength(5);
  });

  test('adds paragraph break pause', () => {
    const chapters = ['First paragraph.\n\nSecond paragraph.'];
    const result = tokenizeChapters(chapters);
    expect(result[0][1].pauseMultiplier).toBe(2.6); // "paragraph." already has period
    expect(result[0][3].pauseMultiplier).toBe(2.6); // "paragraph." at end
  });

  test('handles multiple chapters', () => {
    const chapters = ['Chapter one.', 'Chapter two.'];
    const result = tokenizeChapters(chapters);
    expect(result).toHaveLength(2);
    expect(result[0]).toHaveLength(2);
    expect(result[1]).toHaveLength(2);
  });
});

describe('findSentences', () => {
  test('finds sentences ending with period', () => {
    const tokens = tokenize('First sentence. Second sentence.');
    const sentences = findSentences(tokens);
    expect(sentences).toHaveLength(2);
    expect(sentences[0]).toEqual([0, 2]);
    expect(sentences[1]).toEqual([2, 4]);
  });

  test('finds sentences ending with question mark', () => {
    const tokens = tokenize('Is this a question? Yes it is.');
    const sentences = findSentences(tokens);
    expect(sentences).toHaveLength(2);
    expect(sentences[0]).toEqual([0, 4]);
    expect(sentences[1]).toEqual([4, 7]);
  });

  test('finds sentences ending with exclamation', () => {
    const tokens = tokenize('Stop! Go now.');
    const sentences = findSentences(tokens);
    expect(sentences).toHaveLength(2);
    expect(sentences[0]).toEqual([0, 1]);
    expect(sentences[1]).toEqual([1, 3]);
  });

  test('handles text without sentence-ending punctuation', () => {
    const tokens = tokenize('No punctuation here');
    const sentences = findSentences(tokens);
    expect(sentences).toHaveLength(1);
    expect(sentences[0]).toEqual([0, 3]);
  });

  test('handles empty token array', () => {
    const sentences = findSentences([]);
    expect(sentences).toHaveLength(0);
  });
});

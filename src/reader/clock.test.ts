import { describe, test, expect } from 'bun:test';
import { getTokenDuration, getTotalDuration, getMinutesRemaining, clampWPM, adjustWPM } from './clock';
import { Token } from './tokenize';

describe('getTokenDuration', () => {
  test('calculates base duration at 250 WPM', () => {
    const token: Token = { word: 'hello', pauseMultiplier: 1.0 };
    const duration = getTokenDuration(token, 250);
    expect(duration).toBe(240); // 60000 / 250 = 240ms
  });

  test('applies pause multiplier for comma', () => {
    const token: Token = { word: 'hello,', pauseMultiplier: 1.8 };
    const duration = getTokenDuration(token, 250);
    expect(duration).toBe(240 * 1.8); // 432ms
  });

  test('applies pause multiplier for period', () => {
    const token: Token = { word: 'hello.', pauseMultiplier: 2.6 };
    const duration = getTokenDuration(token, 250);
    expect(duration).toBe(240 * 2.6); // 624ms
  });

  test('calculates correctly at different WPM', () => {
    const token: Token = { word: 'test', pauseMultiplier: 1.0 };
    expect(getTokenDuration(token, 500)).toBe(120); // 60000 / 500
    expect(getTokenDuration(token, 100)).toBe(600); // 60000 / 100
  });
});

describe('getTotalDuration', () => {
  test('sums durations for multiple tokens', () => {
    const tokens: Token[] = [
      { word: 'Hello', pauseMultiplier: 1.0 },
      { word: 'world.', pauseMultiplier: 2.6 }
    ];
    const total = getTotalDuration(tokens, 250);
    // 240 + (240 * 2.6) = 240 + 624 = 864ms
    expect(total).toBe(864);
  });

  test('returns 0 for empty array', () => {
    expect(getTotalDuration([], 250)).toBe(0);
  });
});

describe('getMinutesRemaining', () => {
  test('calculates minutes for given tokens', () => {
    // Create tokens for ~1.5 minutes at 250 WPM
    // 250 words = 1 minute, so 375 words = 1.5 minutes
    const tokens: Token[] = Array.from({ length: 375 }, () => ({
      word: 'word',
      pauseMultiplier: 1.0
    }));
    const minutes = getMinutesRemaining(tokens, 250);
    expect(minutes).toBe(2); // Rounds up to 2
  });

  test('rounds up to next minute', () => {
    // 10 words at 250 WPM = 2.4 seconds = 0.04 minutes -> rounds to 1
    const tokens: Token[] = Array.from({ length: 10 }, () => ({
      word: 'word',
      pauseMultiplier: 1.0
    }));
    const minutes = getMinutesRemaining(tokens, 250);
    expect(minutes).toBe(1);
  });

  test('returns 0 for empty array', () => {
    expect(getMinutesRemaining([], 250)).toBe(0);
  });
});

describe('clampWPM', () => {
  test('clamps to minimum 100', () => {
    expect(clampWPM(50)).toBe(100);
    expect(clampWPM(0)).toBe(100);
  });

  test('clamps to maximum 1000', () => {
    expect(clampWPM(1500)).toBe(1000);
    expect(clampWPM(2000)).toBe(1000);
  });

  test('rounds to nearest 25', () => {
    expect(clampWPM(237)).toBe(225);
    expect(clampWPM(238)).toBe(250);
    expect(clampWPM(262)).toBe(250);
    expect(clampWPM(263)).toBe(275);
  });

  test('keeps values in range unchanged if already multiple of 25', () => {
    expect(clampWPM(250)).toBe(250);
    expect(clampWPM(500)).toBe(500);
  });
});

describe('adjustWPM', () => {
  test('increases by step', () => {
    expect(adjustWPM(250, 25)).toBe(275);
    expect(adjustWPM(500, 50)).toBe(550);
  });

  test('decreases by step', () => {
    expect(adjustWPM(250, -25)).toBe(225);
    expect(adjustWPM(500, -50)).toBe(450);
  });

  test('clamps at boundaries', () => {
    expect(adjustWPM(100, -25)).toBe(100);
    expect(adjustWPM(1000, 25)).toBe(1000);
  });
});

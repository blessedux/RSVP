/**
 * Calculate timing for RSVP word display
 */

import { Token } from './tokenize';

/**
 * Calculate the display duration for a token in milliseconds
 */
export function getTokenDuration(token: Token, wpm: number): number {
  // Base duration from WPM
  const baseDuration = 60000 / wpm;
  
  // Apply pause multiplier
  return baseDuration * token.pauseMultiplier;
}

/**
 * Calculate total reading time for tokens in milliseconds
 */
export function getTotalDuration(tokens: Token[], wpm: number): number {
  return tokens.reduce((total, token) => total + getTokenDuration(token, wpm), 0);
}

/**
 * Calculate minutes remaining for tokens
 */
export function getMinutesRemaining(tokens: Token[], wpm: number): number {
  const ms = getTotalDuration(tokens, wpm);
  return Math.ceil(ms / 60000);
}

/**
 * Validate and clamp WPM to allowed range
 */
export function clampWPM(wpm: number): number {
  return Math.max(100, Math.min(1000, Math.round(wpm / 25) * 25));
}

/**
 * Adjust WPM by step
 */
export function adjustWPM(currentWPM: number, step: number): number {
  return clampWPM(currentWPM + step);
}

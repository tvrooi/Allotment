import { describe, expect, it } from 'vitest';
import { SIMPLE_PATH, simpleModeRedirect } from '../utils/householdMode';

// Household only mode: every page but the simple screen goes to it

describe('simpleModeRedirect', () => {
  it('sends every other page to the simple screen while the mode is on', () => {
    for (const path of ['/', '/dashboard', '/welcome', '/budget', '/household', '/settings'])
      expect(simpleModeRedirect(true, path)).toBe(SIMPLE_PATH);
    expect(SIMPLE_PATH).toBe('/split');
  });

  it('stays on the simple screen', () => {
    expect(simpleModeRedirect(true, '/split')).toBeNull();
  });

  it('leaves the full app alone when the mode is off', () => {
    for (const path of ['/', '/dashboard', '/welcome', '/split', '/settings'])
      expect(simpleModeRedirect(false, path)).toBeNull();
  });
});

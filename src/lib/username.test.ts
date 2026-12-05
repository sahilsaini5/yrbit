import { describe, expect, it } from 'vitest';
import { isValidUsername, normalizeUsername } from './username';

describe('normalizeUsername', () => {
  it.each([
    ['sahilsaini5', 'sahilsaini5'],
    ['  @gaearon ', 'gaearon'],
    ['https://github.com/torvalds', 'torvalds'],
    ['github.com/torvalds/', 'torvalds'],
    ['http://www.github.com/Octo-Cat', 'Octo-Cat'],
  ])('%j → %j', (input, out) => {
    expect(normalizeUsername(input)).toBe(out);
  });
});

describe('isValidUsername', () => {
  it.each(['a', 'sahilsaini5', 'Octo-Cat', 'a'.repeat(39), 'legacy-name-'])('accepts %j', (u) => {
    expect(isValidUsername(u)).toBe(true);
  });

  it.each(['', '-leading', 'has space', 'under_score', 'a'.repeat(40), 'dot.name', '../etc', 'émile'])('rejects %j', (u) => {
    expect(isValidUsername(u)).toBe(false);
  });
});

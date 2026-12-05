/**
 * GitHub logins are 1–39 characters of letters, digits and hyphens, never starting
 * with a hyphen. New accounts can't end with one or use "--", but some legacy
 * accounts do, so we don't reject those.
 */
const USERNAME = /^[a-z\d][a-z\d-]{0,38}$/i;

/** Accepts what people paste: "@name", "github.com/name", full URLs, stray spaces. */
export function normalizeUsername(input: string): string {
  return input
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '')
    .replace(/^@/, '')
    .replace(/\/+$/, '');
}

export function isValidUsername(login: string): boolean {
  return USERNAME.test(login);
}

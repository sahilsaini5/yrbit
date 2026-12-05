/* Words around the poster: screen-reader summary, on-page caption, and a post people can copy. */
import { monthOf, MONTHS } from './calendar';
import type { PosterModel } from './model';

export const nf = (n: number): string => n.toLocaleString('en-US');

const REPO_LINK = 'github.com/sahilsaini5/yearbit';

export function summary(m: PosterModel): string {
  const streak = m.longest ? `longest streak ${m.longest.len} day${m.longest.len === 1 ? '' : 's'}` : 'no streak yet';
  const lang = m.languages[0] ? `, mostly ${m.languages[0].name}` : '';
  return `yearbit poster for @${m.login}: ${nf(m.total)} contributions in 2026${m.isPartial ? ' so far' : ''}, ${nf(m.activeDays)} active days, ${streak}${lang}.`;
}

export function caption(m: PosterModel): string {
  if (!m.total) return 'A quiet year on the public graph. The plate is inked and waiting for 2027.';
  const bits = [`${nf(m.activeDays)} active day${m.activeDays === 1 ? '' : 's'}`];
  if (m.longest && m.longest.len >= 3) bits.push(`a ${m.longest.len}-day streak in ${MONTHS[monthOf(m.longest.start)]}`);
  if (m.languages[0]) bits.push(`mostly ${m.languages[0].name}`);
  const text = bits.join(', ');
  return `${text[0].toUpperCase()}${text.slice(1)}.`;
}

export function socialCaption(m: PosterModel): string {
  const streak = m.longest && m.longest.len >= 3 ? `, a ${m.longest.len}-day streak` : '';
  const lang = m.languages[0] ? `, and a lot of ${m.languages[0].name}` : '';
  return `My 2026 on GitHub, printed: ${nf(m.total)} contributions${streak}${lang}. Made with yearbit → ${REPO_LINK}`;
}

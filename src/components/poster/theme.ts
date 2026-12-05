/* Palette, type and layout of the poster. Ported unchanged from design/yearbit-preview.html. */

export const PAPER = '#0F1310';
export const PAPER_HI = '#1A221C';
export const BONE = '#EAE3D2';
export const ACCENT = '#42E07B';
export const DIM = 'rgba(234,227,210,.58)';
export const FAINT = 'rgba(234,227,210,.14)';

/** Poster size and grid. The poster is 1080 × 1350; dither passes run on a 1350 square. */
export const W = 1080;
export const H = 1350;
export const M = 72; // outer margin
export const CW = 936; // content width
export const RX = 724; // identity column x
export const S = 1350; // square dither pass size

export const YEAR_SIZE = 236;
export const YEAR_X = 60;
export const YEAR_BASE = 330;

/** Ink coverage for the breakdown bar: commits, PRs, issues, reviews. */
export const DENS = [1, 0.62, 0.38, 0.2] as const;
/** Grey per GitHub level (0–4) in the grid source: darker grey prints a bigger halftone dot. */
export const LV = [1, 0.86, 0.64, 0.38, 0.04] as const;

/** Stats table: top and row height. */
export const T0 = 1092;
export const RH = 84;

/** Avatar size and top. */
export const AV = 104;
export const AY = 124;

export interface PosterFonts {
  /** Kode Mono: titles, numbers, wordmark. */
  serif: string;
  /** Martian Mono: labels and data. */
  mono: string;
}

/** The families next/font registered, read from the CSS variables set on <html>. */
export function posterFonts(): PosterFonts {
  const css = getComputedStyle(document.documentElement);
  const read = (name: string) => css.getPropertyValue(name).trim();
  return {
    serif: `${read('--font-kode') || '"Kode Mono"'}, ui-monospace, Menlo, monospace`,
    mono: `${read('--font-martian') || '"Martian Mono"'}, ui-monospace, Menlo, monospace`,
  };
}

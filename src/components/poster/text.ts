/* Canvas text helpers. */

export type Align = 'left' | 'center' | 'right';

/** Letter-spaced text (canvas letterSpacing isn't in every browser yet). Returns the drawn width. */
export function track(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number, align: Align = 'left'): number {
  const chars = [...text];
  const width = chars.reduce((sum, ch) => sum + ctx.measureText(ch).width, 0) + spacing * (chars.length - 1);
  let cx = align === 'right' ? x - width : align === 'center' ? x - width / 2 : x;
  const prev = ctx.textAlign;
  ctx.textAlign = 'left';
  for (const ch of chars) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + spacing;
  }
  ctx.textAlign = prev;
  return width;
}

/** Shrinks the font until the text fits, then truncates with an ellipsis. Leaves ctx.font at the chosen size. */
export function fit(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: (size: number) => string,
  maxWidth: number,
  max: number,
  min: number,
): { size: number; text: string } {
  let size = max;
  ctx.font = font(size);
  while (ctx.measureText(text).width > maxWidth && size > min) {
    size -= 1;
    ctx.font = font(size);
  }
  let t = text;
  if (ctx.measureText(t).width > maxWidth) {
    while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1);
    t = `${t.trimEnd()}…`;
  }
  return { size, text: t };
}

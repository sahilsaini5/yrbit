/* The poster layout, drawn onto one 1080 × 1350 canvas. Ported from the preview's drawPoster. */
import { cellPos, DAYS_IN_YEAR, fmtDay, fmtDayWithWeekday, GRID, MON, monthLabelColumn, MONTHS, WEEKDAYS } from './calendar';
import { nf } from './copy';
import type { PosterModel } from './model';
import { fit, track } from './text';
import { ACCENT, AV, AY, BONE, CW, DIM, FAINT, H, M, PAPER, type PosterFonts, RH, RX, T0, W, YEAR_SIZE, YEAR_X } from './theme';

export interface PosterLayers {
  bg: HTMLCanvasElement;
  ink: HTMLCanvasElement;
  grid: HTMLCanvasElement;
  avatar: HTMLCanvasElement;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

function lighten(ctx: CanvasRenderingContext2D, layer: HTMLCanvasElement) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighten';
  ctx.drawImage(layer, 0, 0, W, H, 0, 0, W, H);
  ctx.restore();
}

function hair(ctx: CanvasRenderingContext2D, y: number, alpha = 0.22) {
  ctx.fillStyle = `rgba(234,227,210,${alpha})`;
  ctx.fillRect(M, y, CW, 1);
}

/** Printer's registration mark. */
function reg(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.strokeStyle = 'rgba(234,227,210,.36)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.moveTo(x - 12, y);
  ctx.lineTo(x + 12, y);
  ctx.moveTo(x, y - 12);
  ctx.lineTo(x, y + 12);
  ctx.stroke();
  ctx.restore();
}

/** The round "SO FAR" stamp over the year. */
function stamp(ctx: CanvasRenderingContext2D, cx: number, cy: number, text: string, rot: number, fonts: PosterFonts) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.arc(0, 0, 63, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = BONE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 60, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 41, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = BONE;
  ctx.font = `600 10px ${fonts.mono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = [...text];
  const step = (Math.PI * 2) / chars.length;
  chars.forEach((ch, i) => {
    ctx.save();
    ctx.rotate(i * step);
    ctx.translate(0, -50.5);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  });
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'square';
  for (let k = 0; k < 4; k++) {
    ctx.save();
    ctx.rotate((k * Math.PI) / 4);
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(0, 15);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** Soft studio light: lighter grey from the top centre, falling to dark on every side. */
function lightAndVignette(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const g = ctx.createRadialGradient(W / 2, -40, 0, W / 2, -40, H * 0.95);
  g.addColorStop(0, 'rgba(214,224,214,.17)');
  g.addColorStop(0.35, 'rgba(214,224,214,.075)');
  g.addColorStop(0.7, 'rgba(214,224,214,.015)');
  g.addColorStop(1, 'rgba(214,224,214,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  const v = ctx.createRadialGradient(W / 2, H * 0.36, H * 0.3, W / 2, H * 0.42, H * 0.82);
  v.addColorStop(0, 'rgba(4,6,5,0)');
  v.addColorStop(0.6, 'rgba(4,6,5,.28)');
  v.addColorStop(1, 'rgba(4,6,5,.62)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

export function drawPoster(ctx: CanvasRenderingContext2D, m: PosterModel, L: PosterLayers, fonts: PosterFonts, printedAt: Date): void {
  const { serif: SERIF, mono: MONO } = fonts;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.drawImage(L.bg, 0, 0, W, H, 0, 0, W, H);
  lightAndVignette(ctx);
  for (const [x, y] of [[36, 36], [1044, 36], [36, 1314], [1044, 1314]]) reg(ctx, x, y);

  // spines
  ctx.save();
  ctx.fillStyle = 'rgba(234,227,210,.3)';
  ctx.font = `500 8.5px ${MONO}`;
  ctx.translate(1047, H / 2);
  ctx.rotate(Math.PI / 2);
  track(ctx, 'PRINTED WITH DITHERWAVE  ·  HALFTONE 15°  ·  1080 × 1350', 0, 3, 2.2, 'center');
  ctx.restore();
  ctx.save();
  ctx.fillStyle = 'rgba(234,227,210,.3)';
  ctx.font = `500 8.5px ${MONO}`;
  ctx.translate(33, H / 2);
  ctx.rotate(-Math.PI / 2);
  track(ctx, `@${m.login.toUpperCase()}  ·  ANNUAL REPORT ON CODE  ·  2026`, 0, 3, 2.2, 'center');
  ctx.restore();

  // masthead
  ctx.fillStyle = BONE;
  ctx.fillRect(M, 52, CW, 3);
  ctx.font = `600 11px ${MONO}`;
  ctx.fillStyle = BONE;
  track(ctx, 'YEARBIT  ·  ANNUAL REPORT', M, 82, 2.4);
  ctx.font = `500 11px ${MONO}`;
  ctx.fillStyle = DIM;
  track(ctx, m.isPartial ? 'VOL. 2026 — SO FAR' : 'VOL. 2026 — THE FULL YEAR', M + CW, 82, 2.4, 'right');
  hair(ctx, 100);

  // inked layer: year, breakdown bar, swatches
  lighten(ctx, L.ink);

  // stamp over the year
  ctx.font = `700 ${YEAR_SIZE}px ${SERIF}`;
  const yearWidth = ctx.measureText('2026').width;
  stamp(
    ctx,
    Math.min(YEAR_X + yearWidth - 8, 648),
    152,
    m.isPartial ? `2026 · SO FAR · AS OF ${m.asOf} · ` : 'THE COMPLETE YEAR · 2026 · ',
    -0.24,
    fonts,
  );

  // identity column
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(L.avatar, RX, AY, AV, AV);
  ctx.restore();
  ctx.strokeStyle = 'rgba(234,227,210,.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(RX + 0.5, AY + 0.5, AV - 1, AV - 1);
  ctx.fillStyle = ACCENT;
  ctx.fillRect(RX + AV - 12, AY + AV - 3, 12, 3);
  const name = fit(ctx, m.name, (z) => `600 ${z}px ${SERIF}`, CW + M - RX, 30, 17);
  ctx.fillStyle = BONE;
  ctx.fillText(name.text, RX, 268);
  const login = fit(ctx, `@${m.login}`, (z) => `500 ${z}px ${MONO}`, CW + M - RX, 14, 10);
  ctx.fillStyle = ACCENT;
  ctx.fillText(login.text, RX, 294);
  ctx.font = `500 9.5px ${MONO}`;
  ctx.fillStyle = DIM;
  track(ctx, `ON GITHUB SINCE ${m.since}`, RX, 318, 1.8);
  hair(ctx, 360);

  // total
  const total = fit(ctx, nf(m.total), (z) => `700 ${z}px ${SERIF}`, 520, 104, 56);
  ctx.fillStyle = BONE;
  ctx.fillText(total.text, 66, 470);
  const lx = 66 + ctx.measureText(total.text).width + 26;
  ctx.font = `600 11.5px ${MONO}`;
  ctx.fillStyle = BONE;
  track(ctx, plural(m.total, 'CONTRIBUTION', 'CONTRIBUTIONS'), lx, 428, 1.8);
  ctx.font = `500 11px ${MONO}`;
  ctx.fillStyle = DIM;
  track(ctx, m.total === 0 ? 'A QUIET YEAR' : m.isPartial ? 'IN 2026 · SO FAR' : 'IN 2026', lx, 449, 1.8);
  if (m.restricted > 0) {
    ctx.font = `500 9.5px ${MONO}`;
    ctx.fillStyle = ACCENT;
    track(ctx, `INCL. ${nf(m.restricted)} PRIVATE`, lx, 469, 1.6);
  }
  const perDay = m.activeDays ? m.total / m.activeDays : 0;
  ctx.font = `500 9.5px ${MONO}`;
  ctx.fillStyle = DIM;
  track(ctx, 'PER ACTIVE DAY', M + CW, 428, 1.8, 'right');
  ctx.font = `700 44px ${SERIF}`;
  ctx.fillStyle = BONE;
  ctx.textAlign = 'right';
  ctx.fillText(perDay ? perDay.toFixed(1) : '—', M + CW, 470);
  ctx.textAlign = 'left';

  // breakdown legend
  if (!m.total) {
    ctx.strokeStyle = 'rgba(234,227,210,.2)';
    ctx.strokeRect(M + 0.5, 498.5, CW - 1, 11);
  }
  const bd = [m.breakdown.commits, m.breakdown.prs, m.breakdown.issues, m.breakdown.reviews];
  ['COMMITS', 'PULL REQUESTS', 'ISSUES', 'REVIEWS'].forEach((label, k) => {
    const x = M + k * 234;
    if (!m.total) {
      ctx.strokeStyle = 'rgba(234,227,210,.3)';
      ctx.strokeRect(x + 0.5, 526.5, 8, 8);
    }
    ctx.font = `500 9.5px ${MONO}`;
    ctx.fillStyle = DIM;
    const w = track(ctx, label, x + 17, 535, 1.6);
    ctx.font = `500 11.5px ${MONO}`;
    ctx.fillStyle = BONE;
    ctx.fillText(nf(bd[k]), x + 17 + w + 10, 535);
  });

  // plate gutters and labels
  for (const half of [0, 1] as const) {
    const top = GRID.top[half];
    ctx.fillStyle = BONE;
    ctx.font = `400 50px ${SERIF}`;
    ctx.fillText(half ? 'II.' : 'I.', M - 2, top + 44);
    ctx.font = `500 9.5px ${MONO}`;
    ctx.fillStyle = DIM;
    track(ctx, half ? 'JUL — DEC' : 'JAN — JUN', M, top + 72, 1.8);
    ctx.font = `700 24px ${SERIF}`;
    ctx.fillStyle = BONE;
    ctx.fillText(nf(m.halves[half]), M, top + 164);
    ctx.font = `500 8.5px ${MONO}`;
    ctx.fillStyle = DIM;
    track(ctx, 'CONTRIBUTIONS', M, top + 182, 1.6);
    ctx.font = `500 8.5px ${MONO}`;
    ctx.fillStyle = 'rgba(234,227,210,.42)';
    ctx.textAlign = 'right';
    for (const [row, t] of [[1, 'MON'], [3, 'WED'], [5, 'FRI']] as const) ctx.fillText(t, GRID.x - 12, top + row * GRID.pitch + 14);
    ctx.textAlign = 'left';
  }
  ctx.font = `500 9.5px ${MONO}`;
  ctx.fillStyle = DIM;
  for (let month = 0; month < 12; month++) {
    const col = monthLabelColumn(month);
    const half = col < GRID.split ? 0 : 1;
    track(ctx, MON[month], GRID.x + (col - half * GRID.split) * GRID.pitch, GRID.top[half] - 10, 1.6);
  }

  // cells: outlines and "not yet" marks, then the halftone clipped to active days
  const clip = new Path2D();
  ctx.strokeStyle = 'rgba(234,227,210,.11)';
  ctx.lineWidth = 1;
  for (let i = 0; i < DAYS_IN_YEAR; i++) {
    const p = cellPos(i);
    if (i > m.tIdx) {
      ctx.fillStyle = 'rgba(234,227,210,.16)';
      ctx.fillRect(p.x + 10, p.y + 10, 2, 2);
      continue;
    }
    ctx.strokeRect(p.x + 0.5, p.y + 0.5, GRID.cell - 1, GRID.cell - 1);
    if (m.levels[i]) clip.rect(p.x, p.y, GRID.cell, GRID.cell);
  }
  ctx.save();
  ctx.clip(clip);
  lighten(ctx, L.grid);
  ctx.restore();

  // best day ring
  if (m.best) {
    const p = cellPos(m.best.i);
    ctx.strokeStyle = BONE;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(p.x + 11, p.y + 11, 16.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // longest streak bracket
  if (m.longest && m.longest.len >= 3) {
    const a = cellPos(m.longest.start);
    const b = cellPos(m.longest.end);
    let labelled = false;
    for (let half = a.half; half <= b.half; half++) {
      const c0 = half === a.half ? a.col : half * GRID.split;
      const c1 = half === b.half ? b.col : half ? 52 : GRID.split - 1;
      const x0 = GRID.x + (c0 - half * GRID.split) * GRID.pitch;
      const x1 = GRID.x + (c1 - half * GRID.split) * GRID.pitch + GRID.cell;
      const y = GRID.top[half] + 6 * GRID.pitch + GRID.cell + 9;
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x0 + 0.5, y - 5);
      ctx.lineTo(x0 + 0.5, y + 0.5);
      ctx.lineTo(x1 - 0.5, y + 0.5);
      ctx.lineTo(x1 - 0.5, y - 5);
      ctx.stroke();
      if (!labelled) {
        ctx.font = `600 9px ${MONO}`;
        ctx.fillStyle = ACCENT;
        const t = `LONGEST STREAK · ${m.longest.len} DAYS · ${fmtDay(m.longest.start)} — ${fmtDay(m.longest.end)}`;
        const tw = ctx.measureText(t).width + t.length * 1.4;
        track(ctx, t, x0 + tw > M + CW ? Math.max(GRID.x, x1 - tw) : x0, y + 16, 1.4);
        labelled = true;
      }
    }
  }

  // stats table
  ctx.fillStyle = 'rgba(234,227,210,.3)';
  ctx.fillRect(M, T0, CW, 1);
  ctx.fillRect(M, T0 + 2 * RH, CW, 1);
  ctx.fillStyle = FAINT;
  ctx.fillRect(M, T0 + RH, CW, 1);
  for (let k = 1; k < 4; k++) ctx.fillRect(M + k * 234, T0 + 12, 1, 2 * RH - 24);
  const cx = (k: number) => M + k * 234 + (k ? 18 : 0);
  const cellW = (k: number) => (k ? 234 - 18 - 14 : 234 - 14);
  const label = (k: number, row: number, t: string) => {
    ctx.font = `600 9px ${MONO}`;
    ctx.fillStyle = DIM;
    track(ctx, t, cx(k), T0 + row * RH + 22, 1.8);
  };
  const value = (k: number, row: number, num: string, unit: string, sub: string, ring = false) => {
    const x = cx(k);
    const y = T0 + row * RH;
    const f = fit(ctx, num, (z) => `700 ${z}px ${SERIF}`, cellW(k) - (unit ? 64 : 0), 34, 18);
    ctx.fillStyle = BONE;
    ctx.fillText(f.text, x, y + 60);
    if (unit) {
      const w = ctx.measureText(f.text).width;
      ctx.font = `400 16px ${SERIF}`;
      ctx.fillStyle = DIM;
      ctx.fillText(unit, x + w + 7, y + 60);
    }
    ctx.font = `500 9px ${MONO}`;
    ctx.fillStyle = 'rgba(234,227,210,.72)';
    let sx = x;
    if (ring) {
      ctx.strokeStyle = BONE;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x + 4, y + 72, 4, 0, Math.PI * 2);
      ctx.stroke();
      sx += 13;
    }
    track(ctx, sub, sx, y + 76, 1.3);
  };
  const list = (k: number, row: number, items: { name: string; color?: string | null; right: string }[], empty: string) => {
    const x = cx(k);
    const y = T0 + row * RH;
    const right = x + cellW(k);
    if (!items.length) {
      ctx.font = `700 30px ${SERIF}`;
      ctx.fillStyle = BONE;
      ctx.fillText('—', x, y + 60);
      ctx.font = `500 9px ${MONO}`;
      ctx.fillStyle = 'rgba(234,227,210,.72)';
      track(ctx, empty, x, y + 76, 1.3);
      return;
    }
    items.forEach((it, j) => {
      const by = y + 42 + j * 16.5;
      let nx = x;
      if (it.color) {
        ctx.fillStyle = it.color;
        ctx.fillRect(x, by - 8, 8, 8);
        nx += 14;
      }
      ctx.font = `500 10.5px ${MONO}`;
      ctx.fillStyle = 'rgba(234,227,210,.5)';
      ctx.textAlign = 'right';
      ctx.fillText(it.right, right, by);
      const rw = ctx.measureText(it.right).width;
      ctx.textAlign = 'left';
      const f = fit(ctx, it.name, (z) => `500 ${z}px ${MONO}`, right - nx - rw - 10, 11, 9);
      ctx.fillStyle = BONE;
      ctx.fillText(f.text, nx, by);
    });
  };

  label(0, 0, 'LONGEST STREAK');
  label(1, 0, 'CURRENT STREAK');
  label(2, 0, 'ACTIVE DAYS');
  label(3, 0, 'BEST DAY');
  label(0, 1, 'BUSIEST MONTH');
  label(1, 1, 'BUSIEST WEEKDAY');
  label(2, 1, 'TOP LANGUAGES');
  label(3, 1, 'TOP REPOS');

  if (m.longest) value(0, 0, nf(m.longest.len), plural(m.longest.len, 'day', 'days'), `${fmtDay(m.longest.start)} — ${fmtDay(m.longest.end)}`);
  else value(0, 0, '—', '', 'NO STREAK YET');
  if (m.current.len && m.current.start !== null) value(1, 0, nf(m.current.len), plural(m.current.len, 'day', 'days'), `SINCE ${fmtDay(m.current.start)}`);
  else value(1, 0, '0', 'days', m.total ? 'BACK AT IT SOON' : 'THE PLATE IS CLEAN');
  value(2, 0, nf(m.activeDays), '', `OF ${m.elapsed} DAYS · ${Math.round((m.activeDays / m.elapsed) * 100)}%`);
  if (m.best) value(3, 0, nf(m.best.count), plural(m.best.count, 'contrib', 'contribs'), fmtDayWithWeekday(m.best.i), true);
  else value(3, 0, '—', '', 'NOTHING YET');
  if (m.busiestMonth) value(0, 1, MONTHS[m.busiestMonth.m], '', `${nf(m.busiestMonth.count)} CONTRIBUTIONS`);
  else value(0, 1, '—', '', 'NOTHING YET');
  if (m.busiestWeekday) value(1, 1, `${WEEKDAYS[m.busiestWeekday.wd]}s`, '', `${Math.round(m.busiestWeekday.share * 100)}% OF THE YEAR`);
  else value(1, 1, '—', '', 'NOTHING YET');
  list(2, 1, m.languages.map((l) => ({ name: l.name, color: l.color, right: `${l.pct}%` })), 'NO LANGUAGE DATA');
  list(3, 1, m.repos.map((r) => ({ name: r.name, right: nf(r.count) })), 'NO PUBLIC REPOS');

  // footer
  ctx.font = `700 20px ${SERIF}`;
  ctx.fillStyle = BONE;
  ctx.fillText('year', M, 1301);
  const yw = ctx.measureText('year').width;
  ctx.font = `400 20px ${SERIF}`;
  ctx.fillStyle = ACCENT;
  ctx.fillText('bit', M + yw, 1301);
  const fw = yw + ctx.measureText('bit').width;
  ctx.font = `500 11px ${MONO}`;
  ctx.fillStyle = 'rgba(234,227,210,.86)';
  ctx.fillText('·  github.com/sahilsaini5/yearbit', M + fw + 12, 1300);
  ctx.font = `500 9px ${MONO}`;
  ctx.fillStyle = DIM;
  const printed = `PRINTED ${String(printedAt.getDate()).padStart(2, '0')}·${String(printedAt.getMonth() + 1).padStart(2, '0')}·${printedAt.getFullYear()}`;
  track(ctx, printed, M + CW - 68 - 16, 1299, 1.8, 'right');
  ctx.restore();
}

// Draws the one-screen meeting summary and returns it as a PNG.
import { riderTotals, scoreAfter, heatResult, isComplete, SUPER } from './rules.js';

const W = 1080, H = 1350, INK = '#1b1d21', MUTED = '#5b616b', HOME = '#1f4fa3', AWAY = '#b4530f';

export function resultLine(m) {
  const s = scoreAfter(m);
  let n = 0;
  while (n < 15 && isComplete(m, n + 1)) n++;
  if (n < 15) return n ? `After heat ${n}` : 'Not started';
  let t = s.h === s.a ? 'Meeting drawn' : `${s.h > s.a ? m.home : m.away} won by ${Math.abs(s.h - s.a)}`;
  if (isComplete(m, SUPER)) {
    const r = heatResult(m, SUPER);
    t += `. Super Heat: ${r.h > r.a ? m.home : m.away} ${Math.max(r.h, r.a)}–${Math.min(r.h, r.a)}`;
  }
  return t;
}

export function drawSummary(m) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  const font = (px, w = 400) => { x.font = `${w} ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; };
  const text = (t, px, py, { size = 28, w = 400, color = INK, align = 'left', max } = {}) => {
    x.fillStyle = color; x.textAlign = align;
    let s = size;
    for (font(s, w); max && x.measureText(t).width > max && s > 16; s--) font(s - 1, w);
    x.fillText(t, px, py);
  };
  const s = scoreAfter(m);
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  const date = new Date(m.date + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  text(date, W / 2, 78, { size: 30, color: MUTED, align: 'center' });
  text(m.home, 60, 190, { size: 48, w: 700, color: HOME, max: 300 });
  text(m.away, W - 60, 190, { size: 48, w: 700, color: AWAY, align: 'right', max: 300 });
  text(`${s.h} – ${s.a}`, W / 2, 205, { size: 88, w: 800, align: 'center', max: 320 });
  text(resultLine(m), W / 2, 275, { size: 32, w: 600, align: 'center', max: W - 120 });

  [['h', 60, HOME], ['a', 560, AWAY]].forEach(([side, left, color]) => {
    const right = left + 460, rows = riderTotals(m, side), best = Math.max(...rows.map((r) => r.points));
    x.fillStyle = color; x.fillRect(left, 320, 460, 6);
    rows.forEach((r, i) => {
      const y = 372 + i * 82, top = r.points === best && best > 0;
      text(`${r.no}`, left, y, { size: 26, color: MUTED });
      text(r.name, left + 34, y, { size: 28, w: top ? 700 : 500, max: 310 });
      text(r.points + (r.bonus ? `+${r.bonus}` : ''), right, y, { size: 32, w: 700, align: 'right' });
      text(r.rides.map((q) => q.mark + (q.double ? ' (x2)' : '')).join('   '), left + 34, y + 33, { size: 24, color: MUTED, max: 410 });
      x.fillStyle = '#e3e5e9'; if (i < 6) x.fillRect(left, y + 48, 460, 1);
    });
  });

  // Lead after each heat: bars up for home, down for away.
  const base = 1130, span = 960 / 15;
  const leads = [...Array(15)].map((_, i) => { const q = scoreAfter(m, i + 1); return isComplete(m, i + 1) ? q.h - q.a : null; });
  const unit = 76 / Math.max(6, ...leads.map((l) => Math.abs(l || 0)));
  text('Lead after each heat', 60, 1000, { size: 28, w: 700 });
  leads.forEach((l, i) => {
    const cx = 60 + span * i + span / 2;
    text(`${i + 1}`, cx, 1262, { size: 22, color: MUTED, align: 'center' });
    if (l === null) return;
    x.fillStyle = l >= 0 ? HOME : AWAY;
    if (l) x.fillRect(cx - 21, l > 0 ? base - l * unit : base, 42, Math.abs(l) * unit);
    text(`${Math.abs(l)}`, cx, l >= 0 ? base - l * unit - 8 : base - l * unit + 24, { size: 22, w: 600, align: 'center' });
  });
  x.fillStyle = INK; x.fillRect(60, base - 1, 960, 2);
  text('* bonus point   F fell   R retired   X excluded', W / 2, 1316, { size: 22, color: MUTED, align: 'center' });
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}

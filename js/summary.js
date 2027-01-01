// Draws the one-screen meeting summary and returns it as a PNG.
import { riderTotals, scoreAfter, heatResult, isComplete, aggregate, gateStats, SUPER } from './rules.js';
import { logoFor, teamColours, textOn } from './teamlook.js';

const W = 1080, H = 1700, INK = '#131313', MUTED = '#555555';

const HEAD = (px) => `italic 800 ${px}px "Barlow Condensed", "Arial Narrow", sans-serif`;

export function resultLine(m) {
  const s = scoreAfter(m);
  let n = 0;
  while (n < 15 && isComplete(m, n + 1)) n++;
  if (n < 15) return n ? `After heat ${n}` : 'Not started';
  const g = aggregate(m);
  let t = s.h === s.a ? 'Meeting drawn' : `${s.h > s.a ? m.home : m.away} won by ${Math.abs(s.h - s.a)}`;
  if (g) t += g.h === g.a ? '. Aggregate level' : `. ${g.h > g.a ? m.home : m.away} won on aggregate`;
  if (isComplete(m, SUPER)) {
    const r = heatResult(m, SUPER);
    t += `. Super Heat: ${r.h > r.a ? m.home : m.away} ${Math.max(r.h, r.a)}–${Math.min(r.h, r.a)}`;
  }
  return t;
}

async function picture(team) {
  const src = logoFor(team);
  if (!src) return null;
  const i = new Image(); i.src = src;
  try { await i.decode(); return i; } catch { return null; }
}

export async function drawSummary(m) {
  // The lettering has to be loaded before it can be drawn. If it can't be, the phone's own is used.
  await Promise.all([`400 20px Barlow`, `600 20px Barlow`, HEAD(20)].map((f) => document.fonts.load(f).catch(() => {})));
  const logos = await Promise.all([m.home, m.away].map(picture));
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  const font = (px, w = 400) => { x.font = w === 'head' ? HEAD(px) : `${w} ${px}px Barlow, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; };
  const text = (t, px, py, { size = 28, w = 400, color = INK, align = 'left', max } = {}) => {
    x.fillStyle = color; x.textAlign = align;
    let s = size;
    for (font(s, w); max && x.measureText(t).width > max && s > 16; s--) font(s - 1, w);
    x.fillText(t, px, py);
  };
  const s = scoreAfter(m);
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  const date = new Date(m.date + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  text(date, W / 2, 62, { size: 30, color: MUTED, align: 'center' });
  const g = aggregate(m), team = teamColours(m.home, m.away);
  // The two team colours, split on a slant with a white line between.
  const TOP = 90, END = 310, slant = (from, to, color) => {
    x.fillStyle = color; x.beginPath();
    x.moveTo(from && from + 26, TOP); x.lineTo(to === W ? W : to + 26, TOP); x.lineTo(to === W ? W : to - 26, END); x.lineTo(from && from - 26, END); x.fill();
  };
  slant(0, W / 2 - 6, team.h); slant(W / 2 + 6, W, team.a);
  [[m.home, 170, team.h, s.h, W / 2 - 112], [m.away, W - 170, team.a, s.a, W / 2 + 112]].forEach(([name, cx, color, points, px], k) => {
    const i = logos[k], ink = textOn(color);
    if (i) {
      x.fillStyle = '#fff'; x.beginPath(); x.roundRect ? x.roundRect(cx - 85, 106, 170, 136, 18) : x.rect(cx - 85, 106, 170, 136); x.fill();
      const f = Math.min(146 / i.naturalWidth, 114 / i.naturalHeight), w = i.naturalWidth * f, h = i.naturalHeight * f;
      x.drawImage(i, cx - w / 2, 174 - h / 2, w, h);
    }
    text(name, cx, i ? 289 : 215, { size: i ? 46 : 54, w: 'head', color: ink, align: 'center', max: 270 });
    text(`${points}`, px, g ? 228 : 250, { size: 170, w: 'head', color: ink, align: 'center', max: 190 });
  });
  if (g) {
    x.fillStyle = INK; x.fillRect(W / 2 - 145, 250, 290, 46);
    text(`Aggregate ${g.h} – ${g.a}`, W / 2, 283, { size: 30, w: 600, color: '#fff', align: 'center' });
  }
  text(resultLine(m), W / 2, 360, { size: 40, w: 'head', align: 'center', max: W - 120 });

  [['h', 60, team.h], ['a', 560, team.a]].forEach(([side, left, color]) => {
    const right = left + 460, rows = riderTotals(m, side), best = Math.max(...rows.map((r) => r.points));
    x.fillStyle = color; x.fillRect(left, 382, 460, 10);
    rows.forEach((r, i) => {
      const y = 432 + i * 82, top = r.points === best && best > 0;
      text(`${r.no}`, left, y, { size: 26, color: MUTED });
      text(r.name, left + 34, y, { size: 29, w: top ? 600 : 400, max: 310 });
      text(r.points + (r.bonus ? `+${r.bonus}` : ''), right, y, { size: 40, w: 'head', align: 'right' });
      text(r.rides.map((q) => q.mark).join('   '), left + 34, y + 33, { size: 24, color: MUTED, max: r.max ? 300 : 410 });
      if (r.max) {
        const w = r.max === 'Max' ? 64 : 108;
        x.fillStyle = '#f2b632'; x.fillRect(right - w, y + 9, w, 32);
        text(r.max, right - w / 2, y + 34, { size: 26, w: 'head', align: 'center' });
      }
      x.fillStyle = '#e3e5e9'; if (i < 6) x.fillRect(left, y + 48, 460, 1);
    });
  });

  text('* bonus point   F fell   R retired   X excluded', W / 2, 1006, { size: 22, color: MUTED, align: 'center' });
  x.translate(0, 36); // everything below sits under that key

  // One bar per gate, as long as the points it scored, split into 1sts, 2nds and 3rds.
  // The number in each block is how many of that finish there were.
  text('Points from each gate', 60, 1052, { size: 36, w: 'head' });
  const PLACES = [['1sts', '#f2b632', 3], ['2nds', '#b4bac3', 2], ['3rds', '#c9854d', 1]];
  PLACES.forEach(([name, color], k) => { const px = 560 + k * 130; x.fillStyle = color; x.fillRect(px, 1028, 26, 26); text(name, px + 36, 1050, { size: 26 }); });
  const gates = gateStats(m), perPoint = 740 / Math.max(1, ...gates.map((q) => q.points));
  gates.forEach((q, i) => {
    const y = 1076 + i * 50;
    let px = 160;
    text(`Gate ${q.gate}`, 60, y + 29, { size: 26 });
    PLACES.forEach(([, color, each], k) => {
      const n = q.places[k], w = n * each * perPoint;
      if (!n) return;
      x.fillStyle = color; x.fillRect(px, y, w - 3, 40);
      text(`${n}`, px + (w - 3) / 2, y + 29, { size: 26, w: 600, align: 'center' });
      px += w;
    });
    text(`${q.points} pts`, 1020, y + 32, { size: 36, w: 'head', align: 'right' });
  });

  // Lead after each heat: bars up for home, down for away.
  const base = 1490, span = 960 / 15;
  const leads = [...Array(15)].map((_, i) => { const q = scoreAfter(m, i + 1); return isComplete(m, i + 1) ? q.h - q.a : null; });
  const unit = 76 / Math.max(6, ...leads.map((l) => Math.abs(l || 0)));
  text('Lead after each heat', 60, 1340, { size: 36, w: 'head' });
  [[m.home, team.h, 560], [m.away, team.a, 800]].forEach(([name, color, left]) => {
    x.fillStyle = color; x.fillRect(left, 1318, 26, 26);
    text(name, left + 38, 1340, { size: 26, max: 180 });
  });
  leads.forEach((l, i) => {
    const cx = 60 + span * i + span / 2;
    text(`${i + 1}`, cx, 1622, { size: 22, color: MUTED, align: 'center' });
    if (l === null) return;
    x.fillStyle = l >= 0 ? team.h : team.a;
    if (l) x.fillRect(cx - 21, l > 0 ? base - l * unit : base, 42, Math.abs(l) * unit);
    text(`${Math.abs(l)}`, cx, l >= 0 ? base - l * unit - 8 : base - l * unit + 24, { size: 22, w: 600, align: 'center' });
  });
  x.fillStyle = INK; x.fillRect(60, base - 1, 960, 2);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}

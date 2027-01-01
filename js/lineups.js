// Reads line-ups from teams.txt, from pasted text, or from text copied out of the green sheet PDF.
const KNOWN = ['Belle Vue', 'Ipswich', "King's Lynn", 'Leicester', 'Northampton', 'Sheffield'];
const key = (s) => s.toLowerCase().replace(/[^a-z]/g, '');

export function parseLineups(text) {
  const src = text.replace(/\r/g, '').replace(/[’‘`]/g, "'").replace(/[\u00a0\t]/g, ' ')
    .split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
  const marks = [];
  // Team names we know, wherever they appear (the PDF prints two teams side by side).
  for (const t of KNOWN) {
    const re = new RegExp(`(^|[^A-Za-z])(${t.replace("'", "'?").replace(' ', '\\s+')})(?![A-Za-z])`, 'gi');
    for (const x of src.matchAll(re)) marks.push({ at: x.index + x[1].length, team: t });
  }
  // Any other line of plain words that is followed by rider 1 is a new team.
  for (const x of src.matchAll(/^ *([A-Za-z][A-Za-z' -]+?) *\n\s*(?=1[ .):\n])/gm)) {
    if (!KNOWN.some((t) => key(x[1]).includes(key(t)))) marks.push({ at: x.index, team: x[1].trim() });
  }
  const rider = /(?<![^\s])(RS|[1-7])[.):]?\s+([A-Za-zÀ-ž][A-Za-zÀ-ž'.\- ]*?)(?:,?\s+(\d{1,2}\.\d{1,2})(?!\S)|,? +(\d{1,2}) *(?=\n|$)| *(?=\n|$))/g;
  for (const x of src.matchAll(rider)) {
    const name = x[2].replace(/\s+\*?\s*(R-ass|ass|conv|new|ocma)$/i, '').replace(/\s+/g, ' ').trim();
    marks.push({ at: x.index, no: x[1] === 'RS' ? 7 : +x[1], rs: x[1] === 'RS', name, avg: x[3] || x[4] ? +(x[3] || x[4]) : null });
  }
  marks.sort((a, b) => a.at - b.at);
  const found = {};
  let group = [], lastWasTeam = false;
  for (const k of marks) {
    if (k.team) {
      group = lastWasTeam ? [...group, k.team] : [k.team];
      found[k.team] ||= {};
      lastWasTeam = true;
      continue;
    }
    lastWasTeam = false;
    const t = group.find((g) => !found[g][k.no]);
    if (t) found[t][k.no] = { name: k.name, avg: k.avg, rs: k.rs };
  }
  for (const t of Object.keys(found)) if (!Object.keys(found[t]).length) delete found[t];
  return found; // { team: { 1: rider, ... 7: rider } }, perhaps with some numbers missing
}

export const sourceLabel = (text) => (text.match(/^#\s*(.+)$/m) || [])[1] || '';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const full = (r) => r && [1, 2, 3, 4, 5, 6, 7].every((n) => r[n]);

// Shared line-ups with this phone's pasted changes on top. A pasted team stops applying
// once the shared file has a newer version of that same team.
export function mergeLineups(shared, local) {
  const out = {};
  for (const [t, r] of Object.entries(shared)) if (full(r)) out[t] = { riders: r, local: false };
  for (const [t, l] of Object.entries(local)) {
    if (same(l.base, shared[t] || null)) out[t] = { riders: l.riders, local: true };
  }
  return out;
}

// What a paste would do, team by team, before anything is saved.
export function previewPaste(text, current) {
  return Object.entries(parseLineups(text)).map(([team, got]) => {
    const now = current[team]?.riders, riders = { ...(now || {}), ...got };
    const changes = [1, 2, 3, 4, 5, 6, 7].filter((n) => got[n] && !same(got[n], now?.[n]))
      .map((n) => ({ no: n, from: now?.[n] || null, to: got[n] }));
    return { team, riders, changes, count: Object.keys(got).length, ok: !!full(riders) };
  });
}

export const toText = (current) => Object.entries(current).map(([t, { riders }]) =>
  [t, ...[1, 2, 3, 4, 5, 6, 7].map((n) => `${riders[n].rs ? 'RS' : n} ${riders[n].name}${riders[n].avg != null ? ' ' + riders[n].avg.toFixed(2) : ''}`)].join('\n')).join('\n\n') + '\n';

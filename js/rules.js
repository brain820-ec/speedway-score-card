// Scoring rules for a British Premiership meeting. No page code in here, so it can be tested alone.
// Slots: 0 and 1 are the home riders (red, blue), 2 and 3 the away riders (white, yellow).

// Programme numbers and gates when the home team has gates 1 and 3 in heat 1.
// Taken from the official referee score cards. If home has 2 and 4, every gate flips.
const TABLE = {
  1: [[1, 2, 1, 2], [3, 1, 4, 2]],
  2: [[6, 7, 6, 7], [2, 4, 1, 3]],
  3: [[3, 4, 3, 4], [3, 1, 2, 4]],
  4: [[5, 7, 5, 7], [3, 1, 4, 2]],
  5: [[3, 4, 1, 2], [2, 4, 3, 1]],
  6: [[1, 2, 5, 6], [1, 3, 2, 4]],
  7: [[5, 6, 3, 4], [2, 4, 1, 3]],
  8: [[2, 7, 2, 7], [4, 2, 3, 1]],
  9: [[3, 4, 5, 6], [4, 2, 1, 3]],
  10: [[1, 2, 3, 4], [4, 2, 3, 1]],
  11: [[5, 6, 1, 2], [1, 3, 2, 4]],
  12: [[3, 7, 3, 6], [1, 3, 4, 2]],
  13: [[1, 5, 1, 5], [2, 4, 1, 3]],
  14: [[4, 6, 4, 7], [3, 1, 2, 4]],
};
const FLIP = { 1: 2, 2: 1, 3: 4, 4: 3 };
export const SUPER = 16; // the Super Heat is stored as heat 16
export const OUT = { F: 'Fell', R: 'Retired', X: 'Excluded' };
export const SUBS = {
  TS: 'Tactical substitute',
  RS: 'Reserve switch',
  IR: 'Injury replacement',
  SO: 'Start offence',
};
export const sideOf = (slot) => (slot < 2 ? 'h' : 'a');
export const other = (side) => (side === 'h' ? 'a' : 'h');

export function newMeeting({ home, away, riders, homeGates, date, leg1 }) {
  return { v: 1, home, away, riders, homeGates, date, leg1: leg1 || null, heats: {}, cur: 1 };
}

export const heatData = (m, n) =>
  ({ order: [], out: {}, subs: {}, picks: [null, null, null, null], homeGates: null, ...(m.heats[n] || {}) });

// The four starters of a heat: who was programmed, who is riding, and from which gate.
export function starters(m, n) {
  const d = heatData(m, n);
  if (n >= 15) {
    const g = d.homeGates === '24' ? [2, 4, 1, 3] : [1, 3, 2, 4];
    return [0, 1, 2, 3].map((s) => ({ slot: s, side: sideOf(s), gate: g[s], no: d.picks[s], programmed: d.picks[s], sub: null }));
  }
  const [nos, gates] = TABLE[n];
  return nos.map((no, s) => ({
    slot: s, side: sideOf(s), gate: m.homeGates === '24' ? FLIP[gates[s]] : gates[s],
    programmed: no, no: d.subs[s]?.no ?? no, sub: d.subs[s]?.type ?? null,
  }));
}

export const isReady = (m, n) => n < 15 || (heatData(m, n).homeGates !== null && heatData(m, n).picks.every((p) => p !== null));
export function isComplete(m, n) {
  const d = heatData(m, n);
  return isReady(m, n) && d.order.length + Object.keys(d.out).length === 4;
}

export function heatResult(m, n) {
  const d = heatData(m, n);
  const scale = n === SUPER ? [4, 3, 2, 0] : [3, 2, 1, 0];
  const res = starters(m, n).map((r) => {
    const pos = d.order.indexOf(r.slot);
    const points = pos >= 0 ? scale[pos] : 0;
    // Bonus point: 2nd or 3rd, straight behind a team-mate.
    const ahead = pos > 0 ? d.order[pos - 1] : null;
    const bonus = n !== SUPER && (pos === 1 || pos === 2) && sideOf(ahead) === r.side ? 1 : 0;
    return { ...r, pos, out: d.out[r.slot] || null, points, bonus };
  });
  const sum = (side) => res.filter((r) => r.side === side).reduce((t, r) => t + r.points, 0);
  return { riders: res, h: sum('h'), a: sum('a') };
}

// Match score up to and including a heat. The Super Heat is a decider and never changes this.
export function scoreAfter(m, upTo = 15) {
  let h = 0, a = 0;
  for (let n = 1; n <= Math.min(upTo, 15); n++) { const r = heatResult(m, n); h += r.h; a += r.a; }
  return { h, a };
}

export function mark(r) {
  if (r.out) return r.out;
  if (r.pos < 0) return '';
  return `${r.points}${r.bonus ? '*' : ''}`;
}

// A maximum is a win in every ride. A paid maximum also allows 2nds right behind a team-mate.
// It takes at least four rides, and is only known once all 15 heats are done.
function maximum(m, rides) {
  if (rides.length < 4 || !rides.every((r) => r.points === 3 || (r.points === 2 && r.bonus))) return '';
  for (let n = 1; n <= 15; n++) if (!isComplete(m, n)) return '';
  return rides.every((r) => r.points === 3) ? 'Max' : 'Paid max';
}

export function riderTotals(m, side) {
  return m.riders[side].map((rider, i) => {
    const rides = [];
    for (let n = 1; n <= 15; n++) {
      for (const r of heatResult(m, n).riders) {
        if (r.side === side && r.no === i + 1 && (r.pos >= 0 || r.out)) rides.push({ heat: n, ...r, mark: mark(r) });
      }
    }
    return {
      ...rider, no: i + 1, rides, max: maximum(m, rides),
      points: rides.reduce((t, r) => t + r.points, 0), bonus: rides.reduce((t, r) => t + r.bonus, 0),
    };
  });
}

// Both legs added together, or null when there is no first leg score. leg1 is kept as this
// meeting's home and away teams, whichever of them was at home in the first leg.
export function aggregate(m, upTo = 15) {
  if (m.leg1?.h == null || m.leg1?.a == null) return null;
  const s = scoreAfter(m, upTo);
  return { h: s.h + m.leg1.h, a: s.a + m.leg1.a };
}

// How each starting gate has done in heats 1 to 15.
export function gateStats(m) {
  const g = [1, 2, 3, 4].map((gate) => ({ gate, rides: 0, places: [0, 0, 0, 0], points: 0 }));
  for (let n = 1; n <= 15; n++) {
    if (!isComplete(m, n)) continue;
    for (const r of heatResult(m, n).riders) {
      const x = g[r.gate - 1];
      x.rides++; x.points += r.points;
      if (r.pos >= 0) x.places[r.pos]++;
    }
  }
  return g;
}

// Rides a rider is down for in heats 1 to 15, whether or not they have happened yet.
function booked(m, side, no) {
  let c = 0;
  for (let n = 1; n <= 15; n++) c += starters(m, n).filter((r) => r.side === side && r.no === no).length;
  return c;
}
const ridden = (m, side, no) => riderTotals(m, side)[no - 1].rides.length;

// Warnings for a heat as it stands. They never block anything.
export function warnings(m, n) {
  const out = [], rs = starters(m, n);
  const name = (side, no) => m.riders[side][no - 1]?.name;
  const team = (side) => (side === 'h' ? m.home : m.away);
  for (const side of ['h', 'a']) {
    const mine = rs.filter((r) => r.side === side);
    if (mine[0].no !== null && mine[0].no === mine[1].no) out.push(`${name(side, mine[0].no)} is in this heat twice.`);
    for (const r of mine) {
      if (!r.sub) continue;
      const who = name(side, r.no);
      if (r.sub === 'TS') {
        if (n < 5) out.push('A tactical substitute is only allowed in heats 5 to 14.');
        const s = scoreAfter(m, n - 1), behind = s[other(side)] - s[side];
        if (behind < 6) out.push(`${team(side)} must be 6 or more points behind to use a tactical substitute.`);
        let used = 0;
        for (let k = 1; k <= 14; k++) used += starters(m, k).filter((x) => x.side === side && x.sub === 'TS').length;
        if (used > 1) out.push(`${team(side)} can only use one tactical substitute in a meeting.`);
      }
      if ((r.sub === 'RS' || r.sub === 'SO') && r.no < 6) out.push(`${who} is not a reserve. Only numbers 6 and 7 can come in this way.`);
      if (r.sub === 'IR') {
        const inj = m.riders[side][r.programmed - 1], rep = m.riders[side][r.no - 1];
        if (r.programmed > 5) out.push('Injury replacement is only for a top five rider.');
        else if (inj.avg != null && rep.avg != null && rep.avg >= inj.avg) out.push(`${who} needs a lower average than ${inj.name} to replace them.`);
        if (ridden(m, side, r.programmed) >= 3) out.push(`${inj.name} has already had three rides, so cannot be replaced for injury.`);
      }
    }
    for (const r of mine) {
      if (r.no >= 6 && n <= 15 && booked(m, side, r.no) > 7) out.push(`${name(side, r.no)} would have more than seven rides.`);
    }
    if (n === 15) {
      const low = m.riders[side].filter((_, i) => ridden(m, side, i + 1) < 3).map((r) => r.name);
      if (low.length && isComplete(m, 14)) out.push(`${team(side)}: fewer than three rides before heat 15 for ${low.join(', ')}.`);
    }
  }
  return [...new Set(out)];
}

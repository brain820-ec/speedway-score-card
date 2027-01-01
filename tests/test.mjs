import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as R from '../js/rules.js';
import * as L from '../js/lineups.js';
import { teamColours } from '../js/teamlook.js';

const names = (s) => s.split(',').map((name) => ({ name, avg: null }));
// Each heat: points for home slot 0, 1 and away slot 2, 3, read from the referee score cards.
const NOR = ['0123', '2301', '1023', '1230', '2310', '0231', '0123', '2130', '3120', '3021', '0123', '2130', '1203', '3021', '3021'];
const LEI = ['F123', '23F1', '2130', '1230', '3201', '2130', '2130', '3120', '2130', '3210', '3210', '1032', '1203', '2130', '2103'];
function play(m, cards) {
  cards.forEach((c, i) => {
    const order = [], out = {};
    for (const p of '3210') { const s = c.indexOf(p); if (s >= 0) order.push(s); }
    [...c].forEach((x, s) => { if (x === 'F') out[s] = 'X'; });
    m.heats[i + 1] = { ...m.heats[i + 1], order, out };
  });
  return m;
}
const meeting = (home, away, homeGates) => R.newMeeting({ home: 'H', away: 'A', homeGates, riders: { h: names(home), a: names(away) } });
const line = (m, s) => R.riderTotals(m, s).map((r) => r.points + (r.bonus ? `+${r.bonus}` : '')).join(' ');

test('Northampton 41 Ipswich 49, 30 April 2026', () => {
  const m = meeting('Lidsey,Batchelor,Zagar,Howarth,Klindt,Thomson,Harrison', 'Brennan,King,Lawson,Nicholls,Musielak,H-Bangs,Edwards', '13');
  m.heats[15] = { homeGates: '13', picks: [1, 3, 5, 3] };
  play(m, NOR);
  assert.deepEqual(R.scoreAfter(m), { h: 41, a: 49 });
  assert.equal(line(m, 'h'), '7+1 5 8+1 7 3+1 4+1 7+2');
  assert.equal(line(m, 'a'), '5+2 9 10+3 9+1 13 1 2+1');
});

test('Leicester 50 Belle Vue 40, 6 April 2026, with a tactical substitute', () => {
  const m = meeting('Douglas,D Thompson,Morris,Howarth,Masters,Kemp,J Thompson', 'Brennan,Jeppesen,Kildemand,Cook,Bewley,Zischke,Cairns', '24');
  m.heats[12] = { subs: { 3: { no: 5, type: 'TS' } } };
  m.heats[15] = { homeGates: '13', picks: [4, 5, 3, 5] };
  play(m, LEI);
  assert.deepEqual(R.scoreAfter(m), { h: 50, a: 40 });
  assert.equal(line(m, 'h'), '6+1 7+2 8 8+3 9+2 6+4 6');
  assert.equal(R.aggregate(m), null);
  assert.deepEqual(R.riderTotals(m, 'a').map((r) => r.max), ['', '', '', '', 'Paid max', '', '']); // Bewley 3 3 3 2* 3 3
  m.heats[15].order = []; assert.equal(R.riderTotals(m, 'a')[4].max, ''); // not until the meeting is over
  play(m, LEI);
  m.leg1 = { h: 33, a: 57 }; // Belle Vue won the first leg 57-33
  assert.deepEqual(R.aggregate(m), { h: 83, a: 97 }); // as printed on the referee's score card
  const g = R.gateStats(m);
  assert.equal(g.reduce((t, x) => t + x.points, 0), 90);
  assert.deepEqual(g.map((x) => x.rides), [15, 15, 15, 15]);
  assert.equal(g.reduce((t, x) => t + x.places[0], 0), 15);
  for (const x of g) assert.equal(x.places[0] * 3 + x.places[1] * 2 + x.places[2], x.points); // the summary picture relies on this
  assert.deepEqual(R.warnings(m, 12), []);
  assert.deepEqual(R.starters(m, 1).map((r) => r.gate), [4, 2, 3, 1]);
  assert.deepEqual(R.starters(m, 14).map((r) => r.gate), [4, 2, 1, 3]);
});

test('a maximum is all wins, and needs every ride', () => {
  const m = meeting('1,2,3,4,5,6,7', '1,2,3,4,5,6,7', '13');
  m.heats[15] = { homeGates: '13', picks: [1, 3, 5, 3] };
  // Heat by heat, the home rider given here wins: number 1 rides in heats 1, 6, 10, 13 and 15.
  const slot = (n, no) => R.starters(m, n).find((r) => r.side === 'h' && r.no === no)?.slot;
  for (let n = 1; n <= 15; n++) {
    const first = slot(n, 1) ?? 0;
    m.heats[n] = { ...m.heats[n], order: [first, ...[2, 3, 0, 1].filter((s) => s !== first)], out: {} };
  }
  assert.equal(R.riderTotals(m, 'h')[0].max, 'Max');
  m.heats[13] = { order: [2, slot(13, 1), 3, slot(13, 5)], out: {} }; // 2nd behind an opponent: no bonus
  assert.equal(R.riderTotals(m, 'h')[0].max, '');
});

test('every heat uses each gate once and every rider has four programmed rides', () => {
  const m = meeting('1,2,3,4,5,6,7', '1,2,3,4,5,6,7', '13'), c = {};
  for (let n = 1; n <= 14; n++) {
    const s = R.starters(m, n);
    assert.deepEqual(s.map((r) => r.gate).sort(), [1, 2, 3, 4]);
    s.forEach((r) => { c[r.side + r.no] = (c[r.side + r.no] || 0) + 1; });
  }
  assert.deepEqual([...new Set(Object.values(c))], [4]);
});

test('Super Heat and warnings', () => {
  const m = meeting('1,2,3,4,5,6,7', '1,2,3,4,5,6,7', '13');
  m.heats[16] = { homeGates: '13', picks: [1, 2, 1, 2], order: [0, 2, 3, 1] };
  assert.deepEqual([R.heatResult(m, 16).h, R.heatResult(m, 16).a], [4, 5]);
  assert.equal(R.scoreAfter(m, 16).a, 0);
  m.heats[3] = { subs: { 0: { no: 1, type: 'TS' } } };
  assert.equal(R.warnings(m, 3).length, 2);
  m.heats[4] = { subs: { 0: { no: 4, type: 'RS' } } };
  assert.match(R.warnings(m, 4).join(), /not a reserve/);
});

test('teams.txt is complete and survives a round trip', () => {
  const t = L.parseLineups(readFileSync(new URL('../teams.txt', import.meta.url), 'utf8'));
  const cur = L.mergeLineups(t, {});
  assert.equal(Object.keys(cur).length, 6);
  assert.deepEqual(L.parseLineups(L.toText(cur)), t);
});

test('pasting one team, part of a team, a new team, and PDF text', () => {
  const shared = L.parseLineups(readFileSync(new URL('../teams.txt', import.meta.url), 'utf8'));
  const cur = L.mergeLineups(shared, {});
  const [p, ...rest] = L.previewPaste('kings lynn\n3. Jo Bloggs 5.50\n', cur);
  assert.equal(rest.length, 0);
  assert.deepEqual([p.team, p.ok, p.changes.length], ["King's Lynn", true, 1]);
  const n = L.previewPaste('Oxford\n1 A B 5.00\n2 C D\n3 E F 4\n', cur);
  assert.deepEqual([n[0].team, n[0].ok, n[0].count], ['Oxford', false, 3]);
  assert.deepEqual(n[0].riders[3], { name: 'E F', avg: 4, rs: false });
  const pdf = `     Belle Vue   A      B 5%    C      D 5%          Ipswich      A     B 5%    C      D 5%
 1   Brady Kurtz    9.22    9.68   0.00       1      Tobiasz Musielak   8.08    8.48   0.00
 2   Jason Doyle    8.62    9.05   0.00       2      Danny King         7.35    7.72   0.00
     42.19  0.00     36.93 0.00
RS William Cairns  3.77   3.77       RS Jason Edwards   4.00
OG Dan Bewley  8.78      OG Philip Hellstrom-Bangs     ass    4.50`;
  const g = L.parseLineups(pdf);
  assert.equal(g['Belle Vue'][7].name, 'William Cairns');
  assert.equal(g.Ipswich[2].avg, 7.35);
  const local = { Ipswich: { riders: { ...shared.Ipswich, 1: { name: 'X', avg: 1, rs: false } }, base: shared.Ipswich } };
  assert.equal(L.mergeLineups(shared, local).Ipswich.riders[1].name, 'X');
  const newer = { ...shared, Ipswich: { ...shared.Ipswich, 2: { name: 'Y', avg: 2, rs: false } } };
  assert.equal(L.mergeLineups(newer, local).Ipswich.riders[1].name, 'Tobiasz Musielak');
});

test('team colours: main at home, second for the away team when they clash', () => {
  const red = '#d02b24', yellow = '#f2e205', navy = '#1a2b7c', orange = '#f07f23', gold = '#f2b632', blue = '#1b75bc';
  const is = (h, a, ch, ca) => assert.deepEqual(teamColours(h, a), { h: ch, a: ca }, `${h} v ${a}`);
  is('Leicester', 'Northampton', red, navy);
  is('Belle Vue', 'Leicester', red, yellow);
  is('Northampton', 'Sheffield', navy, gold);
  is('Sheffield', 'Ipswich', gold, blue); // navy clashes with both Ipswich colours
  is('Ipswich', 'Northampton', blue, orange);
  for (const h of ['Leicester', 'Belle Vue', 'New one']) for (const a of ['Sheffield', 'Ipswich', "King's Lynn", 'New two']) {
    const c = teamColours(h, a); assert.notEqual(c.h, c.a);
  }
});

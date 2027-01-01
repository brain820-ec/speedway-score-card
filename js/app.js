import * as R from './rules.js';
import { parseLineups, sourceLabel, mergeLineups, previewPaste, toText } from './lineups.js';
import { drawSummary, resultLine } from './summary.js';
import { logoFor, teamColours, shade, textOn } from './teamlook.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('ssc.' + k)) ?? d; } catch { return d; } };
const save = (k, v) => {
  try { localStorage.setItem('ssc.' + k, JSON.stringify(v)); } catch { toast('This phone could not save. Check its storage.'); }
};
const COLOURS = ['Red', 'Blue', 'White', 'Yellow'];
const PLACE = ['1st', '2nd', '3rd', '4th'];
const avg = (v) => (v == null ? '' : v.toFixed(2));
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

let meeting = load('meeting', null), draft = load('draft', null);
let sharedText = load('shared', ''), local = load('local', {});
let view = 'heats', undo = [], setupSide = 'h', paste = '', sheetState = null, editing = false, lineups = false;
const shared = () => parseLineups(sharedText);
const teams = () => mergeLineups(shared(), local);

function toast(t) {
  const el = $('#toast'); el.textContent = t; el.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600);
}
function change(fn) {
  undo.push(JSON.stringify(meeting)); if (undo.length > 60) undo.shift();
  fn(meeting); save('meeting', meeting); render();
}
const editHeat = (fn) => change((m) => { const d = R.heatData(m, m.cur); fn(d); m.heats[m.cur] = d; });
const teamName = (side) => (side === 'h' ? meeting.home : meeting.away);
const rider = (side, no) => meeting.riders[side][no - 1];
const heatName = (n) => (n === R.SUPER ? 'Super Heat' : `Heat ${n}`);
const seg = (act, opts, on) => `<div class="two">${opts.map(([v, t]) => `<button type="button" class="btn" data-act="${act}" data-v="${v}" aria-pressed="${v === on}">${esc(t)}</button>`).join('')}</div>`;
const warnBox = (w) => (w.length ? `<div class="warn" role="status">${w.map((t) => `<p>${esc(t)}</p>`).join('')}</div>` : '');
const logo = (t) => { const f = logoFor(t); return f ? `<img class="logo" src="${f}" alt="">` : ''; };
const menuButton = '<button type="button" class="menu" data-act="menu" aria-haspopup="dialog">Menu</button>';
const APP_VERSION = '1.3.0'; // shown on the new meeting screen and in the menu
const versionLine = `<p class="small muted version">Version ${APP_VERSION}</p>`;
const isDark = () => document.documentElement.dataset.theme === 'dark';
const opt = (v, t, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(t)}</option>`;

/* ---------- Set up a meeting ---------- */
function teamRiders(name) {
  const r = teams()[name]?.riders;
  return r ? [1, 2, 3, 4, 5, 6, 7].map((n) => ({ ...r[n], team: name })) : [];
}
function freshDraft() {
  const t = Object.keys(teams());
  if (t.length < 2) return null;
  return { home: t[0], away: t[1], riders: { h: teamRiders(t[0]), a: teamRiders(t[1]) }, homeGates: null, date: today(), leg1: null };
}
function setupWarnings(d) {
  return ['h', 'a'].flatMap((s) => {
    const r = d.riders[s], top = Math.max(...r.map((x) => x.avg ?? 0)), out = [];
    const t = s === 'h' ? d.home : d.away;
    if (r[0].avg != null && r[0].avg < top) out.push(`${t}: number 1 should be the rider with the highest average.`);
    if (new Set(r.map((x) => x.name)).size < 7) out.push(`${t}: the same rider is listed twice.`);
    return out;
  });
}
function setupView() {
  if (!draft) draft = freshDraft();
  if (!draft) return '<main><h1>New meeting</h1><p>No line-ups on this phone yet.</p><button type="button" class="btn main" data-act="lineups">Add line-ups</button></main>';
  const names = Object.keys(teams()), d = draft, list = d.riders[setupSide];
  const pick = (side, label, v) => `<label>${label}<select data-change="team" data-side="${side}"${editing ? ' disabled' : ''}>${[...new Set([...names, v])].map((t) => opt(t, t, t === v)).join('')}</select></label>`;
  return `<main style="padding-top: calc(18px + env(safe-area-inset-top))">
<div class="source">${editing ? '' : '<img class="app-logo" src="icons/logo-192.png" alt="Speedway score card">'}<h1>${editing ? 'Edit meeting' : 'New meeting'}</h1>${editing ? '' : menuButton}</div>
<div class="two">${pick('h', 'Home', d.home)}${pick('a', 'Away', d.away)}</div>
<label>Date<input type="date" data-change="date" value="${esc(d.date)}"></label>
${d.home === d.away ? warnBox(['Choose two different teams.']) : ''}
${legView(d)}
<section class="stack"><h2>Riders</h2>
${editing ? '' : `<div class="source"><span class="small muted">${esc(sourceLabel(sharedText))}</span><button type="button" class="link" data-act="lineups">Update line-ups</button></div>`}
${seg('side', [['h', d.home], ['a', d.away]], setupSide)}
<ol class="list">${list.map((r, i) => `<li><span class="no">${i + 1}</span><span class="grow">${esc(r.name)}${r.rs ? ' <span class="muted small">rising star</span>' : ''}${r.team !== (setupSide === 'h' ? d.home : d.away) ? ' <span class="muted small">guest</span>' : ''}</span><span class="small muted">${avg(r.avg)}</span><button type="button" class="link" data-act="rider" data-i="${i}" aria-label="Change number ${i + 1}, ${esc(r.name)}">Change</button></li>`).join('')}</ol>
${warnBox(setupWarnings(d))}</section>
<section class="stack"><h2>Home gates in heat 1</h2>${seg('h1gates', [['13', '1 and 3'], ['24', '2 and 4']], d.homeGates)}
<p class="small muted">This sets every gate for heats 1 to 14. Heat 15 is chosen later.</p></section>
<button type="button" class="btn main" data-act="start"${canStart(d) ? '' : ' disabled'}>${editing ? 'Save changes' : 'Start meeting'}</button>
${editing ? '<button type="button" class="btn" data-act="cancelEdit">Cancel</button>' : versionLine}
</main>`;
}
function legView(d) {
  const box = (s, t) => `<label>${esc(t)}<input inputmode="numeric" maxlength="2" data-input="leg" data-side="${s}" value="${d.leg1?.[s] ?? ''}"></label>`;
  return `<section class="stack"><h2>Is this the second leg?</h2>${seg('leg', [['n', 'No'], ['y', 'Yes']], d.leg1 ? 'y' : 'n')}
${d.leg1 ? `<p class="small muted">First leg score</p><div class="two">${box('h', d.home)}${box('a', d.away)}</div><p class="small muted">Enter both scores to track the aggregate.</p>` : ''}</section>`;
}
const canStart = (d) => d.homeGates && d.home !== d.away && (!d.leg1 || (d.leg1.h != null && d.leg1.a != null));
function riderSheet(i) {
  const own = setupSide === 'h' ? draft.home : draft.away, now = draft.riders[setupSide];
  const others = Object.keys(teams()).filter((t) => t !== own);
  const squad = [...now, ...teamRiders(own).filter((r) => !now.some((x) => x.name === r.name))];
  openSheet(`<h2>Number ${i + 1}</h2>
<label>Choose a rider<select name="r">${squad.map((r) => opt(JSON.stringify(r), `${r.name} ${avg(r.avg)}`, r.name === now[i].name)).join('')}
${others.map((t) => `<optgroup label="Guest from ${esc(t)}">${teamRiders(t).map((r) => opt(JSON.stringify(r), `${r.name} ${avg(r.avg)}`)).join('')}</optgroup>`).join('')}</select></label>
<p class="small muted">Picking someone already in the team swaps their two numbers.</p>
<div class="two"><label>Or type a name<input name="name" autocomplete="off"></label><label>Average, if known<input name="avg" inputmode="decimal" autocomplete="off"></label></div>`,
  'Use this rider', (f) => {
    const typed = f.get('name').trim(), a = parseFloat(f.get('avg'));
    const r = typed ? { name: typed, avg: Number.isFinite(a) ? a : null, rs: false, team: '' } : JSON.parse(f.get('r'));
    const at = now.findIndex((x) => x.name === r.name);
    if (at >= 0) now[at] = now[i];
    now[i] = r; saveDraft();
  });
}
const saveDraft = () => { if (!editing) save('draft', draft); render(); };

/* ---------- Heats ---------- */
function header(title, sub) {
  const s = R.scoreAfter(meeting), g = R.aggregate(meeting);
  return `<header class="top"><div class="row"><h1>${title}</h1><span class="small muted">${esc(sub)}</span>${menuButton}</div>
<div class="score"><span class="team h">${logo(meeting.home)}${esc(meeting.home)}</span><div><b aria-label="${s.h} to ${s.a}"><i class="h">${s.h}</i><i class="a">${s.a}</i></b>${g ? `<span class="agg">Aggregate ${g.h} – ${g.a}</span>` : ''}</div><span class="team a">${logo(meeting.away)}${esc(meeting.away)}</span></div></header>`;
}
function heatsView() {
  const m = meeting, n = m.cur, d = R.heatData(m, n), last = m.heats[R.SUPER] ? R.SUPER : 15;
  const strip = `<div class="strip" role="group" aria-label="Choose a heat">${[...Array(last)].map((_, i) => `<button type="button" data-act="go" data-v="${i + 1}" class="${R.isComplete(m, i + 1) ? 'done' : ''}" aria-current="${i + 1 === n}" aria-label="${heatName(i + 1)}${R.isComplete(m, i + 1) ? ', done' : ''}">${i + 1 === R.SUPER ? 'SH' : i + 1}</button>`).join('')}</div>`;
  const body = n >= 15 && !d.started ? nominate(n, d) : score(n, d);
  const r = R.heatResult(m, n);
  return header(heatName(n), n <= 15 && R.isComplete(m, n) ? `This heat ${r.h}–${r.a}` : n === R.SUPER ? 'Points 4, 3, 2, 0' : '') + strip + `<main>${body}</main>`;
}
function nominate(n, d) {
  const gates = d.homeGates === '24' ? [2, 4, 1, 3] : [1, 3, 2, 4];
  const row = (s) => {
    const side = R.sideOf(s), tot = R.riderTotals(meeting, side);
    return `<div class="nomination"><span style="flex:none;width:54px;white-space:nowrap">${d.homeGates ? `Gate ${gates[s]}` : ''}</span><span class="hel s${s}">${COLOURS[s]}</span><select data-change="pickRider" data-slot="${s}" aria-label="${COLOURS[s]}, ${esc(teamName(side))}">${opt('', 'Choose rider', d.picks[s] === null)}${tot.map((r) => opt(r.no, `${r.no} ${shortName(side, r.no)} (${r.points} pts)`, d.picks[s] === r.no)).join('')}</select></div>`;
  };
  const block = (side, slots) => `<section class="stack"><h2>${esc(teamName(side))}</h2>${slots.map(row).join('')}</section>`;
  return `<section class="stack"><h2>Home gates</h2>${seg('gates15', [['13', '1 and 3'], ['24', '2 and 4']], d.homeGates)}</section>
${block('h', [0, 1])}${block('a', [2, 3])}
${warnBox(R.warnings(meeting, n))}
<button type="button" class="btn main" data-act="startHeat"${R.isReady(meeting, n) ? '' : ' disabled'}>Start ${n === R.SUPER ? 'Super Heat' : 'heat 15'}</button>
${n === R.SUPER ? '<button type="button" class="btn" data-act="dropSuper">Remove Super Heat</button>' : ''}`;
}
function score(n, d) {
  const res = R.heatResult(meeting, n).riders.slice().sort((a, b) => a.gate - b.gate), done = R.isComplete(meeting, n);
  const rows = res.map((r) => {
    const set = r.pos >= 0 || r.out, p = rider(r.side, r.no);
    const note = r.sub ? `${R.SUBS[r.sub]} for ${rider(r.side, r.programmed).name}` : '';
    const before = R.riderTotals(meeting, r.side)[r.no - 1].rides.filter((q) => q.heat < n), pts = before.reduce((t, q) => t + q.points, 0);
    return `<div class="rider"><button type="button" class="pick ${r.side}${set ? ' set' : ''}" data-act="finish" data-slot="${r.slot}">
<span class="gate s${r.slot}">Gate ${r.gate}<span class="hel">${COLOURS[r.slot]}</span></span>
<span class="who"><b>${esc(p.name)}</b><span class="sr">${esc(teamName(r.side))}</span><span class="so-far">${before.length ? `${before.map((q) => `<i>${q.mark}</i>`).join('')}<span class="sr">so far,</span><span class="sum">= ${pts}</span>` : 'No rides yet'}</span>${note ? `<span class="small">${esc(note)}</span>` : ''}</span>
<span class="res"><b>${r.out ? r.out : r.pos >= 0 ? PLACE[r.pos] : 'Tap'}</b><span class="small muted">${r.out ? R.OUT[r.out] : r.pos >= 0 ? `${r.points}${r.bonus ? '+1' : ''} pts` : ''}</span></span></button>
<button type="button" class="out" data-act="out" data-slot="${r.slot}" aria-label="${r.out ? 'Put back' : 'Out:'} ${esc(p.name)}">${r.out ? 'Undo' : 'Out'}</button></div>`;
  }).join('');
  let next = '';
  if (n < 15) next = `<button type="button" class="btn main" data-act="go" data-v="${n + 1}"${done ? '' : ' disabled'}>Go to heat ${n + 1}</button>`;
  else {
    next = `<button type="button" class="btn main" data-act="tab" data-v="card"${done ? '' : ' disabled'}>See the score card</button>`;
    if (n === 15 && done && !meeting.heats[R.SUPER]) {
      const g = R.aggregate(meeting), level = g && g.h === g.a;
      next += `<button type="button" class="btn" data-act="addSuper">Add a Super Heat</button><p class="small muted">${level ? 'The aggregate is level, so a Super Heat is needed.' : g ? 'Not needed. The aggregate is not level.' : 'Only needed if the aggregate scores are level.'}</p>`;
    }
  }
  return `<p class="muted">${done ? 'Heat complete.' : 'Tap riders in the order they finish.'}</p>
<div class="stack">${rows}</div>${warnBox(R.warnings(meeting, n))}
${next}
<div class="two three"><button type="button" class="btn" data-act="undo"${undo.length ? '' : ' disabled'}>Undo</button>
<button type="button" class="btn" data-act="clear"${d.order.length || Object.keys(d.out).length ? '' : ' disabled'}>Clear result</button>
${n < 15 ? '<button type="button" class="btn" data-act="swap">Swap rider</button>' : '<button type="button" class="btn" data-act="renominate">Change riders</button>'}</div>`;
}
function outSheet(slot) {
  const r = R.starters(meeting, meeting.cur)[slot];
  openSheet(`<h2>${esc(rider(r.side, r.no).name)}</h2><div class="stack">${Object.entries(R.OUT).map(([c, t]) => `<button type="button" class="btn" data-act="setOut" data-slot="${slot}" data-v="${c}">${t}</button>`).join('')}</div>`);
}
function swapSheet(st) {
  const n = meeting.cur, all = R.starters(meeting, n);
  sheetState = st;
  const cur = all[st.slot], inHeat = all.filter((r) => r.side === cur.side && r.slot !== st.slot).map((r) => r.no);
  let pool = meeting.riders[cur.side].map((r, i) => ({ ...r, no: i + 1 })).filter((r) => !inHeat.includes(r.no) && r.no !== cur.programmed);
  if (st.type === 'RS' || st.type === 'SO') pool = pool.filter((r) => r.no >= 6);
  if (!pool.some((r) => r.no === st.no)) st.no = pool[0]?.no ?? null;
  const trial = structuredClone(meeting), d = R.heatData(trial, n);
  if (st.no) d.subs[st.slot] = { no: st.no, type: st.type };
  trial.heats[n] = d;
  openSheet(`<h2>Swap rider in heat ${n}</h2>
<label>Coming out<select data-change="swapSlot">${all.map((r) => opt(r.slot, `${rider(r.side, r.programmed).name}, ${teamName(r.side)}`, r.slot === st.slot)).join('')}</select></label>
<label>Reason<select data-change="swapType">${Object.entries(R.SUBS).map(([k, t]) => opt(k, t, k === st.type)).join('')}</select></label>
${pool.length ? `<label>Coming in<select data-change="swapNo">${pool.map((r) => opt(r.no, `${r.no} ${r.name} ${avg(r.avg)}`, r.no === st.no)).join('')}</select></label>` : '<p>Both reserves are already in this heat.</p>'}
${warnBox(R.warnings(trial, n))}
${cur.sub ? `<button type="button" class="btn" data-act="unswap" data-slot="${st.slot}">Put ${esc(rider(cur.side, cur.programmed).name)} back</button>` : ''}`,
  pool.length ? 'Make the swap' : null, () => editHeat((x) => { x.subs[st.slot] = { no: st.no, type: st.type }; }));
}
/* ---------- Score card ---------- */
const last = (s) => { const p = s.split(' '); return p.length > 1 ? p.slice(1).join(' ') : s; };
// Surname, with a first initial when two riders in the team share it.
const shortName = (side, no) => {
  const { name } = rider(side, no), l = last(name);
  return meeting.riders[side].filter((r) => last(r.name) === l).length > 1 && l !== name ? `${name[0]} ${l}` : l;
};
function cardView() {
  const m = meeting, s = R.scoreAfter(m);
  const table = (side, name, total) => `<table class="${side}"><thead><tr><th scope="col">${esc(name)}</th><th scope="col" class="num">Points</th></tr></thead><tbody>${R.riderTotals(m, side).map((r) => `<tr><th scope="row">${r.no} ${esc(r.name)}<div class="marks">${r.rides.map((q) => q.mark).join('&ensp;') || '&nbsp;'}</div></th><td class="num"><b>${r.points}${r.bonus ? `+${r.bonus}` : ''}</b>${r.max ? `<div class="max">${r.max}</div>` : ''}</td></tr>`).join('')}</tbody><tfoot><tr><th scope="row">Total</th><td class="num">${total}</td></tr></tfoot></table>`;
  const cell = (rs, side) => rs.filter((r) => r.side === side).map((r) => `<div><span>${r.gate} ${r.no ? esc(shortName(side, r.no)) : ''}${r.sub ? ` (${r.sub})` : ''}</span><b>${R.mark(r)}</b></div>`).join('');
  const rows = [...Array(m.heats[R.SUPER] ? 16 : 15)].map((_, i) => {
    const n = i + 1, r = R.heatResult(m, n), t = R.scoreAfter(m, n), ok = R.isReady(m, n);
    return `<tr><th scope="row">${n === 16 ? 'SH' : n}</th><td>${ok ? cell(r.riders, 'h') : ''}</td><td>${ok ? cell(r.riders, 'a') : ''}</td><td class="num"><b>${R.isComplete(m, n) ? (n === 16 ? `${r.h}–${r.a}` : `${t.h}–${t.a}`) : ''}</b></td></tr>`;
  }).join('');
  return header('Score card', '') + `<main>
<p><b>${esc(resultLine(m))}</b></p>
<button type="button" class="btn main" data-act="summary">Meeting summary picture</button>
${table('h', m.home, s.h)}${table('a', m.away, s.a)}
<table class="gates"><thead><tr><th scope="col">Gate</th>${['1st', '2nd', '3rd', '4th', 'Out', 'Points'].map((t) => `<th scope="col" class="num">${t}</th>`).join('')}</tr></thead><tbody>${R.gateStats(m).map((g) => `<tr><th scope="row">${g.gate}</th>${g.places.map((p) => `<td class="num">${p}</td>`).join('')}<td class="num">${g.rides - g.places.reduce((t, p) => t + p, 0)}</td><td class="num"><b>${g.points}</b></td></tr>`).join('')}</tbody></table>
<table class="heats"><thead><tr><th scope="col" style="width:12%">Heat</th><th scope="col" style="width:35%">Gate, home</th><th scope="col" style="width:35%">Gate, away</th><th scope="col" class="num" style="width:18%">Score</th></tr></thead><tbody>${rows}</tbody></table>
<p class="small muted">* bonus point. F fell, R retired, X excluded. ${Object.entries(R.SUBS).map(([k, t]) => `${k} ${t.toLowerCase()}`).join(', ')}.</p>
<button type="button" class="btn" data-act="new">New meeting</button></main>`;
}
async function summarySheet() {
  const blob = await drawSummary(meeting), url = URL.createObjectURL(blob), s = R.scoreAfter(meeting);
  const name = `${meeting.home} v ${meeting.away} ${meeting.date}.png`.replace(/[^\w .-]/g, '');
  const file = new File([blob], name, { type: 'image/png' });
  const can = navigator.canShare?.({ files: [file] });
  openSheet(`<img src="${url}" alt="${esc(`${meeting.home} ${s.h}, ${meeting.away} ${s.a}. ${resultLine(meeting)}`)}">
${can ? '' : `<a class="btn main" style="text-align:center;text-decoration:none;line-height:32px" href="${url}" download="${esc(name)}">Save picture</a>`}`,
  can ? 'Share picture' : null, async () => {
    try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') toast('Sharing did not work on this phone.'); }
  });
}

/* ---------- Menu ---------- */
// Everything that is not needed while racing.
const menuSheet = () => openSheet(`<h2>Menu</h2><div class="stack">
<button type="button" class="btn" data-act="theme">Switch to ${isDark() ? 'light' : 'dark'} theme</button>
${meeting ? '<button type="button" class="btn" data-act="edit">Edit meeting</button>' : ''}
<button type="button" class="btn" data-act="lineups">Team line-ups</button>
${meeting ? '<button type="button" class="btn" data-act="new">New meeting</button>' : ''}
${versionLine}</div>`);

/* ---------- Team line-ups ---------- */
function pasteResult() {
  if (!paste.trim()) return '';
  const p = previewPaste(paste, teams());
  if (!p.length) return warnBox(['No riders found. Start with the team name, then lines like "1 Brady Kurtz 9.22".']);
  return p.map((t) => `<section class="list"><ul class="list" style="border:0"><li><b class="grow">${esc(t.team)}</b><span class="small muted" style="padding-right:12px">${!t.ok ? `Only ${t.count} of 7 riders found` : t.changes.length ? `${t.changes.length} change${t.changes.length > 1 ? 's' : ''}` : 'No change'}</span></li>
${t.changes.map((c) => `<li><span class="no">${c.no}</span><span class="grow small">${esc(c.to.name)} ${avg(c.to.avg)}${c.from ? `<br><span class="muted">was ${esc(c.from.name)} ${avg(c.from.avg)}</span>` : ''}</span></li>`).join('')}</ul></section>`).join('')
  + `<button type="button" class="btn main" data-act="applyPaste"${p.some((t) => t.ok && t.changes.length) ? '' : ' disabled'}>Update line-ups</button>`;
}
function teamsView() {
  const t = teams();
  return `<main style="padding-top: calc(18px + env(safe-area-inset-top))"><div class="source"><h1>Team line-ups</h1><button type="button" class="link" data-act="back">${meeting ? 'Back to meeting' : 'Back'}</button></div>
<div class="source"><span class="muted">${esc(sourceLabel(sharedText) || 'No shared line-ups loaded yet')}</span><button type="button" class="link" data-act="fetch">Check for updates</button></div>
<label for="paste" style="font-size:17px;font-weight:700;color:var(--ink)">Paste line-ups</label>
<textarea id="paste" rows="6" data-input="paste" spellcheck="false" placeholder="Ipswich&#10;1 Tobiasz Musielak 8.08&#10;2 Danny King 7.35">${esc(paste)}</textarea>
<p class="small muted">Paste one team, several, or just the riders who changed. Anything you leave out stays as it is. Works with no signal, and only changes this phone.</p>
<div id="pasteResult" class="stack">${pasteResult()}</div>
<h2>Current line-ups</h2>
${Object.entries(t).map(([name, { riders, local: l }]) => `<details><summary>${logo(name)} ${esc(name)}${l ? ' <span class="small muted">changed on this phone</span>' : ''}</summary><ol class="list">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<li><span class="no">${n}</span><span class="grow">${esc(riders[n].name)}${riders[n].rs ? ' <span class="muted small">rising star</span>' : ''}</span><span class="small muted" style="padding-right:12px">${avg(riders[n].avg)}</span></li>`).join('')}</ol>${l ? `<button type="button" class="link" data-act="resetTeam" data-v="${esc(name)}">Go back to the shared version</button>` : ''}</details>`).join('')}
<button type="button" class="btn" data-act="copy">Copy line-ups to share</button>
<p class="small muted">A new line-up is used the next time you set up a meeting. It never changes one you have started.</p></main>`;
}
async function fetchTeams(manual) {
  try {
    const r = await fetch('teams.txt', { cache: 'no-store', signal: AbortSignal.timeout(6000) });
    const text = await r.text();
    if (!r.ok || !Object.keys(mergeLineups(parseLineups(text), {})).length) throw new Error('bad line-ups');
    const fromCache = r.headers.get('x-from-cache') === '1', changed = text !== sharedText;
    if (changed && !(fromCache && sharedText)) {
      sharedText = text; save('shared', text);
      const t = shared();
      for (const k of Object.keys(local)) if (JSON.stringify(local[k].base) !== JSON.stringify(t[k] || null)) delete local[k];
      save('local', local);
      if (!meeting && !editing && !load('draft', null)) draft = null;
      if (!$('#sheet').open && document.activeElement?.id !== 'paste') render();
    }
    if (manual) toast(fromCache ? 'No signal. Still using the saved line-ups.' : changed ? 'Line-ups updated.' : 'You already have the latest.');
  } catch { if (manual) toast('Could not get them. Still using the saved line-ups.'); }
}

/* ---------- Sheet ---------- */
let onOk = null;
function openSheet(html, ok, fn) {
  onOk = fn || null;
  const el = $('#sheet');
  el.innerHTML = `<form method="dialog">${html}${ok ? `<button class="btn main" value="ok">${ok}</button>` : ''}<button class="btn" value="cancel" formnovalidate>Close</button></form>`;
  if (!el.open) el.showModal();
}
const closeSheet = () => { onOk = null; $('#sheet').close(); };
$('#sheet').addEventListener('submit', (e) => {
  e.preventDefault();
  const fn = e.submitter?.value === 'ok' ? onOk : null, f = new FormData(e.target);
  closeSheet(); fn?.(f);
});
$('#sheet').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeSheet(); });

/* ---------- Actions ---------- */
const acts = {
  tab: (b) => { view = b.v; render(true); },
  menu: menuSheet,
  theme: () => { const t = isDark() ? 'light' : 'dark'; save('theme', t); document.documentElement.dataset.theme = t; closeSheet(); render(); },
  lineups: () => { closeSheet(); lineups = true; render(true); },
  back: () => { lineups = false; paste = ''; render(true); },
  side: (b) => { setupSide = b.v; render(); },
  rider: (b) => riderSheet(+b.i),
  leg: (b) => { draft.leg1 = b.v === 'y' ? draft.leg1 || { h: null, a: null } : null; saveDraft(); },
  h1gates: (b) => { draft.homeGates = b.v; saveDraft(); },
  start: () => {
    const d = draft;
    if (editing) { editing = false; draft = null; change((m) => { m.riders = d.riders; m.homeGates = d.homeGates; m.date = d.date; m.leg1 = d.leg1; }); scrollTo(0, 0); return; }
    meeting = R.newMeeting(d); undo = []; draft = null; save('draft', null); save('meeting', meeting); view = 'heats'; render(true);
  },
  cancelEdit: () => { editing = false; draft = null; render(true); },
  edit: () => { closeSheet(); editing = true; setupSide = 'h'; draft = structuredClone({ home: meeting.home, away: meeting.away, riders: meeting.riders, homeGates: meeting.homeGates, date: meeting.date, leg1: meeting.leg1 || null }); render(true); },
  new: () => openSheet('<h2>Start a new meeting?</h2><p>This clears the current score card. Save the summary picture first if you want to keep it.</p>', 'Clear and start new', () => {
    meeting = null; undo = []; draft = null; save('meeting', null); view = 'heats'; render(true);
  }),
  go: (b) => { meeting.cur = +b.v; save('meeting', meeting); render(true); },
  finish: (b) => {
    const s = +b.slot, d = R.heatData(meeting, meeting.cur);
    if (d.out[s] || d.order.includes(s)) return toast('Use Undo or Clear result to change the order.');
    editHeat((x) => x.order.push(s));
  },
  out: (b) => { const s = +b.slot; if (R.heatData(meeting, meeting.cur).out[s]) editHeat((d) => { delete d.out[s]; }); else outSheet(s); },
  setOut: (b) => { closeSheet(); editHeat((d) => { d.order = d.order.filter((x) => x !== +b.slot); d.out[b.slot] = b.v; }); },
  undo: () => { const cur = meeting.cur; meeting = JSON.parse(undo.pop()); save('meeting', meeting); render(meeting.cur !== cur); },
  clear: () => editHeat((d) => { d.order = []; d.out = {}; }),
  swap: () => swapSheet({ slot: 0, type: 'RS', no: null }),
  unswap: (b) => { closeSheet(); editHeat((d) => { delete d.subs[b.slot]; }); },
  gates15: (b) => editHeat((d) => { d.homeGates = b.v; }),
  startHeat: () => editHeat((d) => { d.started = true; }),
  renominate: () => editHeat((d) => { d.started = false; }),
  addSuper: () => { change((m) => { m.heats[R.SUPER] = R.heatData(m, R.SUPER); m.cur = R.SUPER; }); scrollTo(0, 0); },
  dropSuper: () => change((m) => { delete m.heats[R.SUPER]; m.cur = 15; }),
  summary: summarySheet,
  fetch: () => fetchTeams(true),
  applyPaste: () => {
    const base = shared();
    for (const t of previewPaste(paste, teams())) if (t.ok && t.changes.length) local[t.team] = { riders: t.riders, base: base[t.team] || null };
    save('local', local); paste = ''; refreshDraft(); render(true); toast('Line-ups updated on this phone.');
  },
  resetTeam: (b) => { delete local[b.v]; save('local', local); refreshDraft(); render(); },
  copy: async () => {
    const t = toText(teams());
    try { await navigator.clipboard.writeText(t); toast('Copied. Paste it into a message.'); }
    catch { paste = t; render(); $('#paste').select(); toast('Select all and copy the text.'); }
  },
};
function refreshDraft() {
  if (meeting || !draft) return;
  const has = teams(); // put the new line-ups into a meeting that has not started
  if (!has[draft.home] || !has[draft.away]) draft = null;
  else { draft.riders = { h: teamRiders(draft.home), a: teamRiders(draft.away) }; }
  save('draft', draft);
}
const changes = {
  team: (el) => { const s = el.dataset.side; draft[s === 'h' ? 'home' : 'away'] = el.value; draft.riders[s] = teamRiders(el.value); if (draft.leg1) draft.leg1 = { h: null, a: null }; setupSide = s; saveDraft(); },
  date: (el) => { draft.date = el.value || today(); saveDraft(); },
  pickRider: (el) => editHeat((d) => { d.picks[el.dataset.slot] = el.value ? +el.value : null; }),
  swapSlot: (el) => swapSheet({ ...sheetState, slot: +el.value, no: null }),
  swapType: (el) => swapSheet({ ...sheetState, type: el.value }),
  swapNo: (el) => swapSheet({ ...sheetState, no: +el.value }),
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) acts[b.dataset.act](b.dataset); });
document.addEventListener('change', (e) => { const c = e.target.dataset?.change; if (c) changes[c](e.target); });
document.addEventListener('input', (e) => {
  if (e.target.dataset?.input === 'leg') { // no redraw here, or the next box would lose its cursor
    const v = e.target.value.trim();
    draft.leg1[e.target.dataset.side] = /^\d+$/.test(v) ? +v : null;
    if (!editing) save('draft', draft);
    $('[data-act=start]').disabled = !canStart(draft);
  }
  if (e.target.id === 'paste') { paste = e.target.value; $('#pasteResult').innerHTML = pasteResult(); }
});

function paint() {
  const root = document.documentElement.style;
  document.querySelector('meta[name=theme-color]').content = isDark() ? '#1e1e1e' : '#ffffff';
  if (!meeting) return;
  const c = teamColours(meeting.home, meeting.away);
  root.setProperty('--home-full', c.h); root.setProperty('--on-home', textOn(c.h));
  root.setProperty('--away-full', c.a); root.setProperty('--on-away', textOn(c.a));
  root.setProperty('--home', shade(c.h, isDark())); root.setProperty('--away', shade(c.a, isDark()));
}
function render(top) {
  paint();
  const y = scrollY, sx = $('.strip')?.scrollLeft;
  $('#app').innerHTML = lineups ? teamsView() : !meeting || editing ? setupView() : view === 'card' ? cardView() : heatsView();
  $('#nav').hidden = !meeting || editing || lineups;
  $('#nav').innerHTML = [['heats', 'Heats'], ['card', 'Score card']]
    .map(([v, t]) => `<button type="button" data-act="tab" data-v="${v}" aria-current="${v === view}">${t}</button>`).join('');
  scrollTo(0, top ? 0 : y);
  const strip = $('.strip');
  if (strip) {
    if (sx) strip.scrollLeft = sx;
    const c = strip.querySelector('[aria-current=true]');
    if (top || !sx) strip.scrollLeft = c.offsetLeft - strip.clientWidth / 2 + 22;
  }
}

history.scrollRestoration = 'manual'; // always open at the top, with the heat numbers in view
render(true);
fetchTeams(false);
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.ready.then((r) => r.active?.postMessage('check'));
}

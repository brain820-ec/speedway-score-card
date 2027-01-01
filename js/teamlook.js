// How each team looks. Logos go in logos/ and are also listed in sw.js.
// Two colours each, main then second. The second is used when the main colours clash.
const COLOURS = {
  red: '#d02b24', orange: '#f07f23', gold: '#f2b632', yellow: '#f2e205', green: '#1e9a50',
  blue: '#1b75bc', royal: '#1414e0', navy: '#1a2b7c', purple: '#8a3fc0', black: '#33363d',
};
const LOOK = {
  'Belle Vue': { logo: 'belle-vue.png', colours: ['red', 'black'] },
  Ipswich: { logo: 'ipswich.png', colours: ['blue', 'black'] },
  "King's Lynn": { logo: 'kings-lynn.png', colours: ['royal', 'yellow'] },
  Leicester: { logo: 'leicester.png', colours: ['red', 'yellow'] },
  Northampton: { logo: 'northampton.png', colours: ['navy', 'orange'] },
  Sheffield: { logo: 'sheffield.png', colours: ['navy', 'gold'] },
};
const ANY = { colours: ['green', 'purple'] }; // a team not listed above
const look = (t) => LOOK[t] || ANY;
export const logoFor = (t) => (look(t).logo ? `logos/${look(t).logo}` : null);

const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const hex = (v) => '#' + v.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
const mix = (a, b, part) => hex(rgb(a).map((x, i) => x * part + rgb(b)[i] * (1 - part)));
const light = (c) => rgb(c).reduce((t, x, i) => t + x * [0.299, 0.587, 0.114][i], 0);

// Black or white writing, whichever reads better on a full team colour.
const lum = (c) => rgb(c).reduce((t, x, i) => t + ((x / 255 + 0.055) / 1.055) ** 2.4 * [0.2126, 0.7152, 0.0722][i], 0);
export const textOn = (c) => (1.05 / (lum(c) + 0.05) >= 4.5 ? '#ffffff' : '#131313');

// The pale shade behind a rider. Very dark colours are lifted first in the dark theme, or they would vanish.
export const shade = (c, dark) => (dark ? mix(light(c) < 60 && !(rgb(c)[2] > 150) ? mix(c, '#ffffff', 0.75) : c, '#1e1e1e', 0.4) : mix(c, '#ffffff', 0.28));

// Colours that are hard to tell apart once they are only a shade behind a name.
const CLASH = ['red orange', 'orange yellow', 'orange gold', 'yellow gold', 'blue royal', 'blue navy', 'royal navy', 'navy black', 'royal purple'];
const clash = (a, b) => a === b || CLASH.includes(`${a} ${b}`) || CLASH.includes(`${b} ${a}`);

// Home keeps its main colour and away changes to its second if the two clash. If both of the away
// team's colours clash with it, home uses its second colour instead.
export function teamColours(home, away) {
  const [h1, h2] = look(home).colours, [a1, a2] = look(away).colours;
  const [h, a] = [[h1, a1], [h1, a2], [h2, a1], [h2, a2]].find(([x, y]) => !clash(x, y)) || [h1, a2];
  return { h: COLOURS[h], a: COLOURS[a] };
}

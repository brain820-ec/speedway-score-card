// How each team looks. Logos go in logos/ and are also listed in sw.js.
// Two colours each: the second is used when the first is too close to the other team's.
const LOOK = {
  'Belle Vue': { logo: 'belle-vue.png', colours: ['#c8322d', '#33363d'] },
  Ipswich: { logo: 'ipswich.png', colours: ['#1b75bc', '#33363d'] },
  "King's Lynn": { logo: 'kings-lynn.png', colours: ['#1414e0', '#f2e205'] },
  Leicester: { logo: 'leicester.png', colours: ['#f2e205', '#d9261c'] },
  Northampton: { logo: 'northampton.png', colours: ['#f07f23', '#0b1638'] },
  Sheffield: { logo: 'sheffield.png', colours: ['#f2b632', '#14173f'] },
};
const ANY = { colours: ['#1e9a50', '#8a3fc0'] }; // a team not listed above
const look = (t) => LOOK[t] || ANY;
export const logoFor = (t) => (look(t).logo ? `logos/${look(t).logo}` : null);

const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const hex = (v) => '#' + v.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
const mix = (a, b, part) => hex(rgb(a).map((x, i) => x * part + rgb(b)[i] * (1 - part)));
const light = (c) => rgb(c).reduce((t, x, i) => t + x * [0.299, 0.587, 0.114][i], 0);

// The pale shade behind a rider. Very dark colours are lifted first in the dark theme, or they would vanish.
export const shade = (c, dark) => (dark ? mix(light(c) < 60 && !(rgb(c)[2] > 150) ? mix(c, '#ffffff', 0.5) : c, '#1d2126', 0.4) : mix(c, '#ffffff', 0.28));

function lab(c) {
  const [r, g, b] = rgb(c).map((x) => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
// How different two team colours look once shaded, in whichever theme they are closer.
export const apart = (a, b) => Math.min(...[false, true].map((d) => Math.hypot(...lab(shade(a, d)).map((v, i) => v - lab(shade(b, d))[i]))));

// Home keeps its first colour. Away changes to its second if the two would be hard to tell apart.
export function teamColours(home, away) {
  const h = look(home).colours[0], [a1, a2] = look(away).colours;
  return { h, a: apart(h, a1) >= 26 || apart(h, a1) >= apart(h, a2) ? a1 : a2 };
}

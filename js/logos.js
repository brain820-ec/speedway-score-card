// Team logos. To add or change one, put a PNG in logos/, name it here and in sw.js.
const LOGOS = {
  'Belle Vue': 'belle-vue.png',
  Ipswich: 'ipswich.png',
  "King's Lynn": 'kings-lynn.png',
  Leicester: 'leicester.png',
  Northampton: 'northampton.png',
  Sheffield: 'sheffield.png',
};
export const logoFor = (team) => (LOGOS[team] ? `logos/${LOGOS[team]}` : null);

// Checks (or with --write, sets) the version in sw.js, so phones notice when the app changes.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url), read = (f) => readFileSync(new URL(f, root));
const sw = read('sw.js').toString(), h = createHash('sha256');
for (const f of sw.match(/FILES = \[(.*?)\]/)[1].match(/[\w./-]+\.\w+/g)) if (f !== 'teams.txt') h.update(read(f));
h.update(sw.replace(/VERSION = '.*?'/, ''));
const want = h.digest('hex').slice(0, 10), have = sw.match(/VERSION = '(.*?)'/)[1];
if (process.argv.includes('--write')) writeFileSync(new URL('sw.js', root), sw.replace(/VERSION = '.*?'/, `VERSION = '${want}'`));
else if (want !== have) { console.error('sw.js version is out of date. Run: node tests/version.mjs --write'); process.exit(1); }

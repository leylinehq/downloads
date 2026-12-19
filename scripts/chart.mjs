// Draws chart.svg from data/downloads.csv and data/releases.json: the running
// total of app downloads over time, with a marker where each version came out,
// in the Leyline brand (night ground, Space Grotesk for the figure, JetBrains
// Mono for the labels, ember for the line). Both faces are embedded, so the
// picture looks the same wherever GitHub shows it. Type is sized to stay
// readable when the README shrinks the chart to its column width.
//
// If records began days after the first release, the line runs dashed from
// zero at that release to the first recorded total.
//
// Run: node scripts/chart.mjs

import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
const cfg = JSON.parse(await readFile(new URL('data/apps.json', root), 'utf8'));
const csv = (await readFile(new URL('data/downloads.csv', root), 'utf8')).trim().split('\n').slice(1).filter(Boolean);
const rel = JSON.parse(await readFile(new URL('data/releases.json', root), 'utf8').catch(() => '{}'));
const releases = Array.isArray(rel) ? rel : rel.releases || [];
const font = async (f) => (await readFile(new URL(`fonts/${f}`, root))).toString('base64');

const BG = '#17151a', INK = '#f3eee8', BODY = '#c9c3cf', DIM = '#8f8996', EMBER = '#ff7a2e', LINE = 'rgba(243,238,232,0.12)';
const W = 1200, H = 600;
const X0 = 84, X1 = 1128, Y0 = 250, Y1 = 500;
const DAY = 86400000;
const t = (d) => Date.parse(`${d}T00:00:00Z`);

const records = csv.map((l) => {
  const [date, total, latest] = l.split(',');
  return { date, total: Number(total), latest: Number(latest) };
});
if (!records.length) throw new Error('data/downloads.csv has no rows yet: run scripts/record.mjs first');
const first = records[0];
const last = records[records.length - 1];

// The line starts at zero when the first release came out. A day's row holds
// the last total recorded that day, so it is drawn at the end of that day; the
// newest row, for a day still running, is drawn when it was recorded.
const released = releases.length ? Date.parse(releases[0].published) : t(cfg.first_release);
const updated = rel.updated ? Date.parse(rel.updated) : t(last.date) + DAY;
const points = [{ x: released, y: 0 }];
for (const r of records) {
  const x = r === last ? Math.max(updated, points[points.length - 1].x) : t(r.date) + DAY;
  points.push({ x: Math.max(x, points[points.length - 1].x), y: r.total });
}
const first_x = points[1].x;

// Scales. Time runs from the first release to the newest record, at least two
// days wide so a young chart is not a single column.
const tMin = points[0].x;
const tMax = Math.max(points[points.length - 1].x, tMin + 2 * DAY);
const top = Math.max(...records.map((r) => r.total), 1);
const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 25000, 50000, 100000]
  .find((v) => Math.ceil((top * 1.15) / v) <= 4) || 100000;
const yMax = Math.max(step, Math.ceil((top * 1.15) / step) * step);
const px = (x) => X0 + ((x - tMin) / (tMax - tMin)) * (X1 - X0);
const py = (y) => Y1 - (y / yMax) * (Y1 - Y0);
const n = (v) => Math.round(v).toLocaleString('en-GB');
const f = (v) => v.toFixed(1);
const d = (ps) => ps.map((p, i) => `${i ? 'L' : 'M'}${f(px(p.x))} ${f(py(p.y))}`).join(' ');

// Ember line over a soft fill, dashed where it is not recorded.
const cut = first_x - released > 2 * DAY ? first_x : released;
const pre = points.filter((p) => p.x <= cut);
const post = points.filter((p) => p.x >= cut);
const line = [];
line.push(`<path d="${d(post)} L${f(px(post[post.length - 1].x))} ${Y1} L${f(px(post[0].x))} ${Y1} Z" fill="url(#glow)"/>`);
if (pre.length > 1) line.push(`<path d="${d(pre)}" fill="none" stroke="${EMBER}" stroke-width="5" stroke-dasharray="2 11" stroke-linecap="round" stroke-linejoin="round"/>`);
if (post.length > 1) line.push(`<path d="${d(post)}" fill="none" stroke="${EMBER}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`);
const end = points[points.length - 1];
line.push(`<circle cx="${f(px(end.x))}" cy="${f(py(end.y))}" r="14" fill="${EMBER}" fill-opacity="0.22"/>`);
line.push(`<circle cx="${f(px(end.x))}" cy="${f(py(end.y))}" r="7" fill="${EMBER}"/>`);

const grid = [];
for (let v = 0; v <= yMax; v += step) {
  grid.push(`<line x1="${X0}" x2="${X1}" y1="${f(py(v))}" y2="${f(py(v))}" stroke="${LINE}" stroke-width="1.5"/>`);
  grid.push(`<text x="${X0 - 20}" y="${f(py(v) + 6)}" text-anchor="end" class="mono" font-size="18" fill="${DIM}">${n(v)}</text>`);
}

// Releases: a dotted rule where each version came out, its number on top.
// Labels go on one of two rows, newest first; one that fits on neither row is
// left out, and its rule stays.
const marks = [];
const rowLeft = [Infinity, Infinity];
for (const r of releases.slice().reverse()) {
  const ms = Date.parse(r.published);
  if (ms < tMin || ms > tMax) continue;
  const x = px(ms);
  const name = r.tag.replace(/^v/, '');
  const w = name.length * 11.5;
  const anchor = x - X0 < 40 ? 'start' : X1 - x < 40 ? 'end' : 'middle';
  const lx = anchor === 'start' ? x - 4 : anchor === 'end' ? x + 4 : x;
  const left = anchor === 'start' ? lx : anchor === 'end' ? lx - w : lx - w / 2;
  const right = left + w;
  const row = [0, 1].find((k) => right + 14 <= rowLeft[k]);
  const ly = Y0 - 22 - (row ?? 0) * 26;
  marks.push(`<line x1="${f(x)}" x2="${f(x)}" y1="${row === undefined ? Y0 : ly + 8}" y2="${Y1}" stroke="${BODY}" stroke-opacity="0.35" stroke-width="1.5" stroke-dasharray="1 6" stroke-linecap="round"/>`);
  if (row === undefined) continue;
  marks.push(`<text x="${f(lx)}" y="${ly}" text-anchor="${anchor}" class="mono" font-size="18" fill="${BODY}">${name}</text>`);
  rowLeft[row] = left;
}

// Day ticks for a young chart, weeks after a month, months after two.
const ticks = [];
const label = (ms) => new Date(ms).toLocaleString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).toUpperCase();
const mark = (ms, text) => {
  const x = px(ms);
  const anchor = x - X0 < 40 ? 'start' : X1 - x < 40 ? 'end' : 'middle';
  ticks.push(`<line x1="${f(x)}" x2="${f(x)}" y1="${Y1}" y2="${Y1 + 10}" stroke="${LINE}" stroke-width="1.5"/>`);
  ticks.push(`<text x="${f(x)}" y="${Y1 + 38}" text-anchor="${anchor}" class="mono" font-size="18" fill="${DIM}">${text}</text>`);
};
if (tMax - tMin <= 60 * DAY) {
  const span = Math.max(1, Math.round((tMax - tMin) / DAY));
  const every = span <= 10 ? 1 : span <= 30 ? 7 : 14;
  const day0 = Math.ceil(tMin / DAY) * DAY;
  for (let ms = day0; ms <= tMax; ms += every * DAY) mark(ms, label(ms));
} else {
  const s0 = new Date(tMin);
  for (let m = new Date(Date.UTC(s0.getUTCFullYear(), s0.getUTCMonth() + 1, 1)); m.getTime() <= tMax; m.setUTCMonth(m.getUTCMonth() + 1)) {
    mark(m.getTime(), `${m.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' }).toUpperCase()}${m.getUTCMonth() === 0 ? ` ${m.getUTCFullYear()}` : ''}`);
  }
}

const newest = releases[releases.length - 1];
const stamp = `${new Date(updated).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).toUpperCase()}, ${new Date(updated).toISOString().slice(11, 16)} UTC`;
const bigW = n(last.total).length * 70;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc">
<title id="title">Leyline downloads</title>
<desc id="desc">Downloads of the Leyline app from GitHub releases: ${n(last.total)} as of ${last.date}${newest ? `, ${n(newest.downloads)} of them for ${newest.tag}` : ''}.</desc>
<style>
@font-face { font-family: 'Space Grotesk'; src: url(data:font/woff2;base64,${await font('SpaceGrotesk-700-latin.woff2')}) format('woff2'); font-weight: 700; }
@font-face { font-family: 'JetBrains Mono'; src: url(data:font/woff2;base64,${await font('JetBrainsMono-400-latin.woff2')}) format('woff2'); font-weight: 400; }
.mono { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: 0.04em; }
.big { font-family: 'Space Grotesk', 'Helvetica Neue', Arial, sans-serif; font-weight: 700; letter-spacing: -0.03em; }
</style>
<defs><linearGradient id="glow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${EMBER}" stop-opacity="0.30"/><stop offset="1" stop-color="${EMBER}" stop-opacity="0"/></linearGradient></defs>
<rect width="${W}" height="${H}" rx="0" fill="${BG}"/>
<text x="${X0 - 36}" y="132" class="big" font-size="112" fill="${INK}">${n(last.total)}</text>
<text x="${X0 - 36 + bigW + 22}" y="96" class="mono" font-size="20" fill="${BODY}">DOWNLOADS</text>
<text x="${X0 - 36 + bigW + 22}" y="128" class="mono" font-size="20" fill="${DIM}">FROM GITHUB RELEASES</text>
${newest ? `<text x="${X1}" y="96" text-anchor="end" class="mono" font-size="20" fill="${DIM}">NEWEST</text>
<text x="${X1}" y="128" text-anchor="end" class="mono" font-size="20" fill="${BODY}">${newest.tag.replace(/^v/, '')} <tspan fill="${EMBER}">· ${n(newest.downloads)}</tspan></text>` : ''}
${grid.join('\n')}
${marks.join('\n')}
${ticks.join('\n')}
${line.join('\n')}
<text x="${X0 - 36}" y="${H - 24}" class="mono" font-size="16" fill="${DIM}">APP ARCHIVES ONLY · RECORDED EVERY 3 HOURS · UPDATED ${stamp}</text>
</svg>
`;
await writeFile(new URL('chart.svg', root), svg);
console.log(`chart.svg: ${n(last.total)} downloads${newest ? `, ${n(newest.downloads)} for ${newest.tag}` : ''}`);

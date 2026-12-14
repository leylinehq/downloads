// Draws chart.svg from data/downloads.csv: two lines over time, every release
// together and the newest release alone, in the Leyline brand (night ground,
// Space Grotesk for the figure, JetBrains Mono for the labels, ember for the
// main line). Both faces are embedded, so the picture looks the same wherever
// GitHub shows it.
//
// Before daily records began there is no history to draw: each line runs
// dashed from zero on the first release day to the first recorded total, and
// the note under the chart says so.
//
// Run: node scripts/chart.mjs

import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
const cfg = JSON.parse(await readFile(new URL('data/apps.json', root), 'utf8'));
const csv = (await readFile(new URL('data/downloads.csv', root), 'utf8')).trim().split('\n').slice(1).filter(Boolean);
const font = async (f) => (await readFile(new URL(`fonts/${f}`, root))).toString('base64');

const BG = '#17151a', INK = '#f3eee8', BODY = '#c9c3cf', DIM = '#a39daa', EMBER = '#ff7a2e', LINE = 'rgba(243,238,232,0.14)';
const W = 1200, H = 640;
const X0 = 96, X1 = 1140, Y0 = 226, Y1 = 548;
const DAY = 86400000;
const t = (d) => Date.parse(`${d}T00:00:00Z`);

const records = csv.map((l) => {
  const [date, total, latest] = l.split(',');
  return { date, total: Number(total), latest: Number(latest) };
});
if (!records.length) throw new Error('data/downloads.csv has no rows yet: run scripts/record.mjs first');
const first = records[0];
const last = records[records.length - 1];

// One line's points: zero on the first release day, then every recorded day.
function series(key) {
  return [{ x: t(cfg.first_release), y: 0 }].concat(records.map((r) => ({ x: t(r.date), y: r[key] })));
}
const total = series('total');
const latest = series('latest');

// Scales. The time axis runs from the first release to the last record (at
// least a week past the first, so a young chart is not a single column).
const tMin = total[0].x;
const tMax = Math.max(t(last.date), tMin + 7 * DAY);
const top = last.total;
const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 25000, 50000, 100000]
  .find((s) => Math.ceil(Math.max(top, 1) * 1.08 / s) <= 5) || 100000;
const yMax = Math.max(step, Math.ceil((Math.max(top, 1) * 1.08) / step) * step);
const px = (x) => X0 + ((x - tMin) / (tMax - tMin)) * (X1 - X0);
const py = (y) => Y1 - (y / yMax) * (Y1 - Y0);
const n = (v) => Math.round(v).toLocaleString('en-GB');
const f = (v) => v.toFixed(1);

// A line in two parts: dashed up to the first record, solid after it.
function path(points, colour, width) {
  const cut = t(first.date);
  const pre = points.filter((p) => p.x <= cut);
  const post = points.filter((p) => p.x >= cut);
  const d = (ps) => ps.map((p, i) => `${i ? 'L' : 'M'}${f(px(p.x))} ${f(py(p.y))}`).join(' ');
  const out = [];
  if (pre.length > 1 && pre[0].x !== pre[pre.length - 1].x) out.push(`<path d="${d(pre)}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-dasharray="2 9" stroke-linecap="round" stroke-linejoin="round"/>`);
  if (post.length > 1 && post[0].x !== post[post.length - 1].x) out.push(`<path d="${d(post)}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`);
  const end = points[points.length - 1];
  out.push(`<circle cx="${f(px(end.x))}" cy="${f(py(end.y))}" r="${width + 3}" fill="${colour}"/>`);
  return out.join('\n');
}

const grid = [];
for (let v = 0; v <= yMax; v += step) {
  grid.push(`<line x1="${X0}" x2="${X1}" y1="${f(py(v))}" y2="${f(py(v))}" stroke="${LINE}" stroke-width="1"/>`);
  grid.push(`<text x="${X0 - 18}" y="${f(py(v) + 5)}" text-anchor="end" class="mono" font-size="14" fill="${DIM}">${n(v)}</text>`);
}

// Month ticks, plus the first day, so a young chart still has an anchor.
const ticks = [];
const label = (ms) => new Date(ms).toLocaleString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).toUpperCase();
const mark = (ms, text, anchor) => {
  const x = px(ms);
  ticks.push(`<line x1="${f(x)}" x2="${f(x)}" y1="${Y1}" y2="${Y1 + 8}" stroke="${LINE}" stroke-width="1"/>`);
  ticks.push(`<text x="${f(x)}" y="${Y1 + 32}" text-anchor="${anchor}" class="mono" font-size="14" fill="${DIM}">${text}</text>`);
};
if (tMax - tMin <= 60 * DAY) {
  const span = Math.max(1, Math.round((tMax - tMin) / DAY));
  const every = span <= 10 ? 1 : span <= 30 ? 7 : 14;
  for (let d = 0; d <= span; d += every) mark(tMin + d * DAY, label(tMin + d * DAY), d === 0 ? 'start' : 'middle');
} else {
  const s = new Date(tMin);
  for (let m = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + 1, 1)); m.getTime() <= tMax; m.setUTCMonth(m.getUTCMonth() + 1)) {
    mark(m.getTime(), `${m.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' }).toUpperCase()}${m.getUTCMonth() === 0 ? ` ${m.getUTCFullYear()}` : ''}`, 'middle');
  }
}

const fmt = (d) => new Date(t(d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).toUpperCase();

// The key, right aligned at the top: a short stroke, the name, the figure.
const key = [
  ['ALL RELEASES', last.total, EMBER, 4],
  ['LATEST', last.latest, INK, 2.5],
];
let kx = X1;
const keyOut = [];
for (const [name, value, colour, width] of key.slice().reverse()) {
  const wText = `${name} ${n(value)}`.length * 9.9;
  keyOut.push(`<text x="${f(kx)}" y="96" text-anchor="end" class="mono" font-size="15" fill="${BODY}">${name} <tspan fill="${INK}">${n(value)}</tspan></text>`);
  keyOut.push(`<line x1="${f(kx - wText - 46)}" x2="${f(kx - wText - 18)}" y1="91" y2="91" stroke="${colour}" stroke-width="${width}" stroke-linecap="round"/>`);
  kx -= wText + 84;
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc">
<title id="title">Leyline downloads</title>
<desc id="desc">Downloads of the Leyline app from GitHub releases: ${n(last.total)} in total, ${n(last.latest)} for the newest release, as of ${last.date}.</desc>
<style>
@font-face { font-family: 'Space Grotesk'; src: url(data:font/woff2;base64,${await font('SpaceGrotesk-700-latin.woff2')}) format('woff2'); font-weight: 700; }
@font-face { font-family: 'JetBrains Mono'; src: url(data:font/woff2;base64,${await font('JetBrainsMono-400-latin.woff2')}) format('woff2'); font-weight: 400; }
.mono { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: 0.04em; }
.big { font-family: 'Space Grotesk', 'Helvetica Neue', Arial, sans-serif; font-weight: 700; letter-spacing: -0.03em; }
</style>
<rect width="${W}" height="${H}" fill="${BG}"/>
<text x="${X0 - 40}" y="70" class="mono" font-size="15" fill="${DIM}">DOWNLOADS FROM GITHUB RELEASES</text>
<text x="${X0 - 43}" y="158" class="big" font-size="84" fill="${INK}">${n(last.total)}</text>
${keyOut.join('\n')}
${grid.join('\n')}
${ticks.join('\n')}
${path(latest, INK, 2.5)}
${path(total, EMBER, 4)}
<text x="${X0 - 40}" y="${H - 26}" class="mono" font-size="13" fill="${DIM}">RECORDED DAILY FROM ${fmt(first.date)}. APP ARCHIVES ONLY. DASHED: BEFORE THE FIRST RECORD. UPDATED ${fmt(last.date)}.</text>
</svg>
`;
await writeFile(new URL('chart.svg', root), svg);
console.log(`chart.svg: all releases ${n(last.total)}, latest ${n(last.latest)}`);

// Records today's download totals for Leyline.
//
// GitHub keeps only a running count per release file, never a history, so this
// keeps one row a day to data/downloads.csv: the date (UTC), the total over
// every release, and the total for the newest release. Only the app archives
// are counted (the .zip files); checksum files are not downloads of the app.
// A second run on the same day replaces that day's row. It also writes
// data/releases.json (when this ran, and each release's tag, publish time and
// downloads), so the
// chart can mark when each version came out, and data/badge.json for the
// README's downloads badge.
//
// Run: node scripts/record.mjs   (GITHUB_TOKEN is optional; it raises the rate limit)

import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
const cfg = JSON.parse(await readFile(new URL('data/apps.json', root), 'utf8'));
const csvUrl = new URL('data/downloads.csv', root);
const isApp = new RegExp(cfg.asset_pattern);

async function releases(repo) {
  const out = [];
  for (let page = 1; ; page += 1) {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100&page=${page}`, {
      headers: Object.assign(
        { accept: 'application/vnd.github+json', 'user-agent': 'leyline-downloads' },
        process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {},
      ),
    });
    if (!res.ok) throw new Error(`${repo}: GitHub answered ${res.status}`);
    const batch = await res.json();
    out.push(...batch.filter((r) => !r.draft));
    if (batch.length < 100) return out;
  }
}

const count = (r) => (r.assets || []).filter((a) => isApp.test(a.name)).reduce((s, a) => s + (a.download_count || 0), 0);

const all = await releases(cfg.repo);
if (!all.length) throw new Error(`${cfg.repo} has no releases yet`);
all.sort((a, b) => Date.parse(b.published_at || b.created_at) - Date.parse(a.published_at || a.created_at));
const total = all.reduce((s, r) => s + count(r), 0);
const latest = count(all[0]);

const today = new Date().toISOString().slice(0, 10);
const lines = (await readFile(csvUrl, 'utf8')).trim().split('\n');
const header = lines.shift();
const rows = lines.filter((l) => l && !l.startsWith(`${today},`));
rows.push(`${today},${total},${latest}`);
rows.sort();
await writeFile(csvUrl, `${[header, ...rows].join('\n')}\n`);
const releaseList = all
  .slice()
  .reverse()
  .map((r) => ({ tag: r.tag_name, published: r.published_at || r.created_at, downloads: count(r) }));
await writeFile(new URL('data/releases.json', root), `${JSON.stringify({ updated: new Date().toISOString().slice(0, 19) + 'Z', releases: releaseList }, null, 2)}\n`);
// The README badge reads this through shields.io, so it shows the same count
// as the chart (app archives only) rather than every file on every release.
await writeFile(
  new URL('data/badge.json', root),
  `${JSON.stringify({ schemaVersion: 1, label: 'downloads', message: total.toLocaleString('en-GB') }, null, 2)}\n`,
);
console.log(`${today}: all releases ${total}, latest (${all[0].tag_name}) ${latest}`);

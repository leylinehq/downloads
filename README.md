<div align="center">

<img src="chart.svg" width="100%" alt="Leyline downloads over time">

</div>

Downloads of the [Leyline](https://github.com/leylinehq/leyline) app from its GitHub releases, with a marker where each version came out. Only the app archives (`.zip`) are counted, not the checksum files. Downloads from other places aren't included.

GitHub keeps a running count, not a history. So a workflow records the totals every three hours, keeps the last one of each day in [data/downloads.csv](data/downloads.csv), and redraws the chart. It also writes [data/badge.json](data/badge.json), which the downloads badge in Leyline's README shows, so the badge and the chart always agree.

To run it yourself: `node scripts/record.mjs && node scripts/chart.mjs`. `GITHUB_TOKEN` is optional and only raises the rate limit.

<div align="center">
<sub><a href="https://leylinehq.github.io/leyline/">Leyline</a> · Space Grotesk, Manrope and JetBrains Mono under the SIL Open Font License (<a href="fonts">fonts</a>)</sub>
</div>

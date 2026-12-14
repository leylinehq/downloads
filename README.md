<div align="center">

<img src="chart.svg" width="100%" alt="Leyline downloads over time">

</div>

Downloads of the [Leyline](https://github.com/leylinehq/leyline) app from its GitHub releases: every release together, and the newest one alone. Only the app archives (`.zip`) are counted, not the checksum files. Downloads from other places aren't included.

GitHub keeps a running count, not a history. So a workflow records the totals once a day in [data/downloads.csv](data/downloads.csv) and redraws the chart. Records start on the day of the first release. Before the first record, each line is drawn dashed, from zero on the release day.

To run it yourself: `node scripts/record.mjs && node scripts/chart.mjs`. `GITHUB_TOKEN` is optional and only raises the rate limit.

<div align="center">
<sub><a href="https://leylinehq.github.io/leyline/">Leyline</a> · Space Grotesk, Manrope and JetBrains Mono under the SIL Open Font License (<a href="fonts">fonts</a>)</sub>
</div>

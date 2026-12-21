# Release Receipt

[Explore Canada's GDP release history](https://coolcode.ca/releasereceipt/) · [Download every observation](https://coolcode.ca/releasereceipt/receipts.csv) · [Versioned datasets](https://github.com/jsdyer/releasereceipt/releases)

<!-- coolcode:guide -->
Try January 2026 in goods-producing industries. Statistics Canada initially reported growth, raised its estimate and then reported a decline for that same month. Select a dot to open its bulletin. Filter the comparison to find other reversals or months that returned to the original figure. The pay and prices chart compares annual changes in weekly earnings and CPI across Canada. Follow the underlying series by RSS or check a public vector on your device.
Choose a cutoff date to replay GDP releases and rankings. CPI and earnings use the date each version was first saved here.
Explore releases back to March 2015. Try April 2020, then open a calculation to see how the growth rate follows from the two GDP levels in that release.
Open an all-items CPI link from Data Drawer. Compare the index in the selected month with its level one year earlier using only versions saved by the capture time. Follow Return to Data Drawer to revisit that period.
<!-- /coolcode:guide -->

## Replay and compare

Choose a reference month and industry. **Start replay** sets the archive cutoff to the first available table for that month. Earlier and Later step through its publication dates. A month at the edge of the archive may lack its original table. The count includes all available publication dates, but the rate, paper trace, GDP history and rankings stop at the cutoff. Use full archive to restore all releases. Moving the cutoff also changes which captured CPI and earnings values are available in the dated view.

Under **How often did the estimate change?**, choose a reference year to narrow the list and rescale the growth marks to that year's comparable months. Combine it with the direction and ordering filters. The comparison link includes the year when one is selected. Existing links default to all years.

For example, Canada's June 2026 growth was +0.3% in the August 28 release and +0.4% in the September 29 release. Each table describes that same June relative to May. More complete survey and administrative information and seasonal adjustment can change an estimate. As a result, a change to a historical estimate does not imply a second change in economic activity on the publication date.

[August 28 bulletin](https://www150.statcan.gc.ca/n1/daily-quotidien/260828/dq260828b-eng.htm) · [September 29 bulletin](https://www150.statcan.gc.ca/n1/daily-quotidien/260929/dq260929a-eng.htm)

## Recheck a Data Drawer chart

[October 2026 in Nova Scotia](https://coolcode.ca/releasereceipt/?vectorAt=41691513&period=2026-10&captured=2026-12-13T04%3A35%3A19Z&from=2025-10#observed) shows 168.8 rising to 178.8, or +5.9% over a year. The timestamps are the two tools’ own archive times, separate from StatCan release times. The selected CPI table stops at the incoming UTC second. Changing the saved series or cutoff exits the linked comparison. GDP still follows the GDP cutoff. If either index was unavailable then, no change is calculated.

The public link carries the vector, reference month, UTC capture and optional chart or date-range keys. No saved watchlist is shared. To add another all-items vector from table 18-10-0004-01, check its geography and base, register it in the public watchlist and pair its numeric ID with the Data Drawer area code in `web/drawer.mjs` and Data Drawer’s `web/cpi-receipt.mjs`. Rebuild both and test both directions on the same month.

## Reading the charts

- [January 2026 goods production](https://coolcode.ca/releasereceipt/?sector=goods&month=2026-01#estimate) tracks **one month** through successive publications. Dots have equal spacing in release order. Choose a release to read the exact publication date, the change since the preceding bulletin and the source table.
- [Growth reversals](https://coolcode.ca/releasereceipt/?sector=goods&filter=flip#compare) require opposite nonzero signs in the first and latest archived estimates. A move to or from zero stays outside this filter. The separate “changed and came back” filter finds matching endpoints with a different intervening value. Counts require at least two releases including the first. Newer months have shorter histories. Each row uses the same scale within the selected group.
- [Did pay keep up with prices in Nova Scotia?](https://coolcode.ca/releasereceipt/?region=Nova+Scotia&period=2026-09#pay-prices) compares year-over-year percentage changes in the [all-items CPI](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1810000401) and [average weekly earnings](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1410022301). The default is the most recent shared comparison month. Select a point to see the underlying figures. Both series use the latest saved observation for each reference month. Missing inputs break the line. The gap subtracts the annual rates before rounding. Earnings include overtime, exclude unclassified businesses and are seasonally adjusted. CPI is unadjusted. Changes in hours or the mix of jobs can move the average. Individual purchasing power varies. The territorial capitals have CPI only.

## Coverage and data dictionary

The archive begins with the March 3, 2015 release. The first complete history is December 2014. [Replay April 2020](https://coolcode.ca/releasereceipt/?sector=all&month=2020-04#estimate) and try setting the cutoff to July 31, 2020.

The 128 releases through September 2025 come from [Statistics Canada real-time table 36-10-0491-01](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3610049101). Choose its Release dimension by publication_date. For each sector we take that vintage’s last seven monthly seasonally adjusted annualized GDP levels, divide each by the preceding month, subtract one and multiply by 100. Rates use one decimal place. Earlier base years differ. We never divide levels across releases. In receipts.json, method "derived" distinguishes these releases, vectors identifies the official series and levels stores seven levels in millions of chained dollars per group. Their article and table fields point to the real-time table. The CSV identifies them by source_table.

Starting October 31, 2025, the archive uses the printed rates in The Daily. All 252 values in the original 14 releases matched our calculation from levels for the same vintages. Rounded levels and benchmark changes can affect historical rates. This six-month window captures early revisions only.

 Each bulletin covers six reference months and three national aggregates. The earliest five months can have later estimates even when the first publication predates this archive. Publication dates, reference months and latest source check are displayed independently in the explorer. Source tables give seasonally adjusted growth at basic prices in chained volume terms. Each snapshot covers the six months printed in that bulletin. Longer-term benchmark revisions and advance estimates in the article text fall outside this collection.

| CSV column | Meaning |
| --- | --- |
| reference_month | Calendar month of economic activity, YYYY-MM |
| industry_group | all, goods, or services, as labelled in the source table |
| publication_date | Date Statistics Canada published this vintage |
| publication_stage | First table for the newest month in a release, later table for the previous five |
| monthly_growth_percent | Real GDP change from the preceding month, rounded to one decimal in the source |
| source_table | Daily source or real-time table, with publication_date identifying the vintage |

The JSON groups rows by bulletin, with each array running from oldest to newest month. A published -0.0 and 0.0 have the same numerical value here. The rank uses the absolute percentage-point difference at displayed precision and requires a first and at least one later table. The current selection is reflected in the address for sharing. Browsing uses saved public observations and the site's shared visit counter.

## Maintenance

The historical prefix is fixed. To reproduce it, run `python3 scripts/vintages.py` from the repo root, then verify the diff. It reads the release dimension with StatCan WDS getCubeMetadata and batches the three GDP series by release using getDataFromCubePidCoordAndLatestNPeriods. It rejects missing months, units or changed overlap with The Daily. The normal twice-weekly job keeps adding current releases as before. No FRED or ALFRED data enters this project.


The scheduled Pages workflow reads Statistics Canada’s key-indicator release calendar twice a week. It selects the latest published monthly GDP-by-industry bulletin and follows its previous-release links until it reaches an existing bulletin. A changed table layout or missing month fails the refresh, preserving the last working deployment. The workflow regenerates the long-format CSV, checks the build and browser interactions, then saves the verified update and deploys it. A manual run of **Browser tool · Check and publish** also refreshes the archive.

Run locally with Python 3.11+ and Node.js 20+:

```sh
python3 scripts/refresh.py
python3 scripts/dataset.py
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m http.server --directory dist
```

## Publishing a citable snapshot

Open [Publish dataset release](https://github.com/jsdyer/releasereceipt/actions/workflows/dataset-release.yml), click **Run workflow**, select **main**, and enter an unused version such as `2026.11.22.1`. Supply only the version number. If the version already exists, the manual run explains the collision and stops. Start a fresh run to choose a different version. Pushing a new version in `dataset-version.txt` also publishes it. Repeat pushes of an existing version leave that release intact.

A successful new release has a link in the run summary. Open it to see the matching `dataset-<version>` tag and an attached ZIP with the CSV, JSON, source licence, this dictionary and SHA-256 checksums.

To mint DOIs for future versions, sign in at [Zenodo's GitHub settings](https://zenodo.org/account/settings/github/), click **Sync now**, find **jsdyer/releasereceipt**, and turn on its repository switch before publishing a new GitHub release. Zenodo archives the tagged repository with the data under `web/`. Its resource type, attribution and licence are set by `.zenodo.json`. Inspect the resulting record for the assigned DOI. The HTML explorer also publishes Schema.org Dataset metadata with direct CSV and JSON distributions for dataset search engines.

## Attribution

Adapted from Statistics Canada, The Daily, Monthly gross domestic product by industry, publication and reference dates as shown in the dataset. This does not constitute an endorsement by Statistics Canada of this product. [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) · [Original tables](https://doi.org/10.25318/3610043401-eng)

<!-- schedule-reliability -->
## Schedule reliability

Public GitHub repositories can have scheduled workflows disabled after 60 days of inactivity. A separate weekly [schedule guard](.github/workflows/schedule-guard.yml) calls GitHub's enable-workflow API for an explicit list of refresh workflows and itself. It can restore workflows disabled for inactivity, preserves manually disabled workflows, and runs independently of collection failures.

This is an interim mitigation, not a scheduling guarantee: GitHub does not document active-workflow renewal as a permanent exemption, and scheduled runs can be delayed or dropped. The independent watchdog uses the centrally maintained [scheduler registry](https://github.com/jsdyer/jsdyer.github.io/tree/main/data/operations). An installed watchdog automatically downloads registry updates; its deployment and runtime health must be checked separately. The guard does not collect data, create dummy commits, or change source/check timestamps; successful collection and published data freshness still need monitoring.
<!-- /schedule-reliability -->

## Personal StatCan watchlist

The new panel retains observed vintages for 25 configured CPI and earnings series, including Canada, all ten provinces and explicitly labelled territorial-capital CPI. Published RSS is `https://coolcode.ca/releasereceipt/feed.xml`; per-series feeds use `feeds/v<VECTOR>.xml`. Copy one into Feed Harbour, or export the followed public feeds as OPML for a compatible reader. An initial-capture event is explicitly labelled; it is not falsely presented as the original release. Public history begins with the first collector capture. Changes outside the configured 36 latest periods cannot be detected, but already captured periods never expire.

Follow/unfollow selections persist in `coolcode:releasereceipt:watchlist`. Any valid public vector can be checked with Statistics Canada's CORS-enabled Web Data Service. The request sends only its vector number; its successive manually checked vintages stay on the visitor's device. Custom vectors have no background scheduler, public feed or inferred calendar. Export/import JSON backs up follows and locally observed values. An imported file does not trigger source requests. Storage failures are reported and do not silently truncate history.

The upcoming calendar is captured from the [official major economic release schedule JSON](https://www.statcan.gc.ca/en/developers/schedule-key_indicators-eng-json). Only configured title matches are associated with series. ICS exports use all-day dates and state the normal 08:30 Eastern release time; midnight markers in the source are ordering fields, not release times. Dates may change. Source release time, reference period and observed-at time are separately displayed. The API `issueDate` is not used as a release date because it is the cube's first publication date. Suppression/status symbols, source scale factors and units are preserved.

### Expand or customize

Edit `config/watchlist.json` to add a verified StatCan vector and its 8-digit table, clear label, exact geography, source unit and optional official calendar title prefix. Set `latest_periods` (1–240) and maximum series count; defaults do not cap visitor custom lookups. Use the [WDS guide](https://www.statcan.gc.ca/en/developers/wds/user-guide) and the source CSV's VECTOR column to verify each combination. Run `python scripts/watchlist.py`, test/build and commit its JSON/RSS output. Removed public vectors keep historical data/feed archives and are labelled inactive. A failed source/calendar validation stops before updating output. Scheduled collection remains Tuesday/Friday 17:31 UTC and includes the original GDP archive, vector watchlist and calendar. `watchlist.json.checked_at` independently probes this new collection. No API key or Worker change is required.

The date control limits the GDP release list before grouping, exporting and comparing. Share it with `?sector=goods&month=2026-01&asof=2026-05-31#estimate`. The observed series table uses UTC capture days in the scheduled watchlist archive. Its source link opens the full Statistics Canada table. No extra collection is required.

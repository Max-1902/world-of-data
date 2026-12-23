# GDP nowcast beyond the EU: protocol (written 2026-12-23, before any accuracy was computed)

Question: does the bridge model the app already uses for the 27 EU members (`src/utils/nowcast.ts`) beat "same as last
quarter" in other economies?

What was looked at before writing this: only which economies have each series and from when to when. No nowcast error for
any of the economies below had been computed.

## Data

Both series from the OECD's public SDMX API (free, no key), current vintage, **not real-time**:

- Target: real GDP growth on the previous quarter, %, seasonally adjusted (`DSD_NAMAIN1@DF_QNA_EXPENDITURE_GROWTH_OECD`,
  B1GQ, transformation G1).
- Input: industrial production excluding construction, seasonally and calendar adjusted index
  (`DSD_STES@DF_INDSERV`, PRVM, BTE).

Economies: every non-EU economy whose OECD production index starts in 1995 and is still being published: Brazil,
Canada, Chile, Colombia, India, Israel, Japan, Mexico, Norway, South Korea, Türkiye, United Kingdom, United States (13).
Left out by that rule: Switzerland (monthly index starts in 2010), Iceland (ends in 2018), Russia (ends in 2021).

## Design

Nothing is re-tuned. Model, baseline, minimum training sample (32 quarters), scoring periods (2005–2014, 2015 on),
exclusion of 2020-Q1 to 2021-Q4 and the headline rule are the ones in `src/utils/nowcast.ts`, used unchanged: the model
is a country's headline only if its root-mean-square error is below the baseline's in **both** periods, each with at
least 12 quarters, at the number of production months known. Otherwise "same as last quarter" is the headline.

All 13 economies are added to the panel whatever the result, each with its own backtest table. No economy is dropped for
scoring badly.

## Reported regardless of the result

For each economy and for 1, 2 and 3 known months: quarters scored, both errors in both periods, and pass or fail.
The result is descriptive: 13 economies are tested without a correction for
multiple testing, so one or two could pass by luck.

## Not claimed

A pass is not a real-time result (today's revised figures are used) and says nothing about turning points.

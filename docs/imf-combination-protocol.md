# IMF and combined forecasts: protocol (written 2026-12-30, before any accuracy was computed)

Question: the shipped headline forecasts are AR(2) for GDP growth and "no change" for inflation and unemployment
(`src/utils/forecastPolicy.ts`). Would the IMF's World Economic Outlook (WEO) forecast, or an equal-weight average of it
and the shipped one, have been more accurate?

Known before writing this: the earlier backtest found that the IMF's October WEO beats AR(2) for GDP growth in 142 of
185 economies, so a GDP pass for the IMF is expected. No error of the average had been computed, nor any IMF error for
inflation or unemployment. Only the availability of the WEO editions on DBnomics had been checked.

## Data

- Actuals and the shipped models' input: World Bank `NY.GDP.MKTP.KD.ZG`, `FP.CPI.TOTL.ZG`, `SL.UEM.TOTL.ZS`, 217
  economies (`src/data/wb-economies.json`), current vintage, **not real-time**.
- IMF forecasts: the WEO editions as published, from DBnomics (`IMF/WEO:<year>-04` and `-10`; free, keyless),
  subjects `NGDP_RPCH`, `PCPIPCH`, `LUR`. These are real-time vintages.

## Timing

The origin year T is the last year with a World Bank value. That value is published around July of T+1.

- **Primary: the April WEO of T+1.** It is always older than the World Bank value the shipped model starts from, so
  the IMF never has the later information date.
- Secondary: the October WEO of T+1, which is what the app shows from October to April. It knows most of year T+1, so
  its advantage is partly information. Reported, but it does not decide.

Horizons are T+1, T+2 and T+3. Origins are T = 2007 to 2024, as far as editions and actuals exist.

## Candidates

- **IMF**: the WEO value for the target year. For unemployment the World Bank series is the ILO's modelled estimate and the
  WEO's is the national definition, so their levels differ. There the candidate is the World Bank value at T plus the
  change the WEO edition projects between T and the target year.
- **Average**: half the shipped headline forecast, half the IMF candidate. No weights are estimated.

The shipped forecast uses the shipped code, data up to T and its shipped minimum history (30 years; 15 for unemployment).
All models are scored on the same economy–origin pairs. An economy needs at least 5 scored origins in a period to count in it.

## Pass rule (per series; all must hold, against the shipped headline, primary timing)

1. The geometric mean across economies of the ratio of mean absolute errors is below 1 at all three horizons, in both
   origin periods (2007–2015 and 2016–2024).
2. One year ahead, the error is lower in more than half of the economies in each period.
3. One year ahead, the Diebold–Mariano test (HLN-corrected) across origin years on the yearly mean of absolute error,
   with errors capped at 20 percentage points so hyperinflations don't decide it, gives two-sided p < 0.05 / 6 = 0.0083.

If both candidates pass, the one with the lower one-year ratio over all origins is chosen. If none passes, the
headline stays as it is and the result is still published.

## Interval, if a candidate passes

The shipped interval's half-width is recentred on the new forecast and multiplied by one factor per horizon. The factor is set
so the interval holds 95% of outcomes for origins 2007–2015. What it then holds for origins 2016–2024 is the coverage the
app states.

## Not claimed

One-economy significance, real-time actuals, or any advantage over the IMF: if the average passes, it leans on the
IMF's forecast, and the app must say so.

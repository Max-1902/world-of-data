# I tested six growth indicators and none helped

Inflation, credit, the current account, unemployment, interest rates and world growth all move with GDP growth. It is easy to assume that adding them to a forecast makes it better.

I tested that for [World of Data](../README.md), a free, open-source economics dashboard. Under rules fixed in advance, none of the six improved a one-year-ahead forecast of GDP growth.

## The test

The baseline is deliberately plain: an AR(2) model, which predicts next year's growth from the last two years of the same country's growth. Each indicator was added to it, one at a time.

- **Data:** World Bank series, up to 191 economies depending on the indicator.
- **Forecasts:** made as if standing in each year from 1990 to 2024, using only data dated up to that year.
- **Two versions of each indicator:** one where every country gets its own effect, and one where all countries share a single effect.

To pass, an indicator had to do three things: lower the average error in both 1990–2009 and 2010–2024, help in more than half of the economies in each period, and clear a significance threshold tightened because twelve combinations were being tested. The rules were [written down](predictor-backtest-protocol.md) before any accuracy was computed, so I could not move the bar afterwards.

## The result

The table shows forecast error in 2010–2024 relative to the baseline. Below 1.00 is better than the baseline, above is worse.

| Indicator added | Own effect per country | One shared effect | Passed? |
|---|---|---|---|
| Inflation (change) | 1.018 | 1.001 | No |
| Private credit (change) | 1.042 | 1.002 | No |
| Current account | 1.024 | 1.004 | No |
| Unemployment (change) | 1.085 | 0.988 | No* |
| Real interest rate | 1.030 | 0.994 | No |
| World GDP growth | 1.064 | 1.035 | No |
| *Random noise, for comparison* | *1.038* | *1.001* | *No* |

\* Unemployment data starts in 1991, too late to score the first period, so it could not have passed. That is not evidence that it is useless.

Two of the shared-effect versions came in slightly under 1.00. Neither gap met the significance threshold. Leaving out 2020 moved the ratios only slightly.

The last row matters most. Adding pure random numbers gave about the same result as adding real economic indicators.

## Was the test able to find anything?

A test that never passes anything proves little, so I gave it a cheat: next year's actual growth, disguised as an indicator. It passed immediately, cutting the error to zero with a per-country effect and by nearly half with a shared one. The test can detect a real signal. It did not find one here.

## Why this might happen

These are interpretations, not things the test measured.

- Annual data gives each country only a few dozen points. Estimating one more effect from so few adds noise, which fits the per-country versions doing worse.
- Much of what an indicator says about next year may already be in the last two years of growth.

## What it does not show

- It does not show that inflation, credit or unemployment have no effect on growth.
- It covers one year ahead, annual data and one simple baseline. Quarterly data, longer horizons or combinations of indicators could behave differently.
- It uses today's revised data, not the figures available at the time. That tends to flatter models slightly.

The baseline is no triumph either. AR(2) has about 8% less error than assuming "same as last year", and the IMF's forecasts beat it in 142 of 185 economies.

## Check it yourself

The [protocol](predictor-backtest-protocol.md), the [full results](predictor-backtest-results.md) and the [code](../scripts/backtest-predictors.ts) are in this repository. If you think an indicator or a specification deserves a fair test, open an issue. The rules get written before the result.

# GDP nowcast beyond the EU: results

Run 2026-12-23 by `scripts/backtest-nowcast.ts` on the protocol in `docs/nowcast-extension-protocol.md` (written and committed first). OECD data, current vintage, not real-time.

Root-mean-square error in percentage points, bridge model vs "same as last quarter" (quarters scored). The model qualifies only if it is lower in both periods; 2020–21 is shown but not counted. 13 economies were tested without a correction for multiple testing.

Qualified: 9 of 13 with 1 month of production known, 10 of 13 with 2 months of production known, 10 of 13 with 3 months of production known.

| Economy | Months known | 2005–2014 | 2015 on | 2020–21 | Qualifies |
|---|---|---|---|---|---|
| Brazil (GDP 1996-Q2 to 2026-Q3, production to 2026-09) | 1 | 0.95 vs 1.50 (40) | 0.68 vs 0.80 (39) | 1.43 vs 6.76 (8) | yes |
|  | 2 | 0.70 vs 1.50 (40) | 0.72 vs 0.80 (39) | 1.60 vs 6.76 (8) | yes |
|  | 3 | 0.59 vs 1.50 (40) | 0.57 vs 0.80 (39) | 1.64 vs 6.76 (8) | yes |
| Canada (GDP 1995-Q1 to 2026-Q3, production to 2026-09) | 1 | 0.44 vs 0.65 (40) | 0.40 vs 0.66 (39) | 2.47 vs 8.29 (8) | yes |
|  | 2 | 0.39 vs 0.65 (40) | 0.37 vs 0.66 (39) | 2.77 vs 8.29 (8) | yes |
|  | 3 | 0.35 vs 0.65 (40) | 0.38 vs 0.66 (39) | 2.81 vs 8.29 (8) | yes |
| Chile (GDP 1996-Q2 to 2026-Q3, production to 2026-10) | 1 | 0.86 vs 1.04 (40) | 0.86 vs 1.37 (39) | 5.21 vs 8.60 (8) | yes |
|  | 2 | 0.72 vs 1.04 (40) | 0.89 vs 1.37 (39) | 5.15 vs 8.60 (8) | yes |
|  | 3 | 0.70 vs 1.04 (40) | 0.87 vs 1.37 (39) | 5.10 vs 8.60 (8) | yes |
| Colombia (GDP 2005-Q2 to 2026-Q3, production to 2026-09) | 1 | 0.78 vs 1.11 (7) | 0.66 vs 1.17 (39) | 4.29 vs 11.28 (8) | no |
|  | 2 | 0.74 vs 1.11 (7) | 0.65 vs 1.17 (39) | 4.82 vs 11.28 (8) | no |
|  | 3 | 0.71 vs 1.11 (7) | 0.65 vs 1.17 (39) | 4.84 vs 11.28 (8) | no |
| India (GDP 1996-Q3 to 2026-Q3, production to 2026-10) | 1 | 1.28 vs 1.84 (40) | 1.35 vs 0.92 (39) | 5.77 vs 22.79 (8) | no |
|  | 2 | 1.15 vs 1.84 (40) | 0.99 vs 0.92 (39) | 6.35 vs 22.79 (8) | no |
|  | 3 | 1.13 vs 1.84 (40) | 0.96 vs 0.92 (39) | 7.15 vs 22.79 (8) | no |
| Israel (GDP 1995-Q2 to 2026-Q3, production to 2026-09) | 1 | 0.90 vs 0.92 (40) | 1.44 vs 2.63 (39) | 4.05 vs 6.88 (8) | yes |
|  | 2 | 0.85 vs 0.92 (40) | 1.54 vs 2.63 (39) | 4.28 vs 6.88 (8) | yes |
|  | 3 | 0.88 vs 0.92 (40) | 1.39 vs 2.63 (39) | 4.15 vs 6.88 (8) | yes |
| Japan (GDP 1995-Q1 to 2026-Q3, production to 2026-10) | 1 | 0.86 vs 1.54 (40) | 0.79 vs 0.91 (39) | 2.24 vs 5.38 (8) | yes |
|  | 2 | 0.77 vs 1.54 (40) | 0.79 vs 0.91 (39) | 1.76 vs 5.38 (8) | yes |
|  | 3 | 0.70 vs 1.54 (40) | 0.74 vs 0.91 (39) | 1.77 vs 5.38 (8) | yes |
| Mexico (GDP 1995-Q1 to 2026-Q3, production to 2026-10) | 1 | 0.86 vs 1.52 (40) | 0.52 vs 0.83 (39) | 1.10 vs 14.36 (8) | yes |
|  | 2 | 0.77 vs 1.52 (40) | 0.41 vs 0.83 (39) | 1.22 vs 14.36 (8) | yes |
|  | 3 | 0.69 vs 1.52 (40) | 0.41 vs 0.83 (39) | 1.93 vs 14.36 (8) | yes |
| Norway (GDP 1995-Q1 to 2026-Q2, production to 2026-10) | 1 | 0.90 vs 1.32 (40) | 0.81 vs 1.36 (38) | 2.45 vs 3.97 (8) | yes |
|  | 2 | 0.84 vs 1.32 (40) | 0.65 vs 1.36 (38) | 2.46 vs 3.97 (8) | yes |
|  | 3 | 0.82 vs 1.32 (40) | 0.58 vs 1.36 (38) | 2.43 vs 3.97 (8) | yes |
| South Korea (GDP 1995-Q1 to 2026-Q3, production to 2026-10) | 1 | 1.30 vs 1.13 (40) | 0.70 vs 0.85 (39) | 1.37 vs 2.14 (8) | no |
|  | 2 | 0.95 vs 1.13 (40) | 0.58 vs 0.85 (39) | 0.91 vs 2.14 (8) | yes |
|  | 3 | 0.91 vs 1.13 (40) | 0.60 vs 0.85 (39) | 1.05 vs 2.14 (8) | yes |
| Türkiye (GDP 1995-Q2 to 2026-Q3, production to 2026-10) | 1 | 1.81 vs 2.91 (40) | 1.36 vs 2.45 (39) | 1.73 vs 11.25 (8) | yes |
|  | 2 | 1.65 vs 2.91 (40) | 1.22 vs 2.45 (39) | 1.00 vs 11.25 (8) | yes |
|  | 3 | 1.56 vs 2.91 (40) | 1.15 vs 2.45 (39) | 1.26 vs 11.25 (8) | yes |
| United Kingdom (GDP 1995-Q1 to 2026-Q3, production to 2026-10) | 1 | 0.75 vs 0.56 (40) | 0.57 vs 0.35 (39) | 6.28 vs 15.79 (8) | no |
|  | 2 | 0.71 vs 0.56 (40) | 0.57 vs 0.35 (39) | 6.55 vs 15.79 (8) | no |
|  | 3 | 0.71 vs 0.56 (40) | 0.56 vs 0.35 (39) | 6.80 vs 15.79 (8) | no |
| United States (GDP 1995-Q1 to 2026-Q3, production to 2026-11) | 1 | 0.52 vs 0.75 (40) | 0.41 vs 0.50 (39) | 1.76 vs 6.49 (8) | yes |
|  | 2 | 0.51 vs 0.75 (40) | 0.42 vs 0.50 (39) | 1.81 vs 6.49 (8) | yes |
|  | 3 | 0.51 vs 0.75 (40) | 0.43 vs 0.50 (39) | 1.90 vs 6.49 (8) | yes |

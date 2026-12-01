# Energy dashboard

`dashboard-energy` ("Energie" in the sidebar) holds two bespoke cards from `www/energy-panel/energy-panel.js`
(loaded through `www/panel-loader/panel-loader.js`), in the same style as the house and car panels:

1. `custom:energy-panel-card`: what is happening right now.
2. `custom:energy-history-card`: fixed periods (Today, Yesterday, 7 days, 30 days, 12 months) with totals, a chart,
   plain-language interpretation and where the electricity went.

All card text is Dutch with Belgian number and date formats (`LOCALE = "nl-BE"` in the file), whatever language
Home Assistant itself uses.

There is no date picker on purpose: the periods are fixed so nothing has to be filtered by hand. Home Assistant's
own Energy panel (sidebar "Energy") still has the free date range and the native Sankey and device graphs.

## Right now (`energy-panel-card`)

| Part | Source |
| --- | --- |
| House use now | inverter AC output + P1 power (import positive, export negative); includes the car |
| Story line | export → what the grid pays against the buy price, and a hint to run big loads; solar → share the sun covers; grid → cost per hour; 15-minute demand above 90 % of the month peak → peak warning |
| Flow | nested `custom:power-flow-card-plus` (sun, grid, house, car, gas today); built-in SVG until it loads |
| Capacity peak | `p1_meter_active_average_demand` against `capacity_peak_this_month` (the P1 month peak with the 2.5 kW minimum, which ignores last month's peak during a month's first quarter-hour; see [ev-charging.md](ev-charging.md)); billed peak (12-month mean) and capacity cost from the supplier entry; explains how the capacity tariff works |
| This month's bill | monthly power, gas and fixed cost; a month-end pace (from about day 4) compared with last month; this year and the supplier's year-end forecast for electricity, gas and water |
| Using power now | measured plugs and the car, sorted, plus "everything else" (house use minus the measured devices) |

Solar is read from the SMA inverter (`sensor.sb3_0_1av_41_570_grid_power`). `sensor.power_production_now` is the
Forecast.Solar estimate, not a measurement.

Supplier entities are found by suffix next to a marker entity (`_injection_price` for electricity,
`_current_price_per_m3` for gas, `_all_in_basis_rate` for water), so the EnergyVision switch on 2027-01-01 needs
no card edit. Any default entity can be overridden under `entities:`, and the device list under `devices:`
(`entity`, `name`, `icon`).

## Periods (`energy-history-card`)

| Tab | Window | Bars | Compared with |
| --- | --- | --- | --- |
| Today | midnight until now (the running hour from 5-minute statistics) | hours | yesterday up to the same full hour |
| Yesterday | the whole day | hours | the day before |
| 7 days | the last 7 full days, up to yesterday | days | the 7 days before |
| 30 days | the last 30 full days, up to yesterday | days | the 30 days before |
| 12 months | the last 12 full months, up to last month | months | the 12 months before (when there is data) |

The chosen tab is remembered per browser (`localStorage`). Today refetches every five minutes while visible. A failed load (for example while Core is still
starting and the energy commands do not exist yet) retries after 30 seconds.

Each period shows:

- a one-sentence summary (electricity, gas, all-in cost, per day or per month);
- four tiles: electricity used, own-sun share, gas (with the mean outside temperature), total cost,
  each with its change against the period before;
- a chart with three views: electricity (own sun used + bought above the line, sold below), gas, cost (bought
  electricity + gas above, sold below). Pointing at or tapping a bar shows that hour/day/month in numbers;
- next to the legend, today's buy, sell and gas prices ("Prijs nu"). Frank Energie Variabel has one price for every hour
  of a month and EnergyVision is fixed from 2027, so a price line over hours or days would be flat;
- in the 12-month view, a dotted strip under the bars with the average price paid per month (bought electricity per kWh,
  or gas per m³ in the gas view: cost statistic ÷ energy), on its own scale. Hollow dots mark months before
  2026-11-27, when the cost statistics used hand-typed tariffs;
- "What stands out": the change against the period before with the device that moved most, what the sun covered,
  what exporting earned against what it would have saved at home, the car's share, gas explained by the outside
  temperature, the busiest hour/day/month, and for Today the remaining and tomorrow's solar forecast;
- "Where the electricity went": the measured devices and "everything else";
- a folded "How to read these numbers" with the definitions.

### Data

All numbers come from long-term statistics through `recorder/statistics_during_period`. The sources are read from
the Energy dashboard settings (`energy/get_prefs`): grid import and export meters (both tariffs), solar, gas, and the
cost and compensation statistics Home Assistant keeps for them (`energy/info`, or the `_cost` / `_compensation`
entity next to each meter). A change in those settings needs no card edit; `sources:` overrides any list
(`imp`, `exp`, `sol`, `gas`, `imp_cost`, `exp_credit`, `gas_cost`, `temperature`).

| Figure | How |
| --- | --- |
| Electricity used | import + (solar − export), per bucket; the car is included when it charges at home |
| From own panels | (solar − export) ÷ used |
| Cost, all in | import cost − export compensation + gas cost (prices of that moment) + fixed fees: `daily_energy_fixed_cost` + capacity cost × 12 ÷ 365 per day, at today's rates |
| Devices | `devices:` list (`stat`, `name`, `icon`, `car: true` for the car); default: car, heat pump boiler, gas burner, washing machine, bathroom, espresso, Christmas tree |
| Temperature | mean of `sensor.outside_temperature` (statistics since November 2026) |

Costs before 2026-11-27 used hand-entered tariffs (about 18 % low), see [energy-prices.md](energy-prices.md).
`sensor.bizzylectric_energy_added` counts every charge the car reports, also at public chargers, so the car can
exceed the house in a month with road trips; the card says so instead of showing a share above 100 %.

Month statistics are slow on this install: Core reduces every hourly row, which took over a minute for two years of
twenty meters. The 12-month tab therefore reads each meter's cumulative `sum` at the 25 month boundaries (one hourly
row per meter, about 0.1 s) and takes the differences; the temperature comes from daily means. The cost statistics have gaps of
weeks (no rows in summer); a month whose boundary sum is missing even a week back is filled with
`recorder/statistic_during_period` (Core's change over a fixed period, which handles gaps), about 20 extra calls. Day and hour periods
use `change` directly (60 days of daily rows: about 0.4 s).

## Self-consumption

Solar energy used at home instead of exported, tracked by UI helpers so it has history and long-term statistics:

| Entity | Helper | What |
| --- | --- | --- |
| `sensor.solar_self_consumption` | template | `sensor.total_yield` (inverter lifetime) − `sensor.p1_meter_total_power_export`, kWh, `state_class: total` |
| `sensor.daily_solar_self_consumption` | utility meter, daily | of the above; `net_consumption` on, `periodically_resetting` off |
| `sensor.monthly_solar_self_consumption` | utility meter, monthly | same settings |
| `sensor.daily_solar_self_consumption_rate` | template | % of today's production used at home: self ÷ (self + `daily_power_export`); unknown below 50 Wh |
| `sensor.monthly_solar_self_consumption_rate` | template | same for the month, with `monthly_power_export` |

The source is `total`, not `total_increasing`, and the meters use net consumption, because the inverter
reports less often than the P1 meter: while exporting, the difference dips a few Wh between inverter polls.
A meter that ignored those dips would count the recovery twice. The cards compute the same ratio from statistics
for each period.

## Changing the cards

Both cards are in one file, one `&src=/local/energy-panel/energy-panel.js` on the shared panel-loader resource
(`/local/panel-loader/panel-loader.js?v=2&src=...`; see that file for why it must stay one resource). The loader
keys the browser cache on the file's ETag, so a deployed edit shows up on the next reload; no `?v=` bump.
The dashboard export to `lovelace-dashboards/dashboard_energy.yaml` runs on
`sensor.lovelace_dashboard_energy_last_updated` (filesize entry for `.storage/lovelace.dashboard_energy`).

Chart colours are validated for colour-blind separation per theme (light and dark sets in `HISTORY_STYLE`): own sun
amber, bought blue, sold green, gas coral.

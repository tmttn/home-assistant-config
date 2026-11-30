# Energy dashboard

`dashboard-energy` ("Energie" in the sidebar) leads with `custom:energy-panel-card`
(`www/energy-panel/energy-panel.js`, loaded through `www/panel-loader/panel-loader.js`), in the same
style as the house and car panels. Below it sit the native energy cards (date picker, usage, solar, gas, Sankey,
self-sufficiency and solar-consumed gauges, devices) and a 24-hour power graph.

## What the card shows

| Part | Source |
| --- | --- |
| House use now | inverter AC output + P1 power (import positive, export negative); includes the car |
| Story line | export → what each exported kWh would save at home (buy − injection price); solar → share the sun covers; grid → cost per hour; 15-minute demand above 90 % of the month peak → peak warning |
| Flow | sun → house, sun → grid (export), grid → house (import), house → car; dash speed follows the power |
| Today | `sb3_..._daily_yield` vs the forecast, `daily_power`, `daily_power_export`; self-sufficiency (own solar ÷ (own solar + bought)) and own-solar use (`daily_solar_self_consumption_rate`); this month's own-solar use (`monthly_solar_self_consumption` / `_rate`); cost = daily power + gas + fixed |
| Capacity peak | `p1_meter_active_average_demand` against `p1_meter_peak_demand_current_month`; billed peak (12-month mean) and capacity cost from the supplier entry |
| This month | monthly power, gas and fixed cost, total vs last month; year-to-date and year-end forecast for electricity, gas and water |
| Drawing power | measured plugs and the car, sorted, plus "everything else" (house use minus the measured devices) |

Solar is read from the SMA inverter (`sensor.sb3_0_1av_41_570_grid_power`). `sensor.power_production_now` is the
Forecast.Solar estimate, not a measurement.

Supplier entities are found by suffix next to a marker entity (`_injection_price` for electricity,
`_current_price_per_m3` for gas, `_all_in_basis_rate` for water), so the EnergyVision switch on 2027-01-01 needs
no card edit. Any default entity can be overridden under `entities:`, and the device list under `devices:`
(`entity`, `name`, `icon`).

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
A meter that ignored those dips would count the recovery twice. The native solar-consumed gauge on the
dashboard computes the same ratio from statistics for whatever period the date picker shows.

## Changing the card

The card is one `&src=/local/energy-panel/energy-panel.js` on the shared panel-loader resource
(`/local/panel-loader/panel-loader.js?v=2&src=...`; see that file for why it must stay one resource). The loader
keys the browser cache on the file's ETag, so a deployed edit shows up on the next reload; no `?v=` bump.
The dashboard export to `lovelace-dashboards/dashboard_energy.yaml` runs on
`sensor.lovelace_dashboard_energy_last_updated` (filesize entry for `.storage/lovelace.dashboard_energy`).

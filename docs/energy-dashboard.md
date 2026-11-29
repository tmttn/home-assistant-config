# Energy dashboard

`dashboard-energy` ("Energie" in the sidebar) leads with `custom:energy-panel-card`
(`www/energy-panel/energy-panel.js`, resource `/local/energy-panel/energy-panel.js?v=<VERSION>`), in the same
style as the house and car panels. Below it sit the native energy cards (date picker, usage, solar, gas, Sankey,
self-sufficiency and solar-consumed gauges, devices) and a 24-hour power graph.

## What the card shows

| Part | Source |
| --- | --- |
| House use now | inverter AC output + P1 power (import positive, export negative); includes the car |
| Story line | export → what each exported kWh would save at home (buy − injection price); solar → share the sun covers; grid → cost per hour; 15-minute demand above 90 % of the month peak → peak warning |
| Flow | sun → house, sun → grid (export), grid → house (import), house → car; dash speed follows the power |
| Today | `sb3_..._daily_yield` vs the forecast, `daily_power`, `daily_power_export`, self-sufficiency and own-solar use; cost = daily power + gas + fixed |
| Capacity peak | `p1_meter_active_average_demand` against `p1_meter_peak_demand_current_month`; billed peak (12-month mean) and capacity cost from the supplier entry |
| This month | monthly power, gas and fixed cost, total vs last month; year-to-date and year-end forecast for electricity, gas and water |
| Drawing power | measured plugs and the car, sorted, plus "everything else" (house use minus the measured devices) |

Solar is read from the SMA inverter (`sensor.sb3_0_1av_41_570_grid_power`). `sensor.power_production_now` is the
Forecast.Solar estimate, not a measurement.

Supplier entities are found by suffix next to a marker entity (`_injection_price` for electricity,
`_current_price_per_m3` for gas, `_all_in_basis_rate` for water), so the EnergyVision switch on 2027-01-01 needs
no card edit. Any default entity can be overridden under `entities:`, and the device list under `devices:`
(`entity`, `name`, `icon`).

## Changing the card

`/local/` is cached for 31 days: after editing the JS, bump `VERSION` and the `?v=` on the resource URL.
The dashboard export to `lovelace-dashboards/dashboard_energy.yaml` runs on
`sensor.lovelace_dashboard_energy_last_updated` (filesize entry for `.storage/lovelace.dashboard_energy`).

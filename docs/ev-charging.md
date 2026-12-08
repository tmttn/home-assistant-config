# EV charging (Bizzylectric)

All automations and helpers below live in Home Assistant storage (UI), not in this repo.
The car charges on **1 phase**: ~230 W per amp, 5 A up to the wall charger's max (13 A).

## Integration: Teslemetry

The car runs on the core **Teslemetry** integration (since 2026-11-10). It replaced the HACS
`tesla_custom` integration, which talked to Tesla's legacy Owner API that Tesla is phasing out.

- Subscription: Teslemetry **Access** plan, ~€32/year per vehicle. Includes streaming
  (Fleet Telemetry, no cost per update) and 500 command credits/month (command = 1, wake = 20).
  Extra credits: €2.70 per 2000, never expire. Usage is visible in the Teslemetry console.
- Credits ran out on 2026-12-08 at 22:21, four weeks into the plan (~500 used; 1–3 December alone
  ~235, three wakes included). The amps follow changed the amps almost every minute: it reacted to the
  P1 meter's momentary power, so house-load noise flipped the cap between 8 and 9 A, one credit per flip.
  Without credits every command fails (`Insufficient credits. Balance: 0`): the car keeps charging at its
  last amps and smart charging can no longer slow, pause or stop it. That night a grid session kept 12 A
  while 9 A fitted and set a new peak (4.8 → 5.0 kW). `sensor.teslemetry_command_credits` shows only the
  bought balance (it read 0 for weeks while the monthly allowance lasted), so it cannot warn ahead;
  **Energy: EV charging not responding** pushes once commands stop working. Since then the amps follow
  smooths, holds a dead band and settles 90 s after each change (see below). Extra credits were
  bought on 2026-12-09 (balance 3999 after the first command at 00:16).
- The Teslemetry virtual key must be paired with the car (`https://tesla.com/_ak/teslemetry.com`,
  opened on the phone with the Tesla app). Without it, commands such as charge current fail.
- Data streams, so no polling-interval changes are needed. The integration never wakes a
  sleeping car for data; commands do.
- Teslemetry gave its entity IDs an `outside_` (area) prefix. The ones the automations and
  dashboards use were renamed to `bizzylectric_*`; the rest keep the prefix.

### Entities used

| Entity | Meaning |
| ------ | ------- |
| `binary_sensor.bizzylectric_charge_cable` | Cable plugged in |
| `sensor.bizzylectric_charging` | Charging state enum: `starting`, `charging`, `stopped`, `complete`, `disconnected`, `no_power` |
| `switch.bizzylectric_charge` | Start/stop charging |
| `number.bizzylectric_charge_current` | Charge current (A). Its `max` attribute is the wall charger's limit (13 A here); every automation caps at it, because Teslemetry rejects higher values |
| `number.bizzylectric_charge_limit` | Charge limit (%) |
| `sensor.bizzylectric_charger_current` / `sensor.bizzylectric_charger_power` | Actual draw (A / kW) |
| `sensor.bizzylectric_battery_level`, `sensor.bizzylectric_ideal_battery_range` | Battery % and range |
| `sensor.bizzylectric_energy_added` | Energy added per session (kWh, `total_increasing`); Energy dashboard device. Teslemetry's *Charge energy added*, renamed to the old tesla_custom ID so the long-term statistics continue |
| `device_tracker.bizzylectric_location` | Location (`home` gates all charging logic) |
| `lock.bizzylectric_lock`, `cover.bizzylectric_vent_windows`, `binary_sensor.bizzylectric_*_window`, `cover.bizzylectric_trunk`, `cover.bizzylectric_frunk` | Goodnight check |

### Mapping from tesla_custom

| tesla_custom | Teslemetry |
| ------------ | ---------- |
| `binary_sensor.bizzylectric_charger` | `binary_sensor.bizzylectric_charge_cable` |
| attribute `charging_state: Complete` | `sensor.bizzylectric_charging` = `complete` |
| `binary_sensor.bizzylectric_charging` (on) | `sensor.bizzylectric_charging` = `charging` |
| `switch.bizzylectric_charger` | `switch.bizzylectric_charge` |
| `number.bizzylectric_charging_amps` | `number.bizzylectric_charge_current` |
| attribute `charger_amps_actual` | `sensor.bizzylectric_charger_current` |
| `sensor.bizzylectric_battery` | `sensor.bizzylectric_battery_level` |
| `sensor.bizzylectric_range` | `sensor.bizzylectric_ideal_battery_range` |
| `device_tracker.bizzylectric_location_tracker` | `device_tracker.bizzylectric_location` |
| `lock.bizzylectric_doors` | `lock.bizzylectric_lock` |
| `cover.bizzylectric_windows`, `binary_sensor.bizzylectric_windows` | `cover.bizzylectric_vent_windows`, `binary_sensor.bizzylectric_*_window` |
| `tesla_custom.polling_interval` | not needed (streaming) |

`tesla_custom` (integration, HACS repo and its three scripts) was removed on 2026-11-10 after a
verified plug-in pause and boost session on Teslemetry. Going back would mean reinstalling it and
logging in again; the old automation configs are in the ha-mcp `edits` backups of that day.

## Helpers

| Entity | Purpose |
| ------ | ------- |
| `input_boolean.ev_smart_charging` | Master switch for solar/night charging. Off = the car charges natively on plug-in. |
| `input_boolean.ev_charge_full_now` | Boost: keep the car charging up to its charge limit now (or from the next plug-in at home), at peak-safe amps. Turns itself off when the session ends. |
| `input_select.ev_charging_session` | Current session: `idle`, `solar`, `grid`, `boost`. Restart-safe state. `grid` = charging from the grid under the monthly peak: at night, or below the minimum battery at any time of day. Until 2026-11-28 this option was called `night`, which read oddly on a daytime top-up. |
| `input_number.ev_minimum_battery` | Floor (60 % since 2026-11-16, was 30 %): below it the car charges from the grid at once, day or night, up to this level; above it, daytime charging only uses solar surplus. |
| `input_number.ev_morning_target_battery` | Morning target: the battery has at least this much by the morning target time (default 50 %). |
| `input_datetime.ev_morning_target_time` | Time the morning target must be reached (default 06:00). |
| `binary_sensor.ev_morning_target_charge_needed` | Template helper: on once charging must start to reach the morning target in time. Assumes ~0.28 %/h per amp (measured 2026-11-10: ~12 A gave ~3.75 %/h) at the amps that fit under this month's peak minus 300 W and ~400 W house load (5 A up to the charger max), plus 30 min margin. At 13 A: 5 % → start 17:08, 15 % → 19:53, 25 % → 22:37. |
| `input_number.ev_minimum_solar_forecast` | Night fallback when the coming day's Forecast.Solar estimate is below this (default 8 kWh). |
| `sensor.ev_solar_surplus` | Template helper (since 2026-11-28): solar left over for the car, in W = car charging power (`sensor.bizzylectric_charger_current` × 230 W while charging) minus grid power (`sensor.p1_meter_active_power`). With the car off it equals the export. |
| `sensor.ev_solar_surplus_2_min_average` | Statistics helper: 2-min time-weighted average (`average_linear`) of `sensor.ev_solar_surplus`. The P1 meter shows ~1 kW spikes for 5 s every 20–40 s (an appliance cycling), which reset any `for:` timer on the raw value; the solar start/stop rules use this average. |
| `input_number.ev_solar_start_surplus` | A solar session starts once `sensor.ev_solar_surplus` stays above this for 5 min (default 500 W). |
| `input_number.ev_solar_stop_surplus` | A solar session stops once `sensor.ev_solar_surplus` stays below this for 10 min (default 200 W). |
| `sensor.capacity_peak_this_month` | Template helper (since 2026-12-01): this month's capacity-tariff peak in W, i.e. `sensor.p1_meter_peak_demand_current_month` with the 2.5 kW minimum. During a month's first 15 min, and while the P1 value has not changed since the month started, only the minimum counts (the meter still shows last month's peak then). Single source for every cap below and the peak pushes; see [Capacity tariff](#capacity-tariff). |
| `sensor.ev_peak_safe_charging_amps` | Template helper: highest amps that keep grid import under `sensor.capacity_peak_this_month` minus 300 W, capped at the charger's max. House load = grid minus `sensor.bizzylectric_charger_current` × 230 W while charging. |
| `sensor.p1_meter_active_power_1_min_average` | Statistics helper (since 2026-12-08): 1-min time-weighted average (`average_linear`) of `sensor.p1_meter_active_power`. The amps follow and the quarter projection read it, so a 5-second P1 spike no longer moves the amps. |
| `sensor.p1_quarter_projected_demand` | Template helper (since 2026-12-08): where this quarter-hour's average import ends if the last minute's grid power holds = `sensor.p1_meter_active_average_demand` + 1-min grid power (export counts as 0) × remaining seconds / 900. See [Capacity tariff](#capacity-tariff). |

## Automations

- **Energy: EV smart charging** — session state machine.
  - Solar (goal: never export): start once `sensor.ev_solar_surplus_2_min_average` stays above `ev_solar_start_surplus` (500 W)
    for 5 min, stop once it stays below `ev_solar_stop_surplus` (200 W) for 10 min. The car's minimum is 5 A
    (~1.15 kW, 1 phase), so with a small surplus the rest comes from the grid rather than exporting the surplus.
    Until 2026-11-28 a session only started after 5 min of >1.2 kW export and stopped after 10 min of >300 W import,
    so a 0.5–1.2 kW surplus was exported all day.
  - Night (22:00–07:00): when the battery is below the minimum or the morning target, or the forecast is below the minimum; ends at 07:00 once the battery is above the minimum and the morning target.
  - Minimum battery at any time (since 2026-11-16): plugged in at home below `ev_minimum_battery` (60 %), a grid
    session (session `grid`, peak-safe amps) starts at once, also during the day, and stops as soon as the battery
    is above the minimum and the morning target. The rest up to the charge limit (82 %) comes from solar surplus.
    Before, below the minimum the car only charged at night (22:00–07:00) or on the morning-target deadline.
    Changing the minimum while plugged in re-checks at once. At night with a good forecast the session now also
    stops at the minimum when that is above the morning target (trigger `battery_ok` on the target-reached stop).
  - Morning target (since 2026-11-15): plugged in at home with less than `ev_morning_target_battery`, the car reaches it by
    `ev_morning_target_time`. A grid session starts at 22:00, or earlier (at the price of day-rate power) as soon as
    `binary_sensor.ev_morning_target_charge_needed` turns on, also checked after an HA restart. When the coming day's
    forecast is at least the minimum, the grid session stops as soon as the target is reached, so the rest comes from
    solar; with a poor forecast it keeps charging until 07:00 as before.
  - Missed morning target (since 2026-11-16): plugged in too late or too low to make it (e.g. 16 % at 22:32 with a
    60 % target: 13 A ≈ 3.6 %/h gave 43 % by 06:00, 47 % by 07:00), the grid session no longer stops at 07:00 but
    keeps charging at peak-safe amps until the target is reached, then stops whatever the forecast. The night
    plug-in push estimates the battery at the target time (same ~0.28 %/h per amp model as the deadline sensor) and
    says when the target will not be made in time.
  - Boost: `ev_charge_full_now` on → charge until full, no sun/night rules, at peak-safe amps; charging is switched back on if it stops for 2 min. Turning it off returns to smart charging.
  - Boost peak guard: when even the 5 A minimum would set a new monthly peak
    (`sensor.ev_peak_safe_charging_amps` below 5 for 2 min, or already at boost start), charging pauses
    and a push (tag `ev_boost_paused`) says so. It resumes on its own once 6 A or more fits for 3 min
    (hysteresis 5/6 A, also checked after an HA restart); the push is cleared on resume or session end.
    A long pause can let the car sleep, so the resume command may cost a wake (20 credits).
  - Grid peak guard (since 2026-11-29): a grid session uses the same 5/6 A guard, but silently (no push).
    It pauses when 5 A no longer fits for 2 min and switches back on once 6 A fits for 3 min; a grid
    session that starts while 5 A does not fit waits paused. Before this, a grid session sat at the 5 A
    floor and could set a new peak, e.g. cooking during an evening session early in the month.
  - Plugged in at home with no need → native charging is paused and a push
    (`notify.all_iphones`, tag `ev_plugged_in`) offers **Nu volladen** (`EV_CHARGE_FULL`), which turns boost on.
  - Every plug-in at home gets one push on tag `ev_plugged_in` (since 2026-11-15; before, only the paused
    case did, so a plug-in that started a grid session stayed silent): paused waiting for sun, charging
    now on solar (start amps), charging now in a grid session (battery, the reasons: below minimum /
    below morning target / poor forecast / deadline, and whether it stops at the target or runs to 07:00),
    or charging full under boost. Solar and grid pushes also offer **Nu volladen**.
    Bodies stay short (~150-200 chars, since 2026-11-28): iOS cut the ~330-char grid push off before
    its end in the expanded view. No closing question; the **Nu volladen** button says it. Equal minimum
    and morning target read as one clause. By day (07:00-22:00) the grid push only names the minimum: the
    morning target only when it raises the stop level (target > minimum) or the deadline started the
    session, and never the solar forecast (by day the session stops at the minimum whatever the sun).
  - Ends on unplug, `complete`, car leaving home.
- **Energy: EV charging amps follow** — every minute in solar/grid/boost sessions: amps += (target − grid) / 230 W,
  up ≤3 A/min, never below 5 A or above the charger max. Target 0 W rounded to the nearest amp (solar, since
  2026-11-28; was −100 W rounded down, which left up to ~330 W export) or the peak cap (grid, boost).
  Each change is one Teslemetry command credit, so since 2026-12-08 (after the credits ran out, see above):
  - grid = `sensor.p1_meter_active_power_1_min_average`, not the momentary P1 value;
  - no change within 90 s of the previous one (the average still holds the old amps);
  - grid/boost dead band: down at once, up only with ≥ 2 A headroom and then by headroom − 1, so the
    amps no longer flip 8 ↔ 9 A on house-load noise;
  - down steps start from the actual current (`sensor.bizzylectric_charger_current`), and no up step while
    the car draws more than 1 A less than it is set to (it limits itself, e.g. near the charge limit);
  - quarter budget (grid/boost): the target drops below the cap when this quarter already used more than its
    share, so that the quarter still ends under it: target = min(cap, (cap − average so far) × 900 / remaining s),
    between 10 s and 13 min into the quarter.
- **Energy: EV charging not responding** (since 2026-12-08) — push (`notify.all_iphones`, tag `ev_not_responding`,
  time-sensitive, passive in sleep mode) when, during a solar/grid/boost session at home, the car has drawn more
  than `sensor.ev_peak_safe_charging_amps` for 5 min. The amps follow lowers within ~2 min and the 5/6 A guard pauses
  within 2, so 5 min over means Teslemetry refuses commands (credits used up) or cannot reach the car. Advises pausing
  in the Tesla app (that costs no credits). Uses the actual current, so a car drawing less than it is set to never
  triggers it. Max one push per 3 h.
  The trigger is a template (`charger current > peak-safe amps`, for 5 min), not `numeric_state` with
  `above: sensor.ev_peak_safe_charging_amps`: a `numeric_state` trigger only re-evaluates when its own entity
  changes, never when the threshold entity does. On 2026-12-08 23:27–23:37 the house load dropped the peak-safe
  amps to 6–7 A under a steady 12 A, and the first version (numeric_state) stayed silent.
- **Energy: average demand too high** — the capacity-peak push; see [Capacity tariff](#capacity-tariff).
- **Energy: EV charging amps too high** — push (`notify.all_iphones`) when the car charges at home above `sensor.ev_peak_safe_charging_amps` for 3 min while charging natively (`idle`), with a button to lower to the peak-safe amps or to pause. Boost no longer pushes here: it pauses itself. Max one push per 30 min.
  Template trigger since 2026-12-09 for the same reason: the old `numeric_state` trigger on the set amps missed
  house load rising under unchanged amps.
- **Energy: EV charging amps too high actions** — handles `EV_LOWER_AMPS` / `EV_PAUSE_CHARGING`.
- **Energy: grid export too high** — skips its nag while smart charging can absorb the surplus.

## Car dashboard

The **Car** dashboard (`dashboard-car`, sidebar, since 2026-11-29) shows everything above on one page.
It opens with the [Tesla Fleet Card](https://github.com/MrNickIE/tesla-fleet-homeassistant)
(`custom:tesla-fleet-card`, Marketplace custom repository) in a one-column section: Tesla-app photos of the
car, a top-down controls view with tyre pressure, lock, frunk and boot, plus climate, charging and
location panels. Teslemetry names its entities like the official `tesla_fleet` integration, so the card
runs with `prefix: bizzylectric_` and `integration: tesla_fleet`; `entities:` maps the three that differ
(`range` → ideal range, `energy_added`, `windows_cover` → vent windows).

The card ships no black Model Y, so the photos are its red pre-refresh pack recoloured to black, served
from `/config/www/tesla-fleet-pack/black/models/y/red/app/`. That folder is **not in git** (Tesla's images,
public repo; listed in `.gitignore`), and the path deliberately ends in `models/y/red/app`: the card keys
its wheel, cable and charge-port calibration on that substring. To rebuild it, take the seven JPEGs from
`images/models/y/red/app` in the card's repo and map red-dominant pixels onto glossy black (keep the red
channel as shading).

Next to it (three columns) is `custom:car-panel-card` (`www/car-panel/car-panel.js`, no dependencies, same look as
the house-panel cards on Overview). Its text is Dutch with nl-BE number and date formats, like every panel card:

- **Battery**: big % and range, a bar with marks at the minimum, the morning target (with its time) and
  the charge limit; the fill takes the session colour (sun / grid / boost) and moves while charging.
- **Session**: Rust / Zon / Net / Boost, a headline and one sentence on *why*, built from the same rules
  as the automations (below minimum, deadline start, poor forecast, waiting for 500 W surplus, boost paused
  on the peak, ...), plus amps, kW, "vol om" (full at) and energy added.
- **Controls**: Slim laden (smart charging), Nu vol laden (boost), the car's charge switch (only when plugged in at
  home) and Voorverwarmen (preheat). Tap toggles, long-press opens more-info.
- **Power**: solar, grid import/export and car, import against the month peak with the cap (peak − 300 W),
  charge current against the peak-safe amps and the charger max, and the 2-min surplus with the start/stop
  thresholds.
- **Plan**: minimum, morning target, limit, sun left today and tomorrow (poor/good against the minimum
  forecast), and whether the deadline start is on. Each row opens its helper.
- **Car**: lock, doors/windows/trunks, cabin and outside temperature, Sentry, tyre pressure in bar
  (red below 2.2), odometer, software update.

Below it: 24-hour graphs (battery, car vs solar power, session and cable timeline), energy charged per day
(30 days, statistics of `sensor.bizzylectric_energy_added`) and comfort tiles (climate, defrost, Sentry).

Every entity in the card has a default in `DEFAULTS` and can be overridden under `entities:` in the card
config. The card loads through the panel loader (`www/panel-loader/panel-loader.js`), which keys the browser
cache on the file's ETag, so a deployed edit shows up on the next reload without a `?v=` bump. The dashboard exports to
`lovelace-dashboards/dashboard_car.yaml` through `sensor.lovelace_dashboard_car_last_updated`.

## Capacity tariff

Flemish grid costs include a capacity tariff on the highest 15-minute average import of each month
(`sensor.p1_meter_peak_demand_current_month`, minimum 2.5 kW). Grid and boost charging stay
300 W under that peak, so charging the car never raises it. Every cap and peak warning reads the peak
through `sensor.capacity_peak_this_month` (template helper, since 2026-12-01): the P1 peak with the
2.5 kW minimum, ignoring the value during a month's first 15 minutes and while it has not changed since
the month started. The P1 meter keeps reporting last month's peak until the first quarter-hour is done:
on 2026-12-01 it showed November's 6725 W until 00:14:32, so a grid session kept charging at 13 A
and set December's peak at 3.3 kW in the very first quarter-hour. When even 5 A does not fit (early in the month, when
the peak is still near the 2.5 kW minimum, plus a big load such as the oven), boost and grid sessions pause instead of setting a new peak.
At the start of a month the cap drops to 2.2 kW, so with ~300–600 W night load the car charges at
~7–8 A instead of 13 A; `binary_sensor.ev_morning_target_charge_needed` already plans with those amps.
A solar session is not guarded: at the 5 A floor it tops up from the grid until the surplus has been
below 200 W for 10 min.
Native charging (smart charging off, session `idle`) is not steered; it only gets the amps-too-high push.

### Peak warning

`sensor.p1_meter_active_average_demand` is the energy imported so far this quarter divided by 15 min
(it climbs from ~0 at each boundary; at 22:47:51 on 2026-12-08, 171 s in at a steady 5283 W, it read
1002 W = 5283 × 171 / 900). It therefore only crosses the peak once the new peak is certain: the old
warning fired at 22:44:19 for the quarter that ended at 22:45. The meter resets it about 1 s before the
boundary (22:44:59 on HA's clock).

**Energy: average demand too high** (rewritten 2026-12-08) warns on `sensor.p1_quarter_projected_demand`
instead: above `sensor.capacity_peak_this_month` for 2 min, re-checked 3 min into every quarter, above a
4 kW floor (quiet first days of the month), someone home, no vacation. At most one push per quarter, to the
nearest phone, critical (passive in sleep mode). Before pushing it asks whether the car alone is the excess:
the projection without the car for the rest of the quarter = average so far + (1-min grid − car current × 230 W)
× remaining / 900, at least 100 W under the peak.

- Car is the excess, session solar/grid/boost → **no push**: the amps follow and the 5/6 A guard slow or pause
  the car; **Energy: EV charging not responding** pushes if they cannot.
- Car is the excess, session `idle` (native charging) → push "vertragen of pauzeren houdt het onder de piek"
  with **Verlaag naar N A** / **Pauzeer laden** (`EV_LOWER_AMPS` / `EV_PAUSE_CHARGING`, handled by
  *Energy: EV charging amps too high actions*).
- House load alone is too much → push "verminder het verbruik", with "ook zonder de auto" when the car charges.

Replay of 2026-12-08: from 22:31:39 the house drew ~2.5 kW next to the car's 12 A (peak-safe 9 A), so
the projection passed 4.8 kW around 22:32 while the house alone stayed at ~2.7 kW. The new rules keep the
peak push silent and send *not responding* at ~22:36:40, eight minutes before the quarter closed.

## Car comfort and reminders

Helpers: `input_boolean.ev_preheat_tomorrow` (armed by Tanja's answer), `input_datetime.ev_preheat_departure`
(time only, default 06:35, Tanja's early-shift departure) and `input_number.ev_plug_reminder_below` (50 %).

- **Car: ask Tanja to preheat the Tesla tomorrow** — 20:30, car home: if the hourly forecast is below 8 °C
  around the departure time, push to Tanja only (`notify.mobile_app_t_phone`, tag `ev_preheat`) with
  **Ja, voorverwarmen** (`EV_PREHEAT_YES`) / **Nee** (`EV_PREHEAT_NO`). Her shifts vary (early on some days, afternoon
  on others), so it asks instead of following the workday calendar.
- **Car: handle the preheat answer** — sets `input_boolean.ev_preheat_tomorrow`.
- **Car: preheat the Tesla before departure** — 20 min before the departure time, when armed and the car is home:
  `climate.bizzylectric_climate` → `heat_cool`, plus `switch.bizzylectric_defrost` below 3 °C outside. The car is on
  the charger, so the heat comes from the grid. If the car has not left within 65 min, climate goes off and Tanja
  gets a plain push (`notify.send_message` on `notify.tanja_iphone`). About 21 command credits per morning (wake + command).
- **Energy: EV plug reminder** — 21:00, or 15 min after the car parks at home until 23:30: push (`notify.all_iphones`, tag
  `ev_plug_reminder`) when the cable is out and the battery is below `ev_plug_reminder_below`. Without the cable
  smart charging cannot use tomorrow's sun.
- **Car: announce the Tesla is almost home** — template trigger on `device_tracker.bizzylectric_route` = `home`
  (Teslemetry fills it from the navigation destination) and `sensor.bizzylectric_time_to_arrival` ≤ 10 min:
  TTS on the Kitchen Display. Only when someone is home, sleep mode off, 07:00–22:00. Without navigation there is
  no ETA, so no announcement.
- **Security: Tesla Sentry follows the alarm** — see [security-alarm.md](security-alarm.md#tesla-sentry).

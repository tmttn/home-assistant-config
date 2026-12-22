# Home routines

UI automations (in `automations.yaml`, not in this repo) added on 2026-11-14.

## Weather: coat advice on school mornings

First movement in the kitchen between 08:00 and 08:30 on workdays (`binary_sensor.workday_sensor`), someone home and
sleep mode off, once per day: the Kitchen Display says how warm Marthe should dress for the school run to Talentenhuis
Beverst and whether rain comes before pick-up. It reads the hourly forecast (`weather.get_forecasts`) for 08:00–15:30
(Wednesdays 12:30) and uses the "feels like" temperature: below 3 °C winter coat with hat and gloves, below 10 °C warm
coat, below 16 °C light jacket. Rain from 0.2 mm/h names the hour; gusts from 50 km/h add a wind warning. It waits for
movement because nobody is downstairs yet at 08:00 sharp (first movement on school days is around 08:10). School
holidays are not in the workday sensor, so it can also speak on holiday weekdays when someone is in the kitchen before
08:30.

## Climate: ventilation advice

`automation.climate_ventilation_advice` compares indoor and outdoor absolute humidity (g/m³, Magnus formula). Outdoor
temperature and humidity come from the weather station (`sensor.bunderhome_weerstation_ws_2902c_temp` and
`_humidity`). While either is unavailable, they come from the hourly forecast instead; the outdoor unit has been offline
since about 2026-09-20. It runs only when someone is home, sleep mode is off and it is 06:00–22:30. It has two cases:

- **After a shower.** `sensor.humidity_bathroom_above_baseline` (a template helper: bathroom humidity minus its
  24-hour median `sensor.humidity_bathroom_stats`) stays above 10 points for 3 min. The threshold is relative
  because the bathroom sits around 70–76 % in winter and 50–55 % in summer, so a fixed 70 % either never resets or
  never fires. The automation pushes "Ventileren helpt" or "Niet ventileren" (tag `ventilation_shower`). It fires
  once per shower: the excess has to drop below 10 before it can fire again.
- **Morning check at wake-up.** It checks the bathroom, Marthe's bedroom, the guest room and the storage. A room is
  humid when its humidity is above 55 % (the 50 % target plus 5 points of tolerance) or the estimated humidity at its
  coldest wall reaches 80 %. It pushes "Even verluchten" (tag `ventilation_daily`) only when the outside air is more
  than 1 g/m³ drier than a humid room. Otherwise it stays silent. `sensor.ventilation_advice` in
  `includes/template.yaml` repeats the same rule for the dashboards: change both together.

The pushes that say ventilating helps carry a "Raam staat open" button (action `VENTILATION_WINDOW_OPEN`).
`automation.climate_remind_to_close_the_window_after_ventilating` handles it. It starts `timer.ventilation_window`:
10 min when it is below 5 °C outside, 15 min below 12 °C, otherwise 20 min. When the timer ends it pushes "Raam mag
dicht" with the current humidity of the three rooms (tag `ventilation_window`). The timer has `restore: true`, so
a restart in between still ends in the reminder.

The old freshness guard is gone. Since 2026-11-30 the three Aqara sensors have Zigbee2MQTT availability, so a dead
sensor reads `unavailable` and the numeric conditions fail instead of acting on a replayed value. The sensors were
re-paired with fresh batteries on 2026-12-04.

## System: climate sensor stopped reporting

10:00 daily: push to Tom when one of the three Aqara multi-sensors (bathroom, storage, Marthe bedroom) has not
reported for 6 h. The flap monitor (`pyscript/flap_monitor.py`) only sees `unavailable`, which these never become.

On 2026-11-14 all three were found dead: Zigbee2MQTT last saw them on 2025-08-13 (bathroom), 2025-09-01 (storage)
and 2025-09-13 (Marthe bedroom). Their HA values (57.18 %, 54.54 %, 56.87 %) are from then. Re-pair: permit join in
Zigbee2MQTT, then hold the sensor's button about 5 s until the LED blinks. The old trend helpers
(`binary_sensor.humidity_*_rising`, `sensor.humidity_*_derivative`) were unavailable for the same reason until all
three were re-paired with fresh batteries on 2026-12-04.

Since 2026-11-30 Zigbee2MQTT availability is enabled for these three devices only (`availability: true` per device;
global availability stays off). A dead sensor now goes `unavailable` instead of replaying its 2025 values, and the
floor plan card lists it under "Batterijen vervangen" as Offline.

## Energy: weekly house report

Sunday 20:00, `notify.all_iphones` (tag `weekly_house_report`): solar yield and self-consumption, grid import and export,
gas, Tesla charging (`sensor.bizzylectric_energy_added`), an estimated cost and this month's peak demand. Week
totals come from `recorder.get_statistics` (period `week`, type `change`) on the Energy dashboard statistics, so
restarts don't matter. Cost = import × the tariff sensors + gas × `sensor.gas_price` − export ×
`sensor.electricity_price_injection`; fixed costs and the capacity tariff are left out. The tariff sensors follow
the live supplier cards, see [energy-prices.md](energy-prices.md).

## Climate: away setback with a "turn back on" button

After 45 min with nobody home, "Climate: lower the heating when everyone has left" drops the heating to
`input_number.temperature_low` and pushes to `notify.all_iphones` (tag `heating_away_setback`). The push has a
"Verwarming terug aanzetten" button (action `HEATING_AWAY_RESTORE`) for short trips.

"Climate: restore the heating when someone comes home" handles the button with an event trigger, so it works hours
later and survives restarts (no `wait_for_trigger`). It restores the schedule setpoint: high 11:00–23:30, moderate
05:00–11:00, and moderate at night (arrival alone does nothing at night). It only raises, never lowers, and
replaces the push with "Verwarming staat terug aan". Coming home later still runs the normal arrival restore; the
setback does not fire again until the house is occupied and then empty for 45 min.

## Alarm clock: follow Tom's iPhone sleep alarm

Added on 2026-11-24. iOS gives no app (the HA Companion app included) access to the Clock alarms, and the
sleep-schedule alarm is not even returned by Shortcuts' Find Alarms. Only "Edit/Toggle Sleep Alarm" returns it.
The community Shortcut "Sync iOS 26+ sleep alarm to HA (companion app 2026.7+)" (renamed "HA sync iOS 27 sleep
alarm" on Tom's iPhone) uses that and writes the alarm into `input_datetime.tom_iphone_sleep_alarm`. A personal
iPhone automation runs it daily at 04:00 (Run Immediately), so late changes the evening before are caught.

The Shortcut's date is one day ahead: at 04:00 on day D it writes D+1, but the time is D's alarm (checked on
2026-11-26: written "27 Nov 07:00", iPhone rang 26 Nov 07:00). `sensor.next_alarm` (template helper) therefore
uses only the hour and minute:

1. when the helper has synced (year >= 2000) and was written in the last 36 h (`last_reported`): that time today,
   or tomorrow once it is more than 1 h past (the 1 h keeps time triggers on the sensor from being cancelled at
   the alarm minute);
2. otherwise the next block of `schedule.alarm_clock_schedule`.

Consumers: "Alarm clock: wake up with light" starts the guest bedroom sunrise 10 min before `sensor.next_alarm` and
ends sleep mode at it, the espresso machine starts 10 min before it, the heating 30 min before it. "Alarm clock: warn when the iPhone alarm sync did not run" sends a passive push at
04:30 when the helper was not written in the last hour. Shared copies of the Shortcut show its Home Assistant step
as "Onbekende taak": re-add "Perform Action" `input_datetime.set_datetime` with the Dictionary variable as data.

## Alarm clock: wake-up light in the guest bedroom

`pyscript.wake_up_light` (`pyscript/wake_up_light.py`) raises only `light.guest_bedroom_bedside` over 600 s from
brightness 2 (barely on) to full; the ceiling lights stay off (Tom's choice, 2026-11-28; until then it drove the
whole `light.guest_bedroom_lights` group). The bedside lamp is brightness-only, so Home Assistant drops the script's
red-to-warm-white colour. `input_boolean.wake_up_light` is on while it runs. Turning the light off stops the
sunrise, and it is skipped in guest mode. Until 2026-11-27 nothing ran it: the automation only turned the boolean
on, which an AppDaemon app removed in November 2023 used to watch.

Before the first step it marks the lights as manually controlled in Adaptive Lighting, so AL does not hold them at
its sleep brightness during the sunrise. At the alarm the sleep mode change hands them back to AL (sleep mode
changes reset manual control); turning the light off does too.

Every sunrise step (~256 `light.turn_on` calls, one per 2 s) makes Adaptive Lighting fire another
`adaptive_lighting.manual_control` event per lamp, even though the lights are already marked. On 2026-11-28 that
sent ~500 pushes from "Adaptive lighting: notify manual_control" and hit the Mobile App's daily push limit (no
pushes for the rest of the day), and queued 300+ hour-long runs of "reset manual_control after 1 hour". Both
automations now skip events while `input_boolean.wake_up_light` is on.

As a general guard, "Adaptive lighting: notify manual_control" is rate-limited: mode `single` with
`max_exceeded: silent` and a 5-minute `delay` after the push, so any burst of events gives at most one push per
5 minutes (≤288 a day). The push lists every light the switch currently holds as manual, so lights from dropped
events still show up.

pyscript cannot run generator expressions (`any(x for x in ...)`): the first run on 2026-11-27 crashed after one step on that, so use plain loops.

## Night mode: ask to sleep when a Sleep focus starts

When Tom's or Tanja's iPhone turns on a Focus between 20:00 and 03:00 (iOS does not share the Focus name), that
phone gets a push "Slapen? 🌙" with "Iedereen slaapt" (`script.going_to_sleep`) and, when sleep mode is off,
"Alleen ik (half)". It stays silent when sleep mode is already `total`, the person is not home, or guest mode is
on. Tom's push adds a battery warning below 30 % when not charging (the 04:00 sync and the alarm need the phone),
and that warning is sent on its own when there is nothing to ask. Once sleep mode reaches `total`, by a button or
any other way, the push is cleared on both phones, so it disappears within seconds when sleep mode is set right
after the Focus turns on.

## Medication: Apple Health reminder from the kitchen button

Added on 2026-11-24. The first press of the day of the kitchen medication button now also pushes to Tom
(`notify.mobile_app_bizzyphone`, tag `medication_health_log`) with a tap that opens Health (`x-apple-health://`);
the dose is logged there under Browse → Medications. Logging it automatically is not possible: Shortcuts has no
medication action and the HealthKit medications API (WWDC25) is documented for reading medications and doses, not logging them.

## Light: brighten the back door light on porch motion at night

Added on 2026-11-27. When the Ring porch camera reports motion (`event.porch_motion`, Ring integration; ring-mqtt's
`binary_sensor.porch_motion_2` never reports motion) while the sun is below 1° elevation, `light.terrace_backdoor`
goes to 100 % at 2700 K. Every new motion within 3 minutes extends it; 3 minutes after the last motion the light
goes back: to Adaptive Lighting's night level (~2 %) when it was on, or off when it was off (after the 00:00
turn-off). Mode `single` with a wait loop keeps the state from before the first motion; a restarted run would see
the boosted light as "on".

Adaptive Lighting "outside" runs every 30 s on the Zigbee2MQTT group `light.terrace_lights` and tracks manual
control on that group, not on the member, so the automation marks both before the boost. When the light was on it
unmarks them and applies the adaptive level. When it was off it only switches it off and leaves the mark: unmarking
while the group still reads "on" makes Adaptive Lighting send `light.turn_on` to the group, and Zigbee2MQTT then
switches every terrace light on (seen twice in testing). Adaptive Lighting drops the mark itself once the group is
off. "Adaptive lighting: notify manual_control" skips its push while this automation runs.

A Home Assistant restart mid-boost kills the run. Before 00:00 nothing is needed: all terrace lights are on and
Adaptive Lighting dims them back itself (the restart empties its manual-control list). Between 00:00 and sunrise − 2 h
the restart leaves the back door light on, and Adaptive Lighting then adapts the group, which switches every terrace
light on (seen on 2026-11-27 after a Git pull restart). A `homeassistant` start trigger therefore switches
`light.terrace_lights` off one minute after start in that window. Trade-off: terrace lights switched on on purpose
after 00:00 also go off after a restart.

## Light: colour loop in the bathroom ("Lichttherapie")

`script.color_loop_bathroom` turns `light.bathroom_lights` through the colour wheel, one turn per minute (24 steps of
2.5 s). The "Lichttherapie" button in the Badkamer room of the mobile dashboard starts it. Tapping the button again
while the loop runs stops it, and the button shows as on in between; switching the bathroom lights off stops it too.
When the loop stops, "Light: color loop bathroom restore" clears the manual-control mark and hands the lights back to
whichever Adaptive Lighting switch is on (3000 K when neither is).

Fixed on 2026-12-09:

- Scene buttons (mobile, Overview's house-rooms-card, floor plan) called `script.turn_on`. The script runs in mode
  `single` with `max_exceeded: silent`, so a second tap while it ran was ignored and the loop could only be stopped
  by switching the lights off. They now call `script.toggle`
  and show the scene as on while its script runs.
- Started with the lights off, the `while` check ran before the light group reported `on`, so the loop ended after
  the first colour. A `wait_template` (at most 10 s) now waits for the group first.
- With the lights already on, each colour step is a `light.turn_on` that Adaptive Lighting reads as manual control,
  so "Adaptive lighting: notify manual_control" pushed "handmatig bediend" for the bathroom. It now skips its push
  while the script runs, as it does for the wake-up light and the porch boost.

# Notifications

Inventory of every push Home Assistant sends, as of 2026-12-01. Two kinds:

- **Plain** (title and message only): `notify.send_message` on notify entities. This is the current
  way to send a push; the notify entities carry only `title` and `message`.
- **Rich** (anything in `data`): the per-device `notify.mobile_app_*` actions, or the legacy group
  `notify.all_iphones` for both phones. These are the only actions that pass `data` through to the
  companion app, so tags, buttons, attachments and interruption levels need them.

## Targets

| Who | Plain (`notify.send_message` target) | Rich (action) |
| --- | --- | --- |
| Both phones | `notify.phones` (UI notify group helper: `notify.bizzyphone` + `notify.tanja_iphone`) | `notify.all_iphones` (YAML group in `includes/notify.yaml`) |
| Tom's iPhone | `notify.bizzyphone` | `notify.mobile_app_bizzyphone` |
| Tanja's iPhone | `notify.tanja_iphone` (device "T-phone") | `notify.mobile_app_t_phone` |
| Tom's MacBook | `notify.macbook` | `notify.mobile_app_macbook` (unused) |
| Nearest phone | — | `sensor.nearest_iphone_notify` (template helper that names one of the rich actions above) |

`notify.all_iphones` is phone-only; keep the MacBook out of it. The UI notify group helper only fans out
title and message, so it cannot replace `notify.all_iphones` for rich pushes. Until 2026-12-01 there were
two more YAML groups: `notify.all` (same members as `all_iphones`, merged into it) and `notify.tom`
(phone + MacBook, used only by `chores`, which now targets `notify.bizzyphone` + `notify.macbook` itself).

## Plain pushes

| Automation / source | Target |
| --- | --- |
| Adaptive lighting: notify manual_control | `notify.bizzyphone` |
| Adaptive lighting: reset manual_control after 1 hour | `notify.bizzyphone` |
| Car: preheat the Tesla before departure (car did not leave) | `notify.tanja_iphone` |
| Climate: remind about Evohome zone faults | `notify.bizzyphone` |
| Climate: turn on the heating 30 min before waking up | `notify.phones` |
| Climate: turn on the heating when going home | `notify.phones` |
| Climate: warning when heating on and back door open ("Verwarming wordt uitgezet") | `notify.phones` |
| Climate: warning when heating on and storage door open ("Verwarming wordt uitgezet") | `notify.phones` |
| Leaving: automatically turn off everything | `notify.phones` |
| Night mode: go from half to total sleeping mode | `notify.bizzyphone` |
| Security: arm the alarm (confirmation) | `notify.phones` |
| Security: disarm the alarm (confirmation) | `notify.phones` |
| Security: no one is home but high power usage | `notify.phones` |
| Security: re-include a Ring sensor in Away once it is back online | `notify.bizzyphone`, `notify.macbook` |
| System: battery level low | `notify.bizzyphone` |
| System: remind about weather station outdoor sensor offline | `notify.bizzyphone` |
| Vacation mode: auto turn off / auto turn on | `notify.phones` |
| Vacuum: all nine robot pushes (filter, bin, brushes, sensors, water, reminder, started, stopped) | `notify.phones` |
| `chores` script (git errors, via the REST API) | `notify.bizzyphone`, `notify.macbook` |
| `pyscript/flap_monitor.py` (device keeps dropping to unavailable) | `notify.bizzyphone` |

## Rich pushes

Each stays on a legacy action because of what it puts in `data`. "Tag" replaces or clears an earlier push
with the same tag; "buttons" are actionable notification actions; "interruption level" is
`push.interruption-level` (passive, time-sensitive, critical); "camera snapshot" is the doorbell
attachment. Automations listed under both tables send a plain push on one branch and a rich one on another.

| Automation | Action | Needs |
| --- | --- | --- |
| Alarm clock: warn when the iPhone alarm sync did not run | `notify.mobile_app_bizzyphone` | interruption level, tag |
| Car: ask Tanja to preheat the Tesla tomorrow | `notify.mobile_app_t_phone` | buttons, tag |
| Climate: lower the heating when everyone has left | `notify.all_iphones` | buttons, tag |
| Climate: restore the heating when someone comes home | `notify.all_iphones` | tag |
| Climate: remind to close the window after ventilating | `notify.all_iphones` | tag |
| Climate: turn off the heating at 23:30 | `notify.all_iphones` | buttons |
| Climate: ventilation advice | `notify.all_iphones` | buttons, tag |
| Climate: warning when heating on and back door open | `notify.all_iphones` | interruption level |
| Climate: warning when heating on and living room door open | `notify.all_iphones` | interruption level |
| Climate: warning when heating on and storage door open | `notify.all_iphones` | interruption level |
| Doorbell: the doorbell has been pressed | `notify.all_iphones` | camera snapshot, interruption level |
| Energy: EV charging amps too high | `notify.all_iphones` | buttons, tag |
| Energy: EV charging not responding | `notify.all_iphones` | interruption level, tag |
| Energy: EV plug reminder | `notify.all_iphones` | tag |
| Energy: EV smart charging | `notify.all_iphones` | buttons, tag |
| Energy: average demand too high | `sensor.nearest_iphone_notify` | buttons (native charging only), interruption level |
| Energy: grid export too high | `sensor.nearest_iphone_notify` | interruption level |
| Energy: weekly house report | `notify.all_iphones` | tag |
| Leaving: ask to turn off everything | `notify.all_iphones` | buttons |
| Light: turn on cozy lights at sunset | `notify.all_iphones` | buttons, tag |
| Medication: Tom medication button pressed | `notify.mobile_app_bizzyphone` | tag, tap opens URL |
| Medication: Tom medication reminder | `notify.mobile_app_bizzyphone` | buttons, interruption level, tag |
| Medication: Tom medication taken from the phone | `notify.mobile_app_bizzyphone` | tag, tap opens URL |
| Night mode: ask to sleep when a Sleep focus starts | `notify.mobile_app_bizzyphone`, `notify.mobile_app_t_phone` | buttons, tag |
| Night mode: goodnight check | `notify.all_iphones` | buttons, tag |
| Security: arm the alarm when everyone has left or goes to sleep | `notify.all_iphones` | interruption level |
| Security: back door has been open for more than 5 minutes | `notify.all_iphones` | interruption level |
| Security: disarm the alarm when someone arrives or night mode ends | `notify.all_iphones` | interruption level |
| Security: front door has been open for more than 5 minutes | `notify.all_iphones` | interruption level |
| Security: motion detected but we are not home | `notify.all_iphones` | buttons |
| System: climate sensor stopped reporting | `notify.mobile_app_bizzyphone` | tag |
| System: low battery warning | `notify.mobile_app_bizzyphone` | tag |
| System: warning about high CPU usage | `notify.mobile_app_bizzyphone` | interruption level |
| Utilities: ask washing machine program on mobile control | `sensor.nearest_iphone_notify` | buttons, interruption level, tag |
| Utilities: start washing machine on solar | `sensor.nearest_iphone_notify` | interruption level |
| Utilities: track washing machine and espresso machine runs | `sensor.nearest_iphone_notify` | interruption level |
| Waste: bins put outside | `notify.mobile_app_bizzyphone`, `notify.mobile_app_t_phone` | tag |
| Waste: reminder to put the bins outside | `notify.mobile_app_bizzyphone`, `notify.mobile_app_t_phone` | buttons, interruption level, tag |
| Work: Tom left work notification for Tanja | `notify.mobile_app_t_phone` | interruption level |
| Work: go home notification | `notify.mobile_app_bizzyphone` | interruption level |

## Adding a push

Use `notify.send_message` with a notify entity target unless the push needs `data`. Only then use a
`notify.mobile_app_*` action, or `notify.all_iphones` for both phones, and add it to the table above.

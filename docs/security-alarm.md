# Ring alarm: automatic arm and disarm

`alarm_control_panel.bunderhome_alarm` (Ring, through ring-mqtt) is armed and
disarmed by two UI automations. They live in `automations.yaml`, which is not
in this repo, so this page records how they work.

The Ring panel only supports **arm home** and **arm away**
(`supported_features: 3`); there is no night mode. Arm home is used for the
night. Ring's own "Nacht" schedule in the Ring app still arms home at 23:15;
the automations below work alongside it.

## Security: arm the alarm when everyone has left or goes to sleep

| Trigger | Extra conditions | Action |
| --- | --- | --- |
| `binary_sensor.no_one_home` on for 5 minutes | guest mode off, cleaner schedule off for 15 minutes, still no one home, alarm disarmed or armed home | arm away |
| `schedule.huishoudhulp` off for 15 minutes (cleaner has left) | same as above | arm away |
| `input_select.sleep_mode` → `total` | guest mode off, someone home, alarm disarmed | arm home |

- When a Ring door contact (`binary_sensor.openclose_*`) is open, it does not
  try to arm (Ring rejects it, and bypass is set to "Never"); it pushes which
  doors are open instead.
- The garage door contact (`binary_sensor.garagepoort_contact`) is not a Ring
  sensor, so it never blocks arming. When Ring confirmed arming and the contact
  still reports open, it pushes "Garagepoort lijkt open" (time-sensitive, tag
  `garage_door`). At night the push asks to look first and has a "Sluit de
  poort" button (`GARAGE_DOOR_CLOSE`); on departure it has no button.
- On firmware 1.2.14 the garage contact (Shelly BLU DoorWindow ZB) sometimes
  missed a closing and kept reporting open. The opener only knows one pulse, so
  "closing" a door that is already closed opens it. Nothing therefore closes the
  door automatically: 2 minutes after departure "Garage: warn when everyone has
  left and the door looks open" only pushes a warning. The contact runs firmware
  1.2.23 since 2026-12-27; automatic closing can return once it has proved
  reliable, or once a second sensor confirms that the door is open. Zigbee2MQTT
  has no update for this model: use the Shelly BLE Debug app (press the button 4
  times to open Bluetooth pairing).
- After the arm call it waits up to 90 seconds for Ring to report `arming`,
  `armed_away` or `armed_home`. If Ring doesn't report one, it pushes a failure
  (time-sensitive), for example when ring-mqtt is briefly `unavailable`.
- Arming lives in its own automation, not in `script.leaving`. That script
  also runs from the back door button and the "turn off everything" push,
  where someone may still be home.
- It uses `input_select.sleep_mode`, the helper the dashboard's "Gaan slapen" /
  "Opstaan" buttons set. (An unused `input_boolean.sleep_mode` leftover was
  deleted.) `half` means someone is still up, so only `total` arms.

Guest mode (`input_boolean.guest_mode`) blocks both: guests may come and go, or walk
downstairs at night, and would set the alarm off. Every leaving-home automation
(turn everything off, lower the heating, vacuum, arm away, Tesla Sentry) checks it.

### Cleaner

The cleaner (huishoudhulp) comes on Thursday from 12:00 to 17:00. During that
block `schedule.huishoudhulp` (schedule helper, Settings → Helpers) is on and
the alarm does not arm away when everyone leaves; she is not tracked as a
person, so `binary_sensor.no_one_home` would turn on while she is inside.
She gets 15 minutes after the block to finish and leave: the schedule must
have been off that long before the alarm arms away. If still no one is home
at 17:15, the same automation arms away then (the door check and the Ring
confirmation push apply as usual). After an HA restart that 15-minute clock
starts again, so arming away can wait up to 15 minutes longer.

Exceptions are handled in the schedule helper itself: drag or delete the
Thursday block, or add an extra block for another day. A schedule only knows
weekly blocks, so put a moved or cancelled visit back afterwards. Arming by
hand in the Ring app is not blocked. Ring's own 23:15 "Nacht" schedule is
outside the block and unaffected.

## Security: disarm the alarm when someone arrives or night mode ends

| Trigger | Extra conditions | Action |
| --- | --- | --- |
| `binary_sensor.anyone_home` occupancy detected | alarm arming, armed away or armed home | disarm |
| First motion downstairs (hall, kitchen, toilet Zigbee sensors) | someone home, alarm armed home, and sleep mode went `off` *after* the alarm was armed, or 05:00–12:00 | disarm |

Sleep mode turning off alone (wake-up alarm, 09:00 fallback) does not disarm;
the first motion downstairs afterwards does. An alarm that was armed away stays
armed then.

"Sleep mode is off" is not enough on its own: Ring's schedule arms home at
23:15 even when nobody pressed "Go to sleep", so sleep mode is still `off`.
On 2026-11-15 that let evening motion in the hall disarm the alarm two minutes
after Ring armed it. The condition therefore also checks that
`input_select.sleep_mode` last changed after `alarm_control_panel.bunderhome_alarm`
(a template condition; no native condition compares two entities' timestamps).
After an HA restart both reset to the restart time, so only the 05:00–12:00
window disarms until sleep mode changes again. The automation waits up to 60 seconds for
`disarmed` and pushes the result.

The disarm call passes a `code`. The ring-mqtt app has a `disarm_code` option,
and Home Assistant's MQTT alarm panel rejects a disarm without it ("Wrong code
entered for disarming" in the log). If that app option changes, update the
automation too. Arming needs no code.

### Voice control

`switch.sleep_mode` (template switch helper, aliases "Slaapmodus" and
"Nachtmodus") is exposed to Google Assistant and Assist. It is on whenever
`input_select.sleep_mode` is not `off`. Turning it off sets the select to `off`,
like the dashboard's "Opstaan" button, so "Hey Google, zet slaapmodus uit" also
disarms a night-armed alarm. Turning it on runs `script.going_to_sleep`, like
"Gaan slapen": everything turns off and the alarm arms home. Google can take a
question such as "staat slaapmodus aan?" as a command, so ask "zet slaapmodus
aan/uit" rather than asking for the state.

Arm and disarm pushes carry the title "Beveiliging". The plain confirmations go
to both phones through the `notify.phones` group (`notify.send_message`).
Failures and warnings are time-sensitive or critical, which only the legacy
`notify.all_iphones` group can send, so they stay there. The Ring re-include
push goes to Tom's phone and MacBook (`notify.bizzyphone` + `notify.macbook`).
See [notifications](notifications.md). Arming or disarming by hand or by the
Ring schedule sends no push from Home Assistant.

## Dead Ring sensors and bypass

A Ring sensor whose battery runs flat loses contact with the base station, and
Ring then refuses to arm away ("Sensors may require bypass"). ring-mqtt never
marks such a sensor `unavailable`: the Ring cloud keeps serving its last battery
level and state. The real signal is the device's `sensor.*_info` entity, whose
state (and `commStatus` attribute) is `ok` or `error`. The floor plan dashboard
lists a sensor with `commStatus: error` as "Offline".

The fix for arming is the per-sensor `select.*_bypass_mode` (ring-mqtt, persisted
by it): `Always` leaves a dead sensor out. Bypass is only used for dead sensors
here; a door that is open when arming is never bypassed (see above).

**Security: re-include a Ring sensor in Away once it is back online** undoes the
bypass after a repair:

| Trigger | Extra conditions | Action |
| --- | --- | --- |
| A Ring `sensor.*_info` goes to `ok` (both door contacts, front and back door, the three motion sensors) | that device's bypass select is `Always` | set it to `Never`, push to Tom (phone + MacBook) |

- The bypass select is looked up on the same device as the info sensor, so the
  trigger list is the only place to add a new Ring sensor.
- The trigger names only `to: ok`, so a sensor repaired while Home Assistant was
  restarting (`unknown` to `ok`) is caught too. A healthy sensor going back to
  `ok` after every restart stops at the bypass check.
- The push uses `notify.send_message` on `notify.bizzyphone` and `notify.macbook`,
  not the legacy `notify.tom` group: it needs only a title and a message.

On 2026-12-01 the living room and storage door contacts were still dead
(`commStatus: error` since 2025-12-24 and 2026-08-18, bypass `Always`). The
living room and lower hall motion sensors got new batteries that day and were
set back to `Never` by hand.

## Security: motion detected but we are not home

This automation stays. It watches `binary_sensor.motion_detected`, the
room-activity sensors that are not Ring devices, and offers a "Sound alarm"
action. Ring only covers its own contact and motion sensors, so this still adds
coverage when the alarm is armed away.

## Tesla Sentry

**Security: Tesla Sentry follows the alarm** turns `switch.bizzylectric_sentry_mode` on when the alarm goes to
`armed_away` with the Tesla at home and guest mode off, and off on `disarmed` (only if it is on and the car is still home). Not on
arm home (night): Sentry costs about 1 % battery per few hours.

## Doorbell

**Doorbell: the doorbell has been pressed** flashes the downstairs lights, pushes to all iPhones and speaks on the
Google Home. The push carries `camera.front_door_snapshot` (ring-mqtt), so the iPhone shows the snapshot and a
refreshing camera view on long-press. When the SHIELD (`media_player.shield_2`) is on, `remote.shield` gets
`MEDIA_PAUSE` first (an explicit pause, not a toggle).

The flash (`light.turn_on` with `flash: short` on `light.living_room_lights` and `light.kitchen_lights`) is a call
from outside Adaptive Lighting, so with `take_over_control` on, `switch.adaptive_lighting_default` marked every
flashed light that was on as manually controlled, and they stopped adapting (reproduced 2026-11-20; a light that was
off is not marked). The automation now records the switch's `manual_control` list before the flash and, 5 s later,
calls `adaptive_lighting.set_manual_control` with `manual_control: false` for only the lights the flash added. A
light someone set by hand before the ring stays manual. The call is skipped when nothing was added: an empty
`lights` list would unmark every light on the switch.

The announcement ("Er is iemand aan de voordeur.", `tts.google_translate_nl_com` on `media_player.google_home` in the
living room) plays at 60% volume; at its usual 36% it went unnoticed (2026-11-15). The previous volume is put back
once the speaker stops playing. A `scene.create` snapshot cannot do this: while the Google Home is idle it reports
`off` without a `volume_level` attribute, so the automation keeps the volume in a variable and falls back to 0.36.
The announcement runs in a `parallel` branch next to the live view, so the screens don't wait for the speech.

Someone home: the Kitchen Display, and the SHIELD when it is already on, shows the live camera until the front door
opens (`door.opened` on `binary_sensor.openclose_front_door`), at most 90 seconds. The automation runs in `restart`
mode, so a second ring starts the run (and the 90 seconds) again. Ring delivers each press as two pushes about 2 s
apart, so a trigger within 15 s of the previous run is ignored (cooldown condition on `this.attributes.last_triggered`).
It uses Home Assistant Cast (`cast.show_lovelace_view`) of the hidden Overview subview `doorbell`: a panel view
with a `picture-entity` card (`camera.front_door_video`, the ring-mqtt RTSP stream, `camera_view: live`,
`fit_mode: cover`, black background). Then only screens still running the Home Assistant Lovelace app are
turned off, so the SHIELD returns to the paused app and a screen someone switched over is left alone. A ring
never wakes a TV that was off. The SHIELD is cast 8 s after the Kitchen Display: the first viewer starts the Ring live
stream (about 2 s), and a second viewer that joins while ring-mqtt is still starting it gets an empty camera card
(seen on the first live test, 2026-11-14 16:12).

Casting the raw stream with `camera.play_stream` does not work here (tested 2026-11-14): the Cast Default
Media Receiver gets HA's HLS playlist (H.264 High 4.0, AAC, fMP4 segments) but reports `LOAD_FAILED` ("Failed to
cast media" in the log) and stays `idle`. Also tried without effect: plain HLS (`stream: ll_hls: false`, verified
no `EXT-X-PART`), the `hlsSegmentFormat: fmp4` hint via `extra.media_info`, and the HTTPS external URL. The HA Cast app plays
the stream inside the frontend instead, which does work on both the Nest Hub and the SHIELD. The remaining
black bars come from the camera's aspect ratio versus the screen.

### Ring push bug and the temporary patch

Since about October 2026 doorbell presses no longer reached Home Assistant: Ring stored them (they show up in
`sensor.front_door_last_activity` after about 2 minutes of polling) but the push listener crashed on each one:
`[firebase_messaging.fcmpushclient] Unknown error: Incorrect padding, shutting down FcmPushClient`
(firebase-messaging 0.4.5, ring-doorbell 0.9.14; open upstream as home-assistant/core#191852 and #189885). The
push's `crypto-key` header arrives unpadded and with an extra `p256ecdsa=` parameter, and any error stops the
client until the integration reloads. Re-authenticating does not help. ring-mqtt has the same kind of bug in
`@eneris/push-receiver` 4.3.0 (since 2026-10-28), so its `binary_sensor.front_door_ding` is not live either.

`custom_components/fcm_padding_fix` (enabled with `fcm_padding_fix:` in `configuration.yaml`) patches the
client at startup: it decodes only the `dh=` / `salt=` value with padding added and skips an undecryptable push
instead of stopping the listener. It only patches firebase-messaging 0.4.5 or older. Once HA ships a newer
version it does nothing and raises a persistent notification asking to delete the folder and the
configuration line. Tested against the real library in the HA container: the original decrypt fails with
`Incorrect padding` on a Ring-shaped push, the patched one decrypts it. Live on 2026-11-14 16:12: a doorbell
press updated `event.front_door_ding` at once, the automation ran and the Kitchen Display and SHIELD showed the
camera; no FcmPushClient crash since the patch.

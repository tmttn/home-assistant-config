# Floor plan dashboard

`dashboard-floorplan` ("Grondplan" in the sidebar) is one `custom:floorplan-panel-card`
(`www/floorplan-panel/floorplan-panel.js`, loaded through `www/panel-loader/panel-loader.js`), in the
same style as the house, car and energy panels. Its text is Dutch with nl-BE number and date formats; floor
names, room labels and the compass come from the plan resource (below) and are Dutch there too.

## What the card shows

| Part | Behaviour |
| --- | --- |
| Floor tabs | Basement, ground floor, first floor; each tab has a thumbnail with its lit rooms, "N verlicht" and the average temperature |
| Home mode | Lights and climate in one view (until 1.5.0 these were two modes; `mode: lights`/`climate` and `?mode=lights`/`climate` still map to it). Rooms are tinted from cold blue (14°) to warm coral (25°); rooms with their light group or a light zone on glow amber on top. Each room shows its name, status icons and temperature, plus "verwarmt naar X" or "thermostaat offline" when relevant |
| Status icons | A centred row right under the room name: open door (pulsing), low battery, lights on, activity, heating, playing media, running devices (vacuum, espresso, washing machine). As many as fit the room's width |
| Doors | Front, back, living room and storage door contacts are drawn on their opening as the door stands (since 1.9.0): closed = a green leaf shut across the opening, open = a red leaf swung open with its arc. Unavailable or offline = a grey dashed leaf in the plan's open notation. Doors without a contact keep the plain plan notation. Each floor's overview lists its doors with their state |
| Batteries | Every battery sensor is placed in the room matching its area (no list to maintain). At or below `battery_threshold` (20 %) the room gets an amber badge and the overview lists it under "Batterijen vervangen"; area `outside` shows on the ground floor. `BATTERY_EXCLUDE` skips the car |
| Offline sensors | A battery counts as "Offline" (to replace) when its sensor is `unavailable` (Zigbee2MQTT with availability on) or its device's `*_info` sensor reports `commStatus: error` (Ring via ring-mqtt, since 1.7.0: the Ring cloud keeps serving a dead sensor's last level and door state). Such a door is drawn dashed, listed as "Offline · N dagen geleden" and raises no open-door alert |
| Outside | Terrace, porch and garden lamps sit around the house and toggle on tap |
| Garage door | Since 1.10.0 the plan's garage opening is a control, as is "Garagepoort" in the side panel. The first tap turns it red ("Tik opnieuw"); a second tap within 3 s runs `script.garage_door_pulse` (one pulse: open, stop, close, stop in turn). Overview and mobile have the same button. Since 1.11.0 `binary_sensor.garagepoort_contact` turns the opening and the row red when open; since 1.12.0 they turn green when shut, like the doors (a solid green line; open stays dashed, the plan's notation for an overhead door). Unavailable or offline keeps the plain control look |
| Side panel | Floor overview (rooms with a light toggle, "Alles uit", open doors, outside lamps) or, after tapping a room, its heating (−/+ target), light group, zones, scenes, activity, doors, media and devices |

Long-press a room for the more-info of its light group (or thermostat).

## Where the plan lives

The geometry is **not** in this repo, because the repo is public. It is an inline dashboard resource (a small
module that sets `window.floorplanPlans.home` and fires `floorplan-plan`), stored in `.storage/lovelace_resources`
and therefore only served to signed-in users and included in HA backups. The card shows "Grondplan … niet gevonden"
when that resource is missing. A source copy is kept next to the digitised building plan, outside the repo.

The plan uses the building plan's own coordinates (cm, origin at the back-left outer corner, y growing towards the
street). Room ids (`gv_living`, `vd_sk1`, …) map to spaces in the card's `SPACES` table; the dashboard config maps the
three bedrooms explicitly, so a swap is a config edit. Openings are windows, doors (hinge + swing), garage doors
and `gap` (a doorway without a door, drawn in the floor colour):

```yaml
type: custom:floorplan-panel-card
floor: gv
rooms:
  vd_sk1: guest_bedroom    # front bedroom
  vd_sk2: bedroom          # back bedroom with the chimney
  vd_sk3: bedroom_marthe   # small back bedroom
```

`spaces:`, `doors:`, `lamps:` and `garage:` override the defaults in the JS the same way (see the header comment).

## Changing the card

The card is one `&src=/local/floorplan-panel/floorplan-panel.js` on the shared panel-loader resource
(`/local/panel-loader/panel-loader.js?v=2&src=...`; see that file for why it must stay one resource). The loader
keys the browser cache on the file's ETag, so a deployed edit shows up on the next reload; no `?v=` bump.
The dashboard export to `lovelace-dashboards/dashboard_floorplan.yaml` runs on
`sensor.lovelace_dashboard_floorplan_last_updated` (filesize entry for `.storage/lovelace.dashboard_floorplan`).

## Vacuum mode

The card has a second mode, **Vacuum**, next to Home. Rooms mapped to the robot's map segments can be
picked on the plan (or as pills in the side panel) and cleaned with one tap; the panel also shows the robot's state
and battery, alerts (water tank empty), suction, mop/water tank, the last run and maintenance hours left per part.

- Segments come from the map extractor's `rooms` attribute (`camera.xiaomi_cloud_map_extractor`) and are mapped in
  `VACUUM.segments`: living room 17, kitchen 18, hall 19, storage 16 (+ 1, the strip at the storage door). The WC
  has no segment of its own.
- Cleaning picked rooms calls `xiaomi_miio.vacuum_clean_segment`. `vacuum.clean_area` is not used: this
  `xiaomi_miio` entity does not support it.
- During a run (cleaning, returning, paused) the robot is drawn at its live position and its path so far as a
  line. Both come from the Xiaomi Cloud Map Extractor sensors `sensor.brenda_vacuum_path`,
  `sensor.brenda_vacuum_position` and `sensor.brenda_charger_position` (disabled by default in the integration,
  enabled 2026-11-29), which refresh every 10 s. While docked the robot sits on the charger position.
- Map coordinates (mm) are turned into plan coordinates (cm) by the ground floor's `vacmap` in the private plan
  resource: an affine `[a, b, c, d, e, f]` with `X = a*x + b*y + c` and `Y = d*x + e*y + f`, fitted on a recorded
  run so the path stays inside the rooms. A floor without `vacmap` falls back to drawing the robot on its dock room.

A link can open the card in a given mode and floor: `/dashboard-floorplan/plan?mode=vacuum&floor=gv`. The mobile
panel's "Kamer stofzuigen" button uses this. A separate `dashboard-vacuum` ("Stofzuiger", the card locked to
`modes: [vacuum]`) existed until 2026-11-30 and was removed as redundant.

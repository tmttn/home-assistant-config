/*
 * floorplan-panel: the house drawn to scale, with live rooms.
 *
 *   custom:floorplan-panel-card   one floor at a time (basement, ground, first floor). Lit rooms glow, rooms show
 *                                 their temperature, activity, open doors and playing media; outside lamps sit
 *                                 around the house. Climate mode tints every room from cold blue to warm coral.
 *                                 Tap a room for its lights, heating and devices; long-press for more-info.
 *
 * The geometry is NOT in this file. This repo is public, so the plan lives in a separate inline dashboard resource
 * (see docs/floorplan-dashboard.md) that sets window.floorplanPlans.<id> and fires a "floorplan-plan" event.
 * This file holds the renderer and which entities belong to which room (SPACES). Dashboard config can override:
 *
 *   type: custom:floorplan-panel-card
 *   plan: home                                   # key in window.floorplanPlans (default "home")
 *   floor: gv                                    # floor shown first (default "gv")
 *   rooms: { vd_sk1: bedroom }                   # plan room id -> space id
 *   spaces: { kitchen: { climate: climate.x } }  # shallow merge per space
 *   doors: { front: binary_sensor.x }            # door key in the plan -> contact sensor
 *   lamps: { terrace: light.x }                  # outside lamp key in the plan -> light
 *   garage: { script: script.x, contact: x }     # shallow merge onto GARAGE, false disables
 *   mode: vacuum                                 # mode shown first: home | vacuum (lights/climate = home)
 *   modes: [vacuum]                              # modes offered (default all; one mode hides the switch)
 *   floors: [gv]                                 # floors offered as tabs (default all)
 *
 * A link can open a mode/floor directly: /dashboard-floorplan/plan?mode=vacuum&floor=gv (used by the mobile panel's
 * "Kamer stofzuigen" button). Unknown or unoffered values are ignored.
 *   vacuum: { entity: vacuum.x, segments: { kitchen: [18] } }   # shallow merge onto VACUUM, false disables
 *                                                # the live path/robot need the plan floor's vacmap (map mm -> plan cm)
 *   battery_threshold: 20                        # % at or below which a battery shows as "replace"
 *   battery_exclude: [sensor.x]                  # battery sensors to ignore (added to BATTERY_EXCLUDE)
 *
 * Batteries are not listed per room: every battery sensor (sensor or binary_sensor with device_class battery) is
 * placed in the space whose id matches its area (entity area, else its device's area; `area:` on a space overrides).
 * Area "outside" goes to the Outside section. A battery sensor that is `unavailable` counts as a battery to replace
 * ("Offline"): a battery device that drops off the network has usually run flat. For Zigbee2MQTT devices this needs
 * availability enabled for the device, otherwise MQTT keeps replaying the last retained level.
 * Ring alarm sensors (ring-mqtt) never go `unavailable`: the Ring cloud keeps serving the last battery level and
 * door state of a dead sensor. Their device's `*_info` sensor carries `commStatus`; when that is "error" the
 * device's battery counts as "Offline" and its door shows as unknown instead of closed (any device with an entity
 * that has a `commStatus` attribute gets this).
 *
 * Text is Dutch with nl-BE number and date formats, whatever language HA itself uses. Floor names, room labels and
 * the compass come from the plan resource.
 *
 * No dependencies. Colours follow the active HA theme; lamplight amber marks lit rooms (same accent as the house
 * panel).
 *
 * Served as /local/floorplan-panel/floorplan-panel.js through the shared panel-loader resource
 * (one &src= on /local/panel-loader/panel-loader.js, see that file), which keys the
 * browser cache on this file's ETag: a deployed edit reaches clients on their next reload, no
 * ?v= bump needed. VERSION is only logged to the console.
 */

const VERSION = "1.12.1";
const PLAN_EVENT = "floorplan-plan";

/* which entities belong to a room; keys are the `space` ids used by the plan */
const SPACES = {
  living_room: {
    name: "Woonkamer",
    icon: "mdi:sofa-outline",
    climate: "climate.living_room",
    lights: "light.living_room_lights",
    zones: [
      { entity: "light.living_room_dining_table_lights", name: "Eettafel", icon: "mdi:silverware-fork-knife" },
      { entity: "light.living_room_middle_lights", name: "Midden", icon: "mdi:ceiling-light-outline" },
      { entity: "light.living_room_playing_corner_lights", name: "Speelhoek", icon: "mdi:lamp-outline" },
      { entity: "switch.hue_plug", name: "Leeslamp", icon: "mdi:floor-lamp-outline" },
      { entity: "switch.shelly_kerstboom", name: "Kerstboom", icon: "mdi:pine-tree" },
    ],
    scenes: [
      { name: "Gezellig", icon: "mdi:candle", script: "script.cozy_lights_living_room" },
      { name: "Wit", icon: "mdi:white-balance-sunny", script: "script.white_lights_living_room" },
    ],
    occupancy: "binary_sensor.activity_in_living_room",
    doors: ["living", "back"],
    media: [{ entity: "media_player.tv", name: "TV", icon: "mdi:television" }],
    devices: [
      { entity: "vacuum.robot_vacuum", name: "Stofzuiger", icon: "mdi:robot-vacuum", active: ["cleaning", "returning"] },
      { entity: "cover.curtain_controller_curtain", name: "Gordijn", icon: "mdi:curtains", active: ["opening", "closing"] },
    ],
  },
  kitchen: {
    name: "Keuken",
    icon: "mdi:countertop-outline",
    climate: "climate.kitchen",
    lights: "light.kitchen_lights",
    occupancy: "binary_sensor.activity_in_kitchen",
    media: [{ entity: "media_player.kitchen_display", name: "Scherm", icon: "mdi:tablet" }],
    devices: [{ entity: "switch.espresso_machine", name: "Espresso", icon: "mdi:coffee-maker-outline" }],
  },
  storage: {
    name: "Berging",
    icon: "mdi:archive-outline",
    climate: "climate.storage",
    occupancy: "binary_sensor.activity_in_storage",
    doors: ["storage"],
  },
  toilet: {
    name: "Toilet",
    icon: "mdi:toilet",
    lights: "light.toilet",
    temperature: "sensor.motion_sensor_toilet_temperature_2",
    occupancy: "binary_sensor.activity_in_toilet",
  },
  hall: {
    name: "Hal",
    icon: "mdi:stairs",
    climate: "climate.hall",
    lights: "light.upper_hall_lights", // stairwell lights light the hall through the void
    occupancy: "binary_sensor.activity_in_hall",
    doors: ["front", "living"],
  },
  bathroom: {
    name: "Badkamer",
    icon: "mdi:shower-head",
    climate: "climate.bathroom",
    lights: "light.bathroom_lights",
    occupancy: "binary_sensor.activity_in_bathroom",
  },
  bedroom: {
    name: "Slaapkamer",
    icon: "mdi:bed-outline",
    climate: "climate.bedroom",
    lights: "light.bedroom_lights",
    zones: [
      { entity: "light.bedroom_ceiling_lights", name: "Plafond", icon: "mdi:ceiling-light-outline" },
      { entity: "light.bedroom_bedside_tom", name: "Bedlamp", icon: "mdi:lamp-outline" },
    ],
    media: [{ entity: "media_player.google_home_mini", name: "Speaker", icon: "mdi:speaker" }],
  },
  guest_bedroom: {
    name: "Logeerkamer",
    icon: "mdi:bed-single-outline",
    climate: "climate.guest_bedroom",
    lights: "light.guest_bedroom_lights",
    zones: [{ entity: "light.guest_bedroom_bed_reading", name: "Bedlamp", icon: "mdi:lamp-outline" }],
    occupancy: "binary_sensor.activity_in_guest_bedroom",
    media: [{ entity: "media_player.logeerkamer_wifi", name: "Speaker", icon: "mdi:speaker" }],
  },
  bedroom_marthe: {
    name: "Marthe",
    icon: "mdi:teddy-bear",
    climate: "climate.bedroom_marthe",
    lights: "light.marthe_bedroom",
  },
  upper_hall: {
    name: "Overloop",
    icon: "mdi:stairs-up",
    lights: "light.upper_hall_lights",
  },
  basement: {
    name: "Kelder",
    icon: "mdi:home-floor-negative-1",
    devices: [{ entity: "binary_sensor.washing_machine", name: "Wasmachine", icon: "mdi:washing-machine",
      detail: "sensor.washing_machine_remaining_time" }],
  },
};

const DOORS = {
  front: { entity: "binary_sensor.openclose_front_door", name: "Voordeur" },
  back: { entity: "binary_sensor.openclose_back_door", name: "Achterdeur" },
  living: { entity: "binary_sensor.openclose_living_room_door", name: "Woonkamerdeur" },
  storage: { entity: "binary_sensor.openclose_storage_door", name: "Bergingsdeur" },
};

const LAMPS = {
  terrace: { entity: "light.outside_lights", name: "Terras", icon: "mdi:outdoor-lamp" },
  porch: { entity: "light.porch_light", name: "Portiek", icon: "mdi:coach-lamp" },
  garden: { entity: "light.front_garden_light", name: "Tuin", icon: "mdi:post-lamp" },
};

/* the plan's garage opening (k: "garage") is a control: two taps run this script, one pulse on the opener;
   the contact on the door's top panel colours the opening and the row like the sensed doors: green shut, red open */
const GARAGE = {
  script: "script.garage_door_pulse", contact: "binary_sensor.garagepoort_contact",
  name: "Garagepoort", icon: "mdi:garage-variant", icon_open: "mdi:garage-open-variant",
};

/* robot vacuum: map segments per space (from the map extractor's rooms), status and maintenance entities */
const VACUUM = {
  entity: "vacuum.robot_vacuum",
  name: "Brenda",
  segments: { living_room: [17], kitchen: [18], hall: [19], storage: [16, 1] },
  dock: "living_room",
  /* map extractor sensors (vacuum mm); drawn only on floors whose plan has a vacmap transform */
  map: { path: "sensor.brenda_vacuum_path", position: "sensor.brenda_vacuum_position", charger: "sensor.brenda_charger_position" },
  battery: "sensor.living_room_robot_vacuum_battery",
  last: { start: "sensor.robot_vacuum_last_clean_start", end: "sensor.robot_vacuum_last_clean_end",
    area: "sensor.robot_vacuum_last_clean_area", duration: "sensor.robot_vacuum_last_clean_duration" },
  current: { area: "sensor.robot_vacuum_current_clean_area", duration: "sensor.robot_vacuum_current_clean_duration" },
  maintenance: [
    { entity: "sensor.robot_vacuum_filter_left", name: "Filter", icon: "mdi:air-filter", reset: "button.robot_vacuum_reset_filter", life: 150 },
    { entity: "sensor.robot_vacuum_main_brush_left", name: "Hoofdborstel", icon: "mdi:brush", reset: "button.robot_vacuum_reset_main_brush", life: 300 },
    { entity: "sensor.robot_vacuum_side_brush_left", name: "Zijborstel", icon: "mdi:brush-variant", reset: "button.robot_vacuum_reset_side_brush", life: 200 },
    { entity: "sensor.robot_vacuum_sensor_dirty_left", name: "Sensoren", icon: "mdi:eye-outline", reset: "button.robot_vacuum_reset_sensor_dirty", life: 30 },
  ],
  alerts: [{ entity: "binary_sensor.robot_vacuum_water_shortage", name: "Waterreservoir leeg", icon: "mdi:water-off-outline" }],
  attached: [
    { entity: "binary_sensor.robot_vacuum_mop_attached", name: "Dweil" },
    { entity: "binary_sensor.robot_vacuum_water_box_attached", name: "Waterreservoir" },
  ],
};
const VAC_BUSY = new Set(["cleaning", "returning"]);
const VAC_RUN = new Set([...VAC_BUSY, "paused"]); /* a run is in progress: its path is drawn */
const MODES = ["home", "vacuum"];
/* the former Lights and Climate modes are one "home" mode since 1.5.0; old config and links still work */
const MODE_ALIAS = { lights: "home", climate: "home" };
const modeOf = (m) => MODE_ALIAS[m] || m;

/* battery sensors that are not a battery to replace (the car) */
const BATTERY_EXCLUDE = ["sensor.bizzylectric_battery_level"];
const BATTERY_THRESHOLD = 20;
const OUTSIDE = "outside";

/* climate tint: cold blue -> green -> amber -> coral */
const TEMP_STOPS = [[14, [110, 168, 224]], [18, [110, 196, 190]], [20, [95, 184, 138]], [22, [240, 180, 83]], [25, [232, 121, 90]]];

const OFFISH = new Set(["off", "standby", "idle", "unavailable", "unknown"]);

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (v) => (v === null || v === undefined || v === "" ? NaN : Number(v));
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
/* the cards speak Dutch with Belgian number and date formats, whatever language Home Assistant itself uses */
const LOCALE = "nl-BE";
const lang = () => LOCALE;
const fmt = (h, v, d = 1) => (Number.isFinite(v)
  ? new Intl.NumberFormat(lang(h), { minimumFractionDigits: d, maximumFractionDigits: d }).format(v) : "—");
const deg = (h, v) => (Number.isFinite(v) ? `${fmt(h, v, 1)}°` : "—");
const cap = (s) => String(s ?? "").replace(/^./, (c) => c.toUpperCase());

/* Home Assistant's state words in Dutch; HA's own formatter would answer in its UI language (en) */
const STATES = {
  on: "aan", off: "uit", unavailable: "niet bereikbaar", unknown: "onbekend",
  open: "open", closed: "dicht", opening: "gaat open", closing: "gaat dicht", stopped: "gestopt",
  playing: "speelt", paused: "gepauzeerd", idle: "inactief", standby: "stand-by", buffering: "laadt",
  cleaning: "stofzuigt", docked: "in het dock", returning: "keert terug", error: "fout",
};
/* binary sensors by device class: [on, off] */
const BINARY = {
  running: ["draait", "staat stil"], problem: ["probleem", "ok"], connectivity: ["verbonden", "niet verbonden"],
  door: ["open", "dicht"], window: ["open", "dicht"], opening: ["open", "dicht"], motion: ["beweging", "geen beweging"],
  occupancy: ["bezet", "vrij"], battery: ["laag", "normaal"], plug: ["ingeplugd", "uitgetrokken"],
};
/* the Roborock's own status text (xiaomi_miio `status` attribute) */
const VAC_STATUS = {
  Starting: "start", "Charger disconnected": "laadstation los", Idle: "inactief", "Remote control active": "afstandsbediening",
  Cleaning: "stofzuigt", "Returning home": "keert terug", "Manual mode": "manueel", Charging: "laadt",
  "Charging problem": "laadprobleem", Paused: "gepauzeerd", "Spot cleaning": "plek poetsen", Error: "fout",
  "Shutting down": "schakelt uit", Updating: "update", Docking: "naar het dock", "Going to target": "naar doel",
  "Zoned cleaning": "zone poetsen", "Segment cleaning": "kamer poetsen", "Charging complete": "opgeladen",
  "Device offline": "offline",
};
const FAN_SPEEDS = { Silent: "Stil", Quiet: "Stil", Standard: "Standaard", Balanced: "Standaard", Medium: "Medium", Turbo: "Turbo", Max: "Max", Gentle: "Zacht" };

/* an entity state in Dutch: numbers in nl-BE with their unit, known words translated, else HA's own text */
function stateText(h, st) {
  if (!st) return "—";
  const s = st.state;
  const a = st.attributes || {};
  if (st.entity_id.startsWith("binary_sensor.") && BINARY[a.device_class] && (s === "on" || s === "off")) {
    return cap(BINARY[a.device_class][s === "on" ? 0 : 1]);
  }
  if (STATES[s]) return cap(STATES[s]);
  if (s !== "" && Number.isFinite(Number(s))) {
    const prec = h.entities?.[st.entity_id]?.display_precision;
    const d = Number.isInteger(prec) ? prec : Math.min((s.split(".")[1] || "").length, 2);
    const unit = a.unit_of_measurement || "";
    return `${fmt(h, Number(s), d)}${unit ? (unit === "%" ? "" : " ") + unit : ""}`;
  }
  return h.formatEntityState ? h.formatEntityState(st) : s;
}

function tempColor(t) {
  if (!Number.isFinite(t)) return null;
  const s = TEMP_STOPS;
  if (t <= s[0][0]) return `rgb(${s[0][1].join(",")})`;
  for (let i = 1; i < s.length; i++) {
    if (t <= s[i][0]) {
      const f = (t - s[i - 1][0]) / (s[i][0] - s[i - 1][0]);
      const c = s[i - 1][1].map((a, k) => Math.round(a + (s[i][1][k] - a) * f));
      return `rgb(${c.join(",")})`;
    }
  }
  return `rgb(${s[s.length - 1][1].join(",")})`;
}

function ago(iso) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const s = Math.max((Date.now() - t) / 1000, 0);
  if (s < 60) return "net nu";
  if (s < 3600) return `${Math.round(s / 60)} min geleden`;
  if (s < 86400) return `${Math.round(s / 3600)} u geleden`;
  const d = Math.round(s / 86400);
  return `${d} ${d === 1 ? "dag" : "dagen"} geleden`;
}

const polyArea = (p) => {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const [a, b] = p[i];
    const [c, d] = p[(i + 1) % p.length];
    s += a * d - c * b;
  }
  return Math.abs(s) / 2;
};
const bbox = (p) => {
  const xs = p.map((q) => q[0]);
  const ys = p.map((q) => q[1]);
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
};

/*
 * An icon on the plan, centred on (x, y) in plan units, as HTML laid over the SVG (see .picons), never inside a
 * <foreignObject>: WebKit (Safari, the HA iOS/macOS apps) paints positioned content in a foreignObject without the
 * viewBox scaling, and ha-icon's inner ha-svg-icon is position: relative, so the icons landed far from their circles.
 * Percentages of the viewBox keep the icon on its spot at any width.
 */
function planIcon(vb, icon, x, y, size, cls) {
  const pct = (n) => `${Math.round(n * 1e6) / 1e4}%`;
  const box = `left:${pct((x - size / 2 - vb[0]) / vb[2])};top:${pct((y - size / 2 - vb[1]) / vb[3])};`
    + `width:${pct(size / vb[2])};height:${pct(size / vb[3])}`;
  return `<span class="pi ${cls}" style="${box}"><ha-icon icon="${esc(icon)}"></ha-icon></span>`;
}

/* a wall opening in plan notation: window, door (with swing), sliding door, garage door or gap (doorway, no door).
   shut: draw a door closed (leaf across the opening, no swing) instead of swung open, for a contact that reads closed */
function openingSvg(o, cls, shut = false) {
  const { a, b, c, t } = o;
  const w = b - a;
  const H = o.o === "h";
  const P = (u, v) => (H ? [u, c + v] : [c + v, u]);
  const L = (u1, v1, u2, v2, k) => {
    const [x1, y1] = P(u1, v1);
    const [x2, y2] = P(u2, v2);
    return `<line class="${k}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  };
  const cut = o.k === "gap" ? "cut gap" : "cut";
  let s = H
    ? `<rect class="${cut}" x="${a}" y="${c - 0.6}" width="${w}" height="${t + 1.2}"/>`
    : `<rect class="${cut}" x="${c - 0.6}" y="${a}" width="${t + 1.2}" height="${w}"/>`;
  s += L(a, 0, a, t, "jamb") + L(b, 0, b, t, "jamb");
  if (o.k === "win") {
    s += L(a, t * 0.36, b, t * 0.36, "glass") + L(a, t * 0.64, b, t * 0.64, "glass");
    if (!o.fix && w >= 150) {
      const m = a + w * (w >= 300 ? 0.5 : 0.64);
      s += L(m, t * 0.22, m, t * 0.78, "glass");
    }
  } else if (o.k === "door" && shut) {
    s += L(a, t / 2, b, t / 2, "leaf");
  } else if (o.k === "door") {
    const hu = o.hinge === "a" ? a : b;
    const ou = o.hinge === "a" ? b : a;
    const hv = o.sw > 0 ? t : 0;
    const [hx, hy] = P(hu, hv);
    const [ex, ey] = P(hu, hv + o.sw * w);
    const [ox, oy] = P(ou, hv);
    let d = Math.atan2(oy - hy, ox - hx) - Math.atan2(ey - hy, ex - hx);
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    s += `<line class="leaf" x1="${hx}" y1="${hy}" x2="${ex}" y2="${ey}"/>`;
    s += `<path class="swing" d="M${ex} ${ey}A${w} ${w} 0 0 ${d > 0 ? 1 : 0} ${ox} ${oy}"/>`;
  } else if (o.k === "slide") {
    const m = (a + b) / 2;
    s += L(a, t * 0.3, m + 16, t * 0.3, "leaf") + L(m - 16, t * 0.7, b, t * 0.7, "leaf");
  } else if (o.k === "garage") {
    s += L(a, t * 0.5, b, t * 0.5, "garage");
  }
  return `<g class="op ${cls}">${s}</g>`;
}

function stairsSvg(s) {
  const { x, y, w, h, n } = s;
  let g = `<rect class="stair" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
  for (let i = 1; i < n; i++) {
    const yy = (y + (h * i) / n).toFixed(1);
    g += `<line class="tread" x1="${x}" y1="${yy}" x2="${x + w}" y2="${yy}"/>`;
  }
  const cx = x + w / 2;
  const y0 = s.from === "end" ? y + h - 14 : y + 14;
  const y1 = s.from === "end" ? y + 16 : y + h - 16;
  g += `<circle class="sdot" cx="${cx}" cy="${y0}" r="6"/>`;
  g += `<line class="arrow" x1="${cx}" y1="${y0}" x2="${cx}" y2="${y1}" marker-end="url(#fp-arr)"/>`;
  const ly = s.from === "end" ? y + h + 32 : y - 14;
  g += `<text class="slabel" x="${cx}" y="${ly}" text-anchor="middle">${esc(s.label)}</text>`;
  return g;
}

const STYLE = `
  :host {
    --fp-lamp: #f0b453;
    --fp-heat: #e8795a;
    --fp-move: #5fb88a;
    --fp-alert: var(--error-color, #db4437);
    --fp-warn: var(--warning-color, #e0a030);
    --fp-sel: var(--primary-color, #03a9f4);
    --fp-surface: var(--ha-card-background, var(--card-background-color, #1c1c1c));
    --fp-text: var(--primary-text-color);
    --fp-muted: var(--secondary-text-color);
    --fp-line: var(--divider-color, rgba(127, 127, 127, 0.2));
    --fp-radius: var(--ha-card-border-radius, 12px);
    --fp-quiet: color-mix(in srgb, var(--fp-text) 6%, transparent);
    --fp-quiet-hover: color-mix(in srgb, var(--fp-text) 10%, transparent);
    --fp-wall: color-mix(in srgb, var(--fp-text) 80%, var(--fp-surface));
    --fp-floor: color-mix(in srgb, var(--fp-text) 4%, var(--fp-surface));
    display: block;
    container-type: inline-size;
    font-family: var(--ha-font-family-body, inherit);
    color: var(--fp-text);
    -webkit-tap-highlight-color: transparent;
  }
  * { box-sizing: border-box; }
  button {
    font: inherit; color: inherit; border: 0; background: none; padding: 0; margin: 0;
    cursor: pointer; text-align: left;
  }
  button:focus-visible, [tabindex]:focus-visible { outline: 2px solid var(--fp-sel); outline-offset: 2px; }
  ha-icon { --mdc-icon-size: 20px; display: inline-flex; }
  .num { font-variant-numeric: tabular-nums; }

  .wrap { display: grid; gap: 10px; grid-template-columns: minmax(0, 8fr) minmax(0, 5fr); align-items: start; }
  .card {
    background: var(--fp-surface);
    border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--fp-line));
    border-radius: var(--fp-radius);
    min-width: 0;
  }
  .main { padding: 12px 12px 8px; }
  .side { padding: 14px; display: flex; flex-direction: column; gap: 14px; }

  /* floor tabs + mode */
  .head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 4px; }
  .tabs { display: flex; gap: 6px; flex: 1 1 auto; min-width: 0; }
  .tab {
    display: flex; align-items: center; gap: 8px; min-width: 0; flex: 0 1 auto;
    padding: 5px 12px 5px 5px; border-radius: 10px; background: var(--fp-quiet);
    transition: background-color 160ms ease, box-shadow 160ms ease;
  }
  .tab:hover { background: var(--fp-quiet-hover); }
  .tab.on {
    background: color-mix(in srgb, var(--fp-sel) 13%, var(--fp-surface));
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--fp-sel) 45%, transparent);
  }
  .tab svg { width: 42px; height: 36px; flex: none; display: block; }
  .tab .tt { min-width: 0; }
  .tab .tn { display: block; font-size: 13px; font-weight: 500; line-height: 1.2; white-space: nowrap; }
  .tab .ts { display: block; font-size: 11.5px; color: var(--fp-muted); white-space: nowrap; }
  .tab .ts.lit { color: var(--fp-lamp); }
  .thumb .tw { fill: var(--fp-wall); }
  .thumb .tr.base { fill: color-mix(in srgb, var(--fp-text) 9%, var(--fp-surface)); }
  .seg { display: inline-flex; background: var(--fp-quiet); border-radius: 17px; padding: 3px; gap: 2px; margin-left: auto; }
  .seg button {
    height: 28px; padding: 0 11px 0 9px; border-radius: 14px; font-size: 12.5px; color: var(--fp-muted);
    display: inline-flex; align-items: center; gap: 5px;
  }
  .seg button ha-icon { --mdc-icon-size: 16px; }
  .seg button.on { background: var(--fp-surface); color: var(--fp-text); box-shadow: 0 1px 2px rgba(0, 0, 0, 0.18); }

  /* the plan */
  svg.plan { width: 100%; height: auto; display: block; user-select: none; -webkit-user-select: none; touch-action: manipulation; }
  .plan .room { stroke: transparent; stroke-width: 12; cursor: pointer; transition: fill 260ms ease, stroke 160ms ease; outline: none; }
  .plan .room.base { fill: var(--fp-floor); }
  .plan .room:hover { stroke: color-mix(in srgb, var(--fp-text) 22%, transparent); }
  .plan .room:focus-visible { stroke: var(--fp-sel); }
  .plan .room.sel { stroke: var(--fp-sel); stroke-width: 16; }
  .plan .room.inert { cursor: default; fill: color-mix(in srgb, var(--fp-text) 8%, var(--fp-surface)); }
  .plan .room.inert:hover { stroke: transparent; }
  .plan .glow { pointer-events: none; }
  .plan .walls rect { fill: var(--fp-wall); }
  .plan .cut { fill: var(--fp-surface); }
  .plan .cut.gap { fill: var(--fp-floor); }
  .plan .jamb { stroke: var(--fp-wall); stroke-width: 2.5; }
  .plan .glass { stroke: var(--fp-muted); stroke-width: 2; }
  .plan .leaf { stroke: var(--fp-wall); stroke-width: 3.5; }
  .plan .swing { fill: none; stroke: var(--fp-muted); stroke-width: 1.6; stroke-dasharray: 7 6; }
  .plan .garage { stroke: var(--fp-muted); stroke-width: 5; stroke-dasharray: 18 8; }
  .plan .gdoor { cursor: pointer; outline: none; }
  .plan .gdoor .hit { fill: transparent; }
  .plan .gdoor .garage { stroke: var(--fp-text); stroke-width: 9; }
  .plan .gdoor:hover .hit, .plan .gdoor:focus-visible .hit { fill: var(--fp-quiet-hover); }
  /* contact known: shut = solid green line, open = red, still dashed (the door is overhead); armed below wins */
  .plan .gdoor.shut .garage { stroke: var(--fp-move); stroke-dasharray: none; }
  .plan .gdoor.shut .cut { fill: color-mix(in srgb, var(--fp-move) 50%, var(--fp-surface)); }
  .plan .gdoor.open .garage { stroke: var(--fp-alert); }
  .plan .gdoor.open .cut { fill: color-mix(in srgb, var(--fp-alert) 35%, var(--fp-surface)); }
  .plan .gdoor.armed .garage { stroke: var(--fp-alert); stroke-dasharray: none; }
  .plan .gdoor.armed .hit { fill: color-mix(in srgb, var(--fp-alert) 18%, transparent); }
  .plan .op.sensed .leaf { stroke: var(--fp-move); }
  .plan .op.sensed.unknown .leaf { stroke: var(--fp-muted); stroke-dasharray: 6 6; }
  .plan .op.open .leaf, .plan .op.open .swing { stroke: var(--fp-alert); stroke-dasharray: none; stroke-width: 5; }
  .plan .op.open .cut { fill: color-mix(in srgb, var(--fp-alert) 35%, var(--fp-surface)); }
  .plan .op.shut .leaf { stroke-width: 8; }
  .plan .op.shut .cut { fill: color-mix(in srgb, var(--fp-move) 50%, var(--fp-surface)); }
  .plan .stair { fill: none; stroke: var(--fp-muted); stroke-width: 2; }
  .plan .tread { stroke: var(--fp-muted); stroke-width: 1.4; }
  .plan .sdot { fill: var(--fp-muted); }
  .plan .arrow { stroke: var(--fp-muted); stroke-width: 2.5; }
  .plan .mk { fill: var(--fp-muted); }
  .plan .slabel { font-size: 22px; fill: var(--fp-muted); letter-spacing: 2px; font-weight: 600; }
  .plan .ramp { fill: var(--fp-quiet); }
  .plan .grate { fill: none; stroke: var(--fp-muted); stroke-width: 2; }
  .plan .closet { fill: color-mix(in srgb, var(--fp-text) 8%, var(--fp-surface)); }
  .plan .thin { stroke: var(--fp-muted); stroke-width: 1.5; }
  .plan .dash { stroke-dasharray: 6 6; }
  .plan .vide { fill: var(--fp-surface); }
  .plan .vide-x { stroke: var(--fp-line); stroke-width: 1.5; }
  .plan .rail { fill: none; stroke: var(--fp-wall); stroke-width: 4; }
  .plan .flue { fill: var(--fp-surface); stroke: var(--fp-wall); stroke-width: 2; }
  .plan .compass { fill: var(--fp-muted); font-size: 22px; letter-spacing: 5px; font-weight: 600; opacity: 0.6; }
  .plan .labels { pointer-events: none; }
  .plan .rname { fill: var(--fp-text); font-weight: 500; }
  .plan .rname.inert { fill: var(--fp-muted); font-weight: 400; letter-spacing: 1px; }
  .plan .rtemp { fill: var(--fp-text); font-weight: 300; }
  .plan .rtemp.heat { fill: var(--fp-heat); font-weight: 400; }
  .plan .rsub { fill: var(--fp-muted); }
  /* .badge colours both the circle on the plan and its icon in the overlay */
  .badge { color: var(--fp-muted); }
  .plan .badge circle { fill: var(--fp-surface); stroke: currentColor; stroke-width: 3; }
  .badge.move { color: var(--fp-move); }
  .badge.door { color: var(--fp-alert); }
  .badge.batt { color: var(--fp-warn); }
  .badge.lit { color: var(--fp-lamp); }
  .badge.heat { color: var(--fp-heat); }
  .badge.media, .badge.dev { color: var(--fp-sel); }
  .plan .badge.pulse circle { animation: fp-pulse 2.2s ease-in-out infinite; }
  .plan .room.vac { fill: var(--fp-floor); }
  .plan .room.vac.pick { fill: color-mix(in srgb, var(--fp-sel) 30%, var(--fp-surface)); }
  .plan .room.vac.busy { fill: color-mix(in srgb, var(--fp-move) 22%, var(--fp-surface)); }
  .plan .room.vac.no { fill: var(--fp-surface); cursor: default; }
  .plan .room.vac.no:hover { stroke: transparent; }
  .plan .rname.no { fill: var(--fp-muted); }
  .plan .robot, .pi.robot { color: var(--fp-sel); }
  .plan .robot circle { fill: var(--fp-surface); stroke: currentColor; stroke-width: 4; }
  .plan .robot.busy circle { animation: fp-pulse 2.2s ease-in-out infinite; }
  .plan .vpath { fill: none; stroke: var(--fp-sel); stroke-width: 6; stroke-linecap: round; stroke-linejoin: round; opacity: 0.5; pointer-events: none; }
  .plan .lamp { cursor: pointer; outline: none; }
  .plan .lamp .halo { fill: var(--fp-lamp); opacity: 0; transition: opacity 260ms ease; }
  .plan .lamp.on .halo { opacity: 0.2; }
  .plan .lamp .dot { fill: var(--fp-surface); stroke: var(--fp-muted); stroke-width: 3; }
  .plan .lamp.on .dot { fill: color-mix(in srgb, var(--fp-lamp) 30%, var(--fp-surface)); stroke: var(--fp-lamp); }
  .plan .lamp:hover .dot, .plan .lamp:focus-visible .dot { stroke: var(--fp-text); }
  .plan .lamp text { fill: var(--fp-muted); font-size: 24px; text-anchor: middle; }
  .plan .lamp.on text { fill: var(--fp-lamp); }
  .pi.lamp { color: var(--fp-muted); }
  .pi.lamp.on { color: var(--fp-lamp); }
  /* icon overlay: same box as the SVG (display: block, height from the viewBox), positions in % of the viewBox */
  .planbox { position: relative; }
  .picons { position: absolute; inset: 0; pointer-events: none; }
  .pi { position: absolute; }
  /* flex, not block: ha-svg-icon is inline-flex, and on a line box its vertical-align: middle drops a small icon */
  .pi ha-icon { display: flex; width: 100%; height: 100%; --mdc-icon-size: 100%; }
  @keyframes fp-pulse { 0%, 100% { stroke-opacity: 1; } 50% { stroke-opacity: 0.2; } }
  @media (prefers-reduced-motion: reduce) { .plan .badge.pulse circle { animation: none; } }

  /* side panel */
  .sh { display: flex; align-items: center; gap: 12px; }
  .sh .ic {
    flex: none; width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center;
    background: var(--fp-quiet); color: var(--fp-muted);
  }
  .sh .ic.lit { background: color-mix(in srgb, var(--fp-lamp) 26%, var(--fp-surface)); color: var(--fp-lamp); }
  .sh .who { flex: 1; min-width: 0; }
  .sh .t { font-size: 17px; font-weight: 500; line-height: 1.25; }
  .sh .m { font-size: 12.5px; color: var(--fp-muted); margin-top: 2px; }
  .back {
    flex: none; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center;
    background: var(--fp-quiet); color: var(--fp-muted);
  }
  .back:hover { background: var(--fp-quiet-hover); }
  .lbl { font-size: 12.5px; color: var(--fp-muted); margin-bottom: 7px; display: flex; align-items: center; gap: 8px; }
  .lbl .aside { margin-left: auto; }
  .pills { display: flex; flex-wrap: wrap; gap: 6px; }
  .pill {
    display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px 0 9px; border-radius: 16px;
    background: var(--fp-quiet); color: var(--fp-muted); font-size: 13px; font-weight: 500; white-space: nowrap;
    transition: background-color 160ms ease, color 160ms ease;
  }
  .pill ha-icon { --mdc-icon-size: 17px; }
  .pill:hover { background: var(--fp-quiet-hover); }
  .pill.on { background: color-mix(in srgb, var(--fp-lamp) 22%, var(--fp-surface)); color: var(--fp-lamp); }
  .pill.main { font-weight: 600; }
  .pill.bad { opacity: 0.5; }
  .clim {
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
    padding: 12px 12px 12px 14px; border-radius: 12px; background: var(--fp-quiet);
  }
  .tnow { line-height: 1; }
  .tnow .v { font-size: 40px; font-weight: 250; letter-spacing: -1px; }
  .tnow .k { display: block; font-size: 12px; color: var(--fp-muted); margin-top: 5px; }
  .tset { display: flex; align-items: center; gap: 6px; }
  .step {
    width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center;
    background: var(--fp-surface); color: var(--fp-text);
  }
  .step:hover { background: color-mix(in srgb, var(--fp-text) 10%, var(--fp-surface)); }
  .tv { text-align: center; min-width: 66px; }
  .tv b { display: block; font-size: 20px; font-weight: 500; }
  .tv small { font-size: 11.5px; color: var(--fp-muted); }
  .tv.heat b, .tv.heat small { color: var(--fp-heat); }
  .toff { font-size: 13px; color: var(--fp-muted); text-align: right; }
  .rows { display: flex; flex-direction: column; }
  .r {
    display: flex; align-items: center; gap: 10px; width: 100%; padding: 9px 2px; font-size: 14px;
    border-top: 1px solid var(--fp-line);
  }
  .rows > :first-child { border-top: 0; }
  .r ha-icon { color: var(--fp-muted); --mdc-icon-size: 18px; flex: none; }
  .r .k { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .r .v { color: var(--fp-muted); font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 60%; }
  .r.on ha-icon { color: var(--fp-sel); }
  .r.move ha-icon { color: var(--fp-move); }
  .r.alert ha-icon, .r.alert .v { color: var(--fp-alert); }
  .r.ok ha-icon { color: var(--fp-move); }
  .r.warn ha-icon, .r.warn .v { color: var(--fp-warn); }
  .r.armed { background: var(--fp-alert); color: #fff; border-radius: 8px; padding-left: 8px; padding-right: 8px; }
  .r.armed ha-icon, .r.armed .v { color: #fff; }
  .rr { display: flex; align-items: center; gap: 6px; border-top: 1px solid var(--fp-line); }
  .rows > .rr:first-child { border-top: 0; }
  .rr .go { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 8px 2px; }
  .rr .dot { flex: none; width: 9px; height: 9px; border-radius: 50%; background: var(--fp-line); }
  .rr .dot.lit { background: var(--fp-lamp); box-shadow: 0 0 0 3px color-mix(in srgb, var(--fp-lamp) 25%, transparent); }
  .rr .nm { flex: 1; min-width: 0; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rr .ics { display: inline-flex; gap: 4px; color: var(--fp-muted); }
  .rr .ics ha-icon { --mdc-icon-size: 15px; }
  .rr .ics .move { color: var(--fp-move); }
  .rr .ics .door { color: var(--fp-alert); }
  .rr .ics .batt { color: var(--fp-warn); }
  .rr .ics .on { color: var(--fp-sel); }
  .rr .ics .heat { color: var(--fp-heat); }
  .rr .tp { font-size: 14px; min-width: 44px; text-align: right; }
  .rr .tp.heat { color: var(--fp-heat); }
  .rr .bulb {
    flex: none; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center;
    background: var(--fp-quiet); color: var(--fp-muted);
  }
  .rr .bulb ha-icon { --mdc-icon-size: 18px; }
  .rr .bulb:hover { background: var(--fp-quiet-hover); }
  .rr .bulb.on { background: color-mix(in srgb, var(--fp-lamp) 24%, var(--fp-surface)); color: var(--fp-lamp); }
  .rr .bulb.none { visibility: hidden; }
  .alertbox {
    display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 10px; font-size: 13.5px;
    background: color-mix(in srgb, var(--fp-alert) 13%, var(--fp-surface)); color: var(--fp-alert);
  }
  .alertbox ha-icon { --mdc-icon-size: 18px; }
  .vacbar { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .vbtn {
    display: flex; align-items: center; justify-content: center; gap: 8px; height: 44px; border-radius: 12px;
    background: var(--fp-quiet); font-size: 14px; font-weight: 500;
  }
  .vbtn:hover { background: var(--fp-quiet-hover); }
  .vbtn.go { grid-column: 1 / -1; background: var(--fp-sel); color: var(--text-primary-color, #fff); }
  .vbtn.go:hover { background: color-mix(in srgb, var(--fp-sel) 85%, #000); }
  .vbtn[disabled] { opacity: 0.45; cursor: default; }
  .pill.sel { background: color-mix(in srgb, var(--fp-sel) 22%, var(--fp-surface)); color: var(--fp-sel); }
  .bar { display: block; height: 4px; border-radius: 2px; background: var(--fp-quiet); margin-top: 5px; overflow: hidden; }
  .bar i { display: block; height: 100%; background: var(--fp-move); }
  .bar i.warn { background: var(--fp-warn); }
  .r .kk { flex: 1; min-width: 0; display: block; }
  .r .kk .k { display: block; }
  .note { font-size: 13px; color: var(--fp-muted); line-height: 1.45; }
  .wait { padding: 28px 16px; text-align: center; color: var(--fp-muted); font-size: 14px; line-height: 1.5; }

  @container (max-width: 780px) {
    .wrap { grid-template-columns: minmax(0, 1fr); }
  }
  @container (max-width: 520px) {
    .main { padding: 10px 8px 6px; }
    .tab { padding: 4px 9px 4px 4px; gap: 6px; }
    .tab svg { width: 34px; height: 30px; }
    .seg button .t { display: none; }
    .seg button { padding: 0 9px; }
  }
`;

class FloorplanPanelCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._sel = null;
    this._mode = "home";
    this._pending = {};
    this._timers = {};
    this._compact = false;
    this._held = false;
    this._armed = null; // two-tap confirm: key of the control waiting for its second tap
    this._onPlan = () => this._render();
    this._onLocation = () => { if (this._urlState()) this._render(); };
    const root = this.shadowRoot;
    root.addEventListener("click", (ev) => this._onClick(ev));
    root.addEventListener("keydown", (ev) => {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      const el = ev.composedPath().find((n) => n.dataset?.act);
      if (!el || el.tagName === "BUTTON") return; // buttons fire click themselves
      ev.preventDefault();
      this._act(el.dataset);
    });
    root.addEventListener("pointerdown", (ev) => {
      const el = ev.composedPath().find((n) => n.dataset?.hold);
      this._held = false;
      clearTimeout(this._hold);
      if (!el) return;
      this._hold = setTimeout(() => { this._held = true; this._moreInfo(el.dataset.hold); }, 500);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((t) => root.addEventListener(t, () => clearTimeout(this._hold)));
    root.addEventListener("contextmenu", (ev) => {
      const el = ev.composedPath().find((n) => n.dataset?.hold);
      if (el) { ev.preventDefault(); this._moreInfo(el.dataset.hold); }
    });
  }

  setConfig(config) {
    const c = config || {};
    const spaces = {};
    for (const [id, sp] of Object.entries(SPACES)) spaces[id] = { ...sp };
    for (const [id, sp] of Object.entries(c.spaces || {})) spaces[id] = { ...(spaces[id] || { name: id }), ...sp };
    const doors = { ...DOORS };
    for (const [k, v] of Object.entries(c.doors || {})) doors[k] = typeof v === "string" ? { ...(doors[k] || { name: k }), entity: v } : { ...doors[k], ...v };
    const lamps = { ...LAMPS };
    for (const [k, v] of Object.entries(c.lamps || {})) lamps[k] = typeof v === "string" ? { ...(lamps[k] || { name: k }), entity: v } : { ...lamps[k], ...v };
    this._config = c;
    this._spaces = spaces;
    this._doors = doors;
    this._lamps = lamps;
    this._garage = c.garage === false ? null : { ...GARAGE, ...(c.garage || {}) };
    this._roomMap = c.rooms || {};
    this._vac = c.vacuum === false ? null : { ...VACUUM, ...(c.vacuum || {}) };
    this._modes = [...new Set((c.modes || MODES).map(modeOf))].filter((m) => MODES.includes(m) && (m !== "vacuum" || this._vac));
    if (!this._modes.length) this._modes = ["home"];
    if (!this._modeSet) { this._mode = this._modes.includes(modeOf(c.mode)) ? modeOf(c.mode) : this._modes[0]; this._modeSet = true; }
    this._pick = this._pick || new Set();
    this._battMax = Number.isFinite(num(c.battery_threshold)) ? num(c.battery_threshold) : BATTERY_THRESHOLD;
    this._battExclude = new Set([...BATTERY_EXCLUDE, ...(c.battery_exclude || [])]);
    this._battIdx = null;
    this._commMap = null;
    if (!this._floor) this._floor = c.floor || "gv";
    this._urlState();
    this._ids = null;
    this._render();
  }

  set hass(hass) {
    const prev = this._hass;
    this._hass = hass;
    if (!this._config) return;
    for (const [e, p] of Object.entries(this._pending)) {
      if (num(hass.states[e]?.attributes?.temperature) === p.v || Date.now() > p.until) delete this._pending[e];
    }
    if (prev && (prev.entities !== hass.entities || prev.devices !== hass.devices)) { this._battIdx = null; this._commMap = null; this._ids = null; }
    if (!prev || !this._ids || this._watched().some((id) => prev.states[id] !== hass.states[id]) || this._mapChanged(prev, hass)) this._render();
  }

  get hass() { return this._hass; }

  /* the map sensors tick every 10 s; they only matter while a run is drawn */
  _mapChanged(prev, hass) {
    const v = this._vac;
    if (this._mode !== "vacuum" || !v?.map || !VAC_RUN.has(hass.states[v.entity]?.state)) return false;
    return Object.values(v.map).some((id) => prev.states[id] !== hass.states[id]);
  }

  getCardSize() { return 12; }

  getGridOptions() { return { columns: "full", rows: "auto" }; }

  /** Apply ?mode= / ?floor= from the URL once per navigation; returns true when something changed. */
  _urlState() {
    const q = new URLSearchParams(location.search);
    const key = location.pathname + location.search;
    if (key === this._urlKey || !this._modes) return false;
    this._urlKey = key;
    let changed = false;
    const mode = modeOf(q.get("mode"));
    if (mode && this._modes.includes(mode) && mode !== this._mode) { this._mode = mode; changed = true; }
    const floor = q.get("floor");
    const floors = this._config?.floors;
    if (floor && (!floors || floors.includes(floor)) && floor !== this._floor) { this._floor = floor; this._sel = null; changed = true; }
    return changed;
  }

  connectedCallback() {
    window.addEventListener(PLAN_EVENT, this._onPlan);
    window.addEventListener("location-changed", this._onLocation);
    this._urlState();
    this._tick = setInterval(() => this._render(), 60000);
    this._missingTimer = setTimeout(() => { this._missing = true; this._render(); }, 10000);
    if (window.ResizeObserver) {
      this._ro = new ResizeObserver(() => {
        const compact = this.clientWidth > 0 && this.clientWidth < 560;
        if (compact !== this._compact) { this._compact = compact; this._render(); }
      });
      this._ro.observe(this);
    }
    this._render();
  }

  disconnectedCallback() {
    window.removeEventListener(PLAN_EVENT, this._onPlan);
    window.removeEventListener("location-changed", this._onLocation);
    clearInterval(this._tick);
    clearTimeout(this._missingTimer);
    clearTimeout(this._armTimer);
    this._ro?.disconnect();
  }

  /* ---------- data ---------- */

  _plan() { return window.floorplanPlans?.[this._config?.plan || "home"]; }

  _spaceId(room) { return room.inert ? null : (this._roomMap[room.id] ?? room.space ?? null); }

  _door(key) {
    if (this._doors[key]) return { key, ...this._doors[key] };
    return key.includes(".") ? { key, entity: key, name: this._hass?.states[key]?.attributes?.friendly_name || key } : null;
  }

  _watched() {
    if (this._ids) return this._ids;
    const ids = new Set();
    const add = (e) => e && ids.add(e);
    for (const sp of Object.values(this._spaces)) {
      add(sp.climate); add(sp.lights); add(sp.temperature); add(sp.occupancy);
      (sp.zones || []).forEach((z) => add(z.entity));
      (sp.scenes || []).forEach((s) => add(s.script));
      (sp.media || []).forEach((m) => add(m.entity));
      (sp.devices || []).forEach((d) => { add(d.entity); add(d.detail); });
    }
    Object.values(this._doors).forEach((d) => add(d.entity));
    Object.values(this._lamps).forEach((l) => add(l.entity));
    add(this._garage?.contact);
    if (this._vac) {
      const v = this._vac;
      [v.entity, v.battery, ...Object.values(v.last || {}), ...Object.values(v.current || {}),
        ...(v.maintenance || []).map((m) => m.entity), ...(v.alerts || []).map((a) => a.entity),
        ...(v.attached || []).map((a) => a.entity)].forEach(add);
    }
    Object.values(this._batteries()).flat().forEach((b) => add(b.entity));
    // the comm-status sensor of every watched device, so a sensor going dead (or coming back) re-renders
    const comm = this._commIdx();
    [...ids].forEach((e) => add(comm[this._hass?.entities?.[e]?.device_id]));
    this._ids = [...ids];
    return this._ids;
  }

  /* device id -> its entity with a `commStatus` attribute (ring-mqtt `*_info` sensors) */
  _commIdx() {
    if (this._commMap) return this._commMap;
    const h = this._hass;
    const idx = {};
    if (!h?.entities) return idx;
    for (const [eid, ent] of Object.entries(h.entities)) {
      if (ent.device_id && h.states[eid]?.attributes?.commStatus !== undefined) idx[ent.device_id] = eid;
    }
    this._commMap = idx;
    return idx;
  }

  /* the device of `eid` lost contact with its hub: { since } (last contact), else null */
  _commLost(eid) {
    const h = this._hass;
    const info = h.states[this._commIdx()[h.entities?.[eid]?.device_id]];
    if (info?.attributes?.commStatus !== "error") return null;
    return { since: info.attributes.lastCommTime || info.last_changed };
  }

  /* battery sensors grouped by space id (or OUTSIDE), from the entity/device registries */
  _batteries() {
    if (this._battIdx) return this._battIdx;
    const h = this._hass;
    const idx = {};
    if (!h?.entities) return idx;
    const byArea = {};
    for (const [id, sp] of Object.entries(this._spaces)) byArea[sp.area || id] = id;
    byArea[OUTSIDE] = OUTSIDE;
    for (const [eid, ent] of Object.entries(h.entities)) {
      if (this._battExclude.has(eid) || ent.hidden) continue;
      if (!eid.startsWith("sensor.") && !eid.startsWith("binary_sensor.")) continue;
      if (h.states[eid]?.attributes?.device_class !== "battery") continue;
      const dev = ent.device_id ? h.devices?.[ent.device_id] : null;
      const space = byArea[ent.area_id || dev?.area_id];
      if (!space) continue;
      const name = dev?.name_by_user || dev?.name || h.states[eid].attributes.friendly_name || eid;
      (idx[space] = idx[space] || []).push({ entity: eid, name });
    }
    this._battIdx = idx;
    return idx;
  }

  _battState(b) {
    const st = this._hass.states[b.entity];
    const lost = this._commLost(b.entity);
    if (st?.state === "unavailable" || lost) return { ...b, st, low: true, offline: true, since: lost?.since || st?.last_changed, pct: NaN, known: false };
    if (!st || OFFISH.has(st.state) && st.state !== "off") return { ...b, st, low: false, pct: NaN, known: false };
    if (b.entity.startsWith("binary_sensor.")) return { ...b, st, low: st.state === "on", pct: NaN, known: true };
    const pct = num(st.state);
    return { ...b, st, pct, low: Number.isFinite(pct) && pct <= this._battMax, known: Number.isFinite(pct) };
  }

  _battList(space) { return (this._batteries()[space] || []).map((b) => this._battState(b)); }

  _status(id) {
    const sp = this._spaces[id];
    if (!sp) return null;
    const h = this._hass;
    const S = (e) => (e ? h.states[e] : undefined);
    const lightZones = (sp.zones || []).filter((z) => z.kind !== "device");
    const groupOn = S(sp.lights)?.state === "on";
    const zonesOn = lightZones.filter((z) => S(z.entity)?.state === "on");
    const cl = S(sp.climate);
    let temp = num(S(sp.temperature)?.state);
    if (!Number.isFinite(temp)) temp = num(cl?.attributes?.current_temperature);
    const clOffline = !!sp.climate && (!cl || cl.state === "unavailable" || cl.state === "unknown");
    const heatOn = !!cl && !OFFISH.has(cl.state);
    const pend = this._pending[sp.climate];
    const target = heatOn ? (pend ? pend.v : num(cl.attributes.temperature)) : NaN;
    const heating = heatOn && Number.isFinite(temp) && Number.isFinite(target) && temp < target - 0.25;
    const occ = S(sp.occupancy);
    const doors = (sp.doors || []).map((k) => this._door(k)).filter(Boolean).map((d) => ({ ...d, st: S(d.entity), lost: this._commLost(d.entity) }));
    const media = (sp.media || []).map((m) => ({ ...m, st: S(m.entity) })).map((m) => ({ ...m, on: !!m.st && !OFFISH.has(m.st.state) }));
    const devices = (sp.devices || []).map((d) => {
      const st = S(d.entity);
      return { ...d, st, on: !!st && (d.active ? d.active.includes(st.state) : st.state === "on") };
    });
    return {
      id, sp, cl, clOffline, temp, target, heatOn, heating, occ,
      groupOn, zonesOn, lit: groupOn || zonesOn.length > 0,
      occupied: occ?.state === "on",
      doors, doorsOpen: doors.filter((d) => !d.lost && d.st?.state === "on"),
      media, devices,
      batteries: this._battList(id).sort((a, b) => (a.pct || 0) - (b.pct || 0)),
      battLow: this._battList(id).filter((b) => b.low),
    };
  }

  _roomArea(room) { return (polyArea(room.p) - (room.deduct || 0)) / 10000; }

  _roomDims(room) {
    if (room.p.length !== 4) return "";
    const b = bbox(room.p);
    return `${fmt(this._hass, (b.x2 - b.x1) / 100, 2)} × ${fmt(this._hass, (b.y2 - b.y1) / 100, 2)} m`;
  }

  /* ---------- actions ---------- */

  _onClick(ev) {
    if (this._held) { this._held = false; return; }
    const el = ev.composedPath().find((n) => n.dataset?.act);
    if (el) this._act(el.dataset);
  }

  _act(d) {
    const h = this._hass;
    // two-tap controls (the garage door): the first tap arms for 3 s, the second runs; a stray tap moves nothing
    if (d.confirm) {
      const armed = this._armed === d.confirm;
      clearTimeout(this._armTimer);
      this._armed = armed ? null : d.confirm;
      if (!armed) this._armTimer = setTimeout(() => { this._armed = null; this._render(); }, 3000);
      this._render();
      if (!armed) return;
    }
    switch (d.act) {
      case "floor": this._floor = d.floor; this._sel = null; this._render(); break;
      case "mode": this._mode = d.mode; this._render(); break;
      case "room":
        if (this._mode === "vacuum") {
          const sp = d.space;
          if (!this._vacSegs(sp).length) break;
          if (this._pick.has(sp)) this._pick.delete(sp); else this._pick.add(sp);
          this._render();
          break;
        }
        this._sel = this._sel === d.room ? null : d.room;
        this._render();
        // stacked layout (phone): the room panel sits below the plan, bring it into view
        if (this._sel && this.clientWidth < 780) this.shadowRoot.querySelector(".side")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        break;
      case "back": this._sel = null; this._render(); break;
      case "toggle": h.callService("homeassistant", "toggle", { entity_id: d.entity }); break;
      case "off": h.callService("homeassistant", "turn_off", { entity_id: d.entities.split(",") }); break;
      case "run": h.callService("script", "turn_on", { entity_id: d.entity }); break;
      case "more-info": this._moreInfo(d.entity); break;
      case "temp": this._stepTemp(d.entity, Number(d.delta)); break;
      case "vac": this._vacAct(d.cmd, d.value); break;
      default: break;
    }
  }

  _vacSegs(space) { return (this._vac?.segments || {})[space] || []; }

  _vacAct(cmd, value) {
    const h = this._hass;
    const entity_id = this._vac.entity;
    switch (cmd) {
      case "rooms": {
        const segments = [...this._pick].flatMap((sp) => this._vacSegs(sp));
        if (!segments.length) return;
        h.callService("xiaomi_miio", "vacuum_clean_segment", { entity_id, segments });
        this._pick.clear();
        this._render();
        break;
      }
      case "pick-all":
        Object.keys(this._vac.segments || {}).forEach((sp) => this._pick.add(sp));
        this._render();
        break;
      case "pick-none": this._pick.clear(); this._render(); break;
      case "fan": h.callService("vacuum", "set_fan_speed", { entity_id, fan_speed: value }); break;
      default: h.callService("vacuum", cmd, { entity_id }); break; // start, pause, stop, return_to_base, locate
    }
  }

  _stepTemp(entity, delta) {
    const st = this._hass.states[entity];
    if (!st) return;
    const a = st.attributes;
    const step = num(a.target_temp_step) || 0.5;
    const cur = this._pending[entity]?.v ?? num(a.temperature);
    if (!Number.isFinite(cur)) return;
    const v = Math.round(clamp(cur + Math.sign(delta) * step, num(a.min_temp) || 5, num(a.max_temp) || 30) / step) * step;
    this._pending[entity] = { v, until: Date.now() + 15000 };
    this._render();
    clearTimeout(this._timers[entity]);
    this._timers[entity] = setTimeout(() => {
      this._hass.callService("climate", "set_temperature", { entity_id: entity, temperature: v });
    }, 700);
  }

  _moreInfo(entityId) {
    if (!entityId) return;
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }

  /* ---------- rendering ---------- */

  _render() {
    if (!this._config || !this._hass || !this.shadowRoot) return;
    const plan = this._plan();
    if (!plan) {
      this.shadowRoot.innerHTML = `<style>${STYLE}</style><div class="card wait">${this._missing
        ? `Grondplan <b>${esc(this._config.plan || "home")}</b> niet gevonden.<br>Registreer de plan-resource (docs/floorplan-dashboard.md).`
        : "Grondplan laden…"}</div>`;
      return;
    }
    const floors = this._floors(plan);
    const floor = floors.find((f) => f.id === this._floor) || floors[0];
    this._floor = floor.id;
    const status = {};
    for (const f of plan.floors) {
      for (const r of f.rooms) {
        const id = this._spaceId(r);
        if (id && !(id in status)) status[id] = this._status(id);
      }
    }
    const room = this._sel ? floor.rooms.find((r) => r.id === this._sel) : null;
    if (this._sel && !room) this._sel = null;
    const focusKey = this.shadowRoot.activeElement?.dataset?.key;
    this.shadowRoot.innerHTML = `<style>${STYLE}</style>
      <div class="wrap">
        <section class="card main">${this._head(plan, floor, status)}${this._planSvg(plan, floor, status)}</section>
        <section class="card side">${this._mode === "vacuum" ? this._vacPanel(floor, status)
          : room ? this._detail(floor, room, status) : this._overview(floor, status)}</section>
      </div>`;
    if (focusKey) this.shadowRoot.querySelector(`[data-key="${CSS.escape(focusKey)}"]`)?.focus();
  }

  _floors(plan) {
    const want = this._config.floors;
    const list = want ? plan.floors.filter((f) => want.includes(f.id)) : plan.floors;
    return list.length ? list : plan.floors;
  }

  _floorRooms(floor) { return floor.rooms.filter((r) => !r.inert && !r.merge && this._spaceId(r)); }

  _head(plan, floor, status) {
    const floors = this._floors(plan);
    const tabs = (floors.length > 1 ? floors : []).map((f) => {
      const ids = [...new Set(this._floorRooms(f).map((r) => this._spaceId(r)))];
      const lit = ids.filter((id) => status[id]?.lit).length;
      const temps = ids.map((id) => status[id]?.temp).filter(Number.isFinite);
      const avg = temps.length ? temps.reduce((s, t) => s + t, 0) / temps.length : NaN;
      const vac = ids.filter((id) => this._vacSegs(id).length).length;
      const sub = this._mode === "vacuum" ? (vac ? `${vac} ${vac === 1 ? "kamer" : "kamers"}` : "niet in kaart")
        : [lit ? `${lit} verlicht` : "donker", Number.isFinite(avg) ? deg(this._hass, avg) : ""].filter(Boolean).join(" · ");
      return `<button class="tab ${f.id === floor.id ? "on" : ""}" data-act="floor" data-floor="${esc(f.id)}" data-key="floor-${esc(f.id)}"
        aria-pressed="${f.id === floor.id}">${this._thumb(f, status)}
        <span class="tt"><span class="tn">${esc(this._compact ? f.short || f.name : f.name)}</span>
        <span class="ts ${lit && this._mode === "home" ? "lit" : ""}">${esc(sub)}</span></span></button>`;
    }).join("");
    const seg = (mode, icon, label) => `<button class="${this._mode === mode ? "on" : ""}" data-act="mode" data-mode="${mode}"
      data-key="mode-${mode}" aria-pressed="${this._mode === mode}" title="${label}"><ha-icon icon="${icon}"></ha-icon><span class="t">${label}</span></button>`;
    const info = { home: ["mdi:home-outline", "Huis"], vacuum: ["mdi:robot-vacuum", "Stofzuiger"] };
    const segs = this._modes.length > 1 ? `<div class="seg">${this._modes.map((m) => seg(m, ...info[m])).join("")}</div>` : "";
    return tabs || segs ? `<div class="head"><div class="tabs">${tabs}</div>${segs}</div>` : "";
  }

  _fill(room, status) {
    const s = status[this._spaceId(room)];
    if (!s) return { cls: "base", attr: "" };
    if (this._mode === "vacuum") {
      const sp = this._spaceId(room);
      if (!this._vacSegs(sp).length) return { cls: "vac no", attr: "" };
      return { cls: `vac${this._pick.has(sp) ? " pick" : ""}`, attr: "" };
    }
    /* home: the room is tinted by its temperature; a lit room also glows (an overlay, see _planSvg) */
    const c = tempColor(s.temp);
    const tint = c ? { cls: "", attr: ` style="fill:${c};fill-opacity:${s.heatOn ? 0.34 : 0.2}"` } : { cls: "base", attr: "" };
    return { ...tint, glow: !!s.lit };
  }

  _thumb(floor, status) {
    const rooms = floor.rooms.map((r) => {
      const f = this._fill(r, status);
      const attr = f.glow ? ' fill="url(#fp-lit-t)"' : f.attr;
      return `<polygon class="tr ${f.glow ? "lit" : f.cls}" points="${r.p.map((q) => q.join(",")).join(" ")}"${attr}/>`;
    }).join("");
    const walls = floor.walls.filter((w) => w[1] >= 0).map((w) => `<rect class="tw" x="${w[0]}" y="${w[1]}" width="${w[2]}" height="${w[3]}"/>`).join("");
    return `<svg class="thumb" viewBox="-20 -20 1320 1040" aria-hidden="true"><defs>
      <radialGradient id="fp-lit-t"><stop offset="0" stop-color="var(--fp-lamp)" stop-opacity="0.9"/>
      <stop offset="1" stop-color="var(--fp-lamp)" stop-opacity="0.55"/></radialGradient></defs>${rooms}${walls}</svg>`;
  }

  _planSvg(plan, floor, status) {
    const h = this._hass;
    const vb = plan.viewBox || [-80, -170, 1390, 1300];
    const sel = this._sel;
    const selGroup = new Set(sel ? [sel, ...floor.rooms.filter((r) => r.merge === sel).map((r) => r.id)] : []);

    const rooms = floor.rooms.map((r) => {
      const id = this._spaceId(r);
      const s = status[id];
      const f = this._fill(r, status);
      const pts = r.p.map((q) => q.join(",")).join(" ");
      if (!s) return `<polygon class="room inert" points="${pts}"/>`;
      const target = r.merge || r.id;
      const hold = s.sp.lights || s.sp.climate || "";
      const name = this._label(r, s);
      return `<polygon class="room ${f.cls} ${selGroup.has(r.id) ? "sel" : ""}" points="${pts}"${f.attr}
        data-act="room" data-room="${esc(target)}" data-space="${esc(id)}" data-key="room-${esc(r.id)}" ${hold && this._mode !== "vacuum" ? `data-hold="${esc(hold)}"` : ""}
        tabindex="${r.merge ? -1 : 0}" role="button" aria-label="${esc(name)}"><title>${esc(name)}</title></polygon>`;
    }).join("");

    const glow = floor.rooms.filter((r) => this._fill(r, status).glow)
      .map((r) => `<polygon class="glow" points="${r.p.map((q) => q.join(",")).join(" ")}" fill="url(#fp-lit)"/>`).join("");

    const openings = (floor.openings || []).map((o) => {
      if (o.k === "garage" && this._garageOn(floor)) {
        // a wider invisible hit area over the door line, so it is easy to tap on a phone
        const pad = 60;
        const hit = o.o === "h"
          ? `<rect class="hit" x="${o.a}" y="${o.c - pad}" width="${o.b - o.a}" height="${o.t + 2 * pad}"/>`
          : `<rect class="hit" x="${o.c - pad}" y="${o.a}" width="${o.t + 2 * pad}" height="${o.b - o.a}"/>`;
        const armed = this._armed === "garage";
        const g = this._garageState();
        return `<g class="gdoor ${armed ? "armed" : ""} ${g.known ? (g.open ? "open" : "shut") : ""}" data-act="run" data-entity="${esc(this._garage.script)}" data-confirm="garage"
          data-key="garage-plan" tabindex="0" role="button" aria-label="${esc(this._garage.name)}${armed ? ": tik opnieuw" : ""}">
          ${openingSvg(o, "")}${hit}<title>${esc(this._garage.name)}</title></g>`;
      }
      if (!o.door) return openingSvg(o, "");
      const d = this._door(o.door);
      const st = d && h.states[d.entity];
      const cls = !st || !["on", "off"].includes(st.state) || this._commLost(d.entity) ? "unknown" : st.state === "on" ? "open" : "shut";
      return openingSvg(o, `sensed ${cls}`, cls === "shut");
    }).join("");

    const overlay = []; // HTML icons over the SVG, see planIcon()
    const lamps = (this._mode === "vacuum" ? [] : floor.lamps || []).map((l) => {
      const cfg = this._lamps[l.key];
      if (!cfg?.entity) return "";
      const st = h.states[cfg.entity];
      const on = st?.state === "on";
      const name = cfg.name || l.label || l.key;
      overlay.push(planIcon(vb, cfg.icon || "mdi:outdoor-lamp", l.x, l.y, 34, `lamp ${on ? "on" : ""}`));
      return `<g class="lamp ${on ? "on" : ""}" data-act="toggle" data-entity="${esc(cfg.entity)}" data-hold="${esc(cfg.entity)}"
        data-key="lamp-${esc(l.key)}" tabindex="0" role="button" aria-label="${esc(name)} ${on ? "aan" : "uit"}">
        <circle class="halo" cx="${l.x}" cy="${l.y}" r="66"/><circle class="dot" cx="${l.x}" cy="${l.y}" r="28"/>
        <text x="${l.x}" y="${l.y + (l.y < 0 ? -40 : 56)}">${esc(name)}</text></g>`;
    }).join("");

    const compass = plan.compass
      ? `<text class="compass" x="${vb[0] + 20}" y="${vb[1] + 40}">${esc(plan.compass.top.toUpperCase())}</text>
         <text class="compass" x="${vb[0] + 20}" y="${vb[1] + vb[3] - 22}">${esc(plan.compass.bottom.toUpperCase())}</text>`
      : "";

    const labels = floor.rooms.map((r) => this._roomLabel(r, status, vb, overlay)).join("") + this._robotSvg(floor, vb, overlay);

    return `<div class="planbox"><svg class="plan" viewBox="${vb.join(" ")}" role="group" aria-label="Grondplan ${esc(floor.name)}">
      <defs>
        <radialGradient id="fp-lit" cx="0.5" cy="0.5" r="0.75">
          <stop offset="0" stop-color="var(--fp-lamp)" stop-opacity="0.5"/>
          <stop offset="0.65" stop-color="var(--fp-lamp)" stop-opacity="0.24"/>
          <stop offset="1" stop-color="var(--fp-lamp)" stop-opacity="0.12"/>
        </radialGradient>
        <marker id="fp-arr" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path class="mk" d="M0 0L10 5L0 10z"/></marker>
      </defs>
      ${compass}${lamps}${rooms}${glow}${this._pathSvg(floor)}${floor.deco || ""}${(floor.stairs || []).map(stairsSvg).join("")}
      <g class="walls">${floor.walls.map((w) => `<rect x="${w[0]}" y="${w[1]}" width="${w[2]}" height="${w[3]}"/>`).join("")}</g>
      ${openings}${floor.over || ""}
      <g class="labels">${labels}</g>
    </svg><div class="picons" aria-hidden="true">${overlay.join("")}</div></div>`;
  }

  /* vacuum map mm -> plan cm via the floor's affine vacmap [a, b, c, d, e, f]: X = a*x + b*y + c, Y = d*x + e*y + f */
  _vacXY(floor) {
    const m = floor.vacmap;
    if (this._mode !== "vacuum" || !this._vac?.map || !Array.isArray(m) || m.length !== 6) return null;
    return (q) => [m[0] * q.x + m[1] * q.y + m[2], m[3] * q.x + m[4] * q.y + m[5]];
  }

  /* the current run's path, thinned to one point per ~4 cm so long runs stay light */
  _pathSvg(floor) {
    const xy = this._vacXY(floor);
    const st = this._hass.states[this._vac?.entity];
    if (!xy || !st || !VAC_RUN.has(st.state)) return "";
    const segs = this._hass.states[this._vac.map.path]?.attributes?.path;
    if (!Array.isArray(segs)) return "";
    const r = (n) => Math.round(n * 10) / 10;
    const d = segs.map((seg) => {
      let last = null;
      const pts = [];
      for (const q of seg || []) {
        if (!Number.isFinite(q?.x) || !Number.isFinite(q?.y)) continue;
        const p = xy(q);
        if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 4) continue;
        pts.push(p); last = p;
      }
      return pts.length > 1 ? "M" + pts.map((p) => `${r(p[0])} ${r(p[1])}`).join("L") : "";
    }).join("");
    return d ? `<path class="vpath" d="${d}"/>` : "";
  }

  /* live position from the map while a run is on, the charger while docked; without a vacmap, the dock room */
  _robotSvg(floor, vb, overlay) {
    if (this._mode !== "vacuum" || !this._vac) return "";
    const st = this._hass.states[this._vac.entity];
    const busy = st && VAC_BUSY.has(st.state);
    const xy = this._vacXY(floor);
    const pos = (e) => { const a = e && this._hass.states[e]?.attributes; return Number.isFinite(a?.x) && Number.isFinite(a?.y) ? a : null; };
    let at = null;
    if (xy) {
      const live = st && VAC_RUN.has(st.state) ? pos(this._vac.map.position) : null;
      const q = live || pos(this._vac.map.charger) || pos(this._vac.map.position);
      if (q) at = xy(q);
    }
    if (!at) {
      const room = floor.rooms.find((r) => this._spaceId(r) === this._vac.dock);
      if (!room) return "";
      const b = bbox(room.p);
      at = room.vac || [b.x2 - 70, b.y1 + 70];
    }
    const [x, y] = at.map((n) => Math.round(n));
    overlay.push(planIcon(vb, "mdi:robot-vacuum", x, y, 48, "robot"));
    return `<g class="robot ${busy ? "busy" : ""}"><circle cx="${x}" cy="${y}" r="38"/></g>`;
  }

  _vacPanel(floor, status) {
    const h = this._hass;
    const v = this._vac;
    const st = h.states[v.entity];
    const S = (e) => (e ? h.states[e] : undefined);
    const state = st ? stateText(h, st) : "Niet bereikbaar";
    const busy = st && VAC_BUSY.has(st.state);
    const batt = num(S(v.battery)?.state ?? st?.attributes?.battery_level);
    const raw = st?.attributes?.status;
    const said = raw ? cap(VAC_STATUS[raw] || raw) : "";
    const meta = [state, Number.isFinite(batt) ? `${fmt(h, batt, 0)}%` : "", said && said !== state ? said : ""]
      .filter(Boolean).join(" · ");

    let html = `<div class="sh"><span class="ic ${busy ? "lit" : ""}"><ha-icon icon="mdi:robot-vacuum"></ha-icon></span>
      <div class="who"><div class="t">${esc(v.name || st?.attributes?.friendly_name || "Stofzuiger")}</div><div class="m num">${esc(meta)}</div></div></div>`;

    (v.alerts || []).forEach((a) => {
      if (S(a.entity)?.state !== "on") return;
      html += `<button class="alertbox" data-act="more-info" data-entity="${esc(a.entity)}"><ha-icon icon="${esc(a.icon || "mdi:alert")}"></ha-icon><span>${esc(a.name)}</span></button>`;
    });

    // rooms to clean
    const spaces = [];
    for (const r of this._floorRooms(floor)) {
      const id = this._spaceId(r);
      if (this._vacSegs(id).length && !spaces.includes(id)) spaces.push(id);
    }
    const picks = spaces.filter((id) => this._pick.has(id));
    const roomPills = spaces.map((id) => `<button class="pill ${this._pick.has(id) ? "sel" : ""}" data-act="room" data-space="${esc(id)}"
      data-key="vp-${esc(id)}" aria-pressed="${this._pick.has(id)}"><ha-icon icon="${esc(status[id]?.sp?.icon || "mdi:floor-plan")}"></ha-icon>${esc(status[id]?.sp?.name || id)}</button>`).join("");
    if (spaces.length) {
      const all = picks.length === spaces.length;
      html += `<div><div class="lbl">Kamers<button class="pill aside" data-act="vac" data-cmd="${all ? "pick-none" : "pick-all"}" data-key="vp-all">
        ${all ? "Geen" : "Alle"}</button></div><div class="pills">${roomPills}</div></div>`;
    } else {
      html += `<div class="note">Op deze verdieping zijn geen kamers in kaart gebracht voor de stofzuiger.</div>`;
    }

    // actions
    const go = picks.length
      ? `<button class="vbtn go" data-act="vac" data-cmd="rooms" data-key="vgo"><ha-icon icon="mdi:play"></ha-icon>${picks.length} ${picks.length === 1 ? "kamer" : "kamers"} stofzuigen</button>`
      : `<button class="vbtn go" data-act="vac" data-cmd="start" data-key="vgo"><ha-icon icon="mdi:play"></ha-icon>${st?.state === "paused" ? "Verder" : "Alles stofzuigen"}</button>`;
    html += `<div class="vacbar">${go}
      <button class="vbtn" data-act="vac" data-cmd="pause" data-key="vpause" ${busy ? "" : "disabled"}><ha-icon icon="mdi:pause"></ha-icon>Pauze</button>
      <button class="vbtn" data-act="vac" data-cmd="return_to_base" data-key="vdock" ${st?.state === "docked" ? "disabled" : ""}><ha-icon icon="mdi:home-import-outline"></ha-icon>Naar dock</button>
      <button class="vbtn" data-act="vac" data-cmd="locate" data-key="vloc"><ha-icon icon="mdi:map-marker-question-outline"></ha-icon>Zoeken</button>
      <button class="vbtn" data-act="more-info" data-entity="${esc(v.entity)}" data-key="vmore"><ha-icon icon="mdi:dots-horizontal"></ha-icon>Meer</button></div>`;

    // suction
    const speeds = st?.attributes?.fan_speed_list || [];
    if (speeds.length) {
      html += `<div><div class="lbl">Zuigkracht</div><div class="pills">${speeds.map((f) => `<button class="pill ${st.attributes.fan_speed === f ? "sel" : ""}"
        data-act="vac" data-cmd="fan" data-value="${esc(f)}" data-key="fan-${esc(f)}">${esc(FAN_SPEEDS[f] || f)}</button>`).join("")}</div></div>`;
    }

    // run info
    const rows = [];
    const cur = v.current || {};
    const last = v.last || {};
    const area = (e) => { const n = num(S(e)?.state); return Number.isFinite(n) ? `${fmt(h, n, 0)} m²` : ""; };
    const mins = (e) => { const n = num(S(e)?.state); return Number.isFinite(n) ? `${Math.round(n / 60)} min` : ""; };
    if (busy) {
      rows.push(`<div class="r on"><ha-icon icon="mdi:robot-vacuum"></ha-icon><span class="k">Deze beurt</span>
        <span class="v">${esc([area(cur.area), mins(cur.duration)].filter(Boolean).join(" · ") || "Start")}</span></div>`);
    }
    const end = S(last.end);
    if (end && !OFFISH.has(end.state)) {
      rows.push(`<button class="r" data-act="more-info" data-entity="${esc(last.end)}"><ha-icon icon="mdi:history"></ha-icon><span class="k">Laatste beurt</span>
        <span class="v">${esc([ago(end.state), area(last.area), mins(last.duration)].filter(Boolean).join(" · "))}</span></button>`);
    }
    (v.attached || []).forEach((a) => {
      const x = S(a.entity);
      if (!x) return;
      rows.push(`<button class="r ${x.state === "on" ? "ok" : ""}" data-act="more-info" data-entity="${esc(a.entity)}">
        <ha-icon icon="${x.state === "on" ? "mdi:check-circle-outline" : "mdi:close-circle-outline"}"></ha-icon><span class="k">${esc(a.name)}</span>
        <span class="v">${x.state === "on" ? "Geplaatst" : "Niet geplaatst"}</span></button>`);
    });
    if (rows.length) html += `<div class="rows">${rows.join("")}</div>`;

    // maintenance: hours left against the part's life
    const maint = (v.maintenance || []).map((m) => {
      const x = S(m.entity);
      const sec = num(x?.state);
      if (!Number.isFinite(sec)) return "";
      const hrs = sec / 3600;
      const pct = m.life ? clamp((hrs / m.life) * 100, 0, 100) : NaN;
      const low = Number.isFinite(pct) ? pct <= 10 : hrs < 10;
      return `<button class="r ${low ? "warn" : ""}" data-act="more-info" data-entity="${esc(m.reset || m.entity)}" data-key="m-${esc(m.entity)}">
        <ha-icon icon="${esc(m.icon || "mdi:wrench-outline")}"></ha-icon><span class="kk"><span class="k">${esc(m.name)}</span>
        ${Number.isFinite(pct) ? `<span class="bar"><i class="${low ? "warn" : ""}" style="width:${pct.toFixed(0)}%"></i></span>` : ""}</span>
        <span class="v">${esc(`nog ${fmt(h, hrs, 0)} u`)}</span></button>`;
    }).join("");
    if (maint) html += `<div><div class="lbl">Onderhoud</div><div class="rows">${maint}</div></div>`;

    html += `<div class="note">Tik kamers op het plan aan om ze te kiezen en start dan. Tijdens een beurt worden de robot en zijn pad live van de kaart getekend.</div>`;
    return html;
  }

  _label(room, s) { return room.label || s?.sp?.name || room.id; }

  _roomLabel(room, status, vb, overlay) {
    if (room.nolabel) return "";
    const h = this._hass;
    const id = this._spaceId(room);
    const s = status[id];
    const b = bbox(room.p);
    const [x, y] = room.at || [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2];
    const name = this._label(room, s);
    const k = this._compact ? 1.45 : 1;
    const base = (room.small ? 27 : 34) * k;
    const fs = Math.max(Math.min(base, ((b.x2 - b.x1) * 0.86) / (name.length * 0.56)), 16);
    if (!s) return `<text class="rname inert" x="${x}" y="${y}" text-anchor="middle" font-size="${fs * 0.8}">${esc(name.toUpperCase())}</text>`;

 if (this._mode === "vacuum") {
      const ok = this._vacSegs(id).length > 0;
      let o = `<text class="rname ${ok ? "" : "no"}" x="${x}" y="${y}" text-anchor="middle" font-size="${fs}">${esc(name)}</text>`;
      if (ok && this._pick.has(id) && !room.small) {
        o += `<text class="rsub" x="${x}" y="${y + fs * 1.3}" text-anchor="middle" font-size="${fs * 0.7}">gekozen</text>`;
      }
      return o;
    }
    /* home: name, then the room's status icons right under it, then temperature (and heating/offline) */
    const w = b.x2 - b.x1;
    const roomy = !room.small && (b.y2 - b.y1) > 200;
    const icons = [];
    if (s.doorsOpen.length) icons.push(["door pulse", "mdi:door-open"]);
    if (s.battLow.length) icons.push(["batt", "mdi:battery-alert-variant-outline"]);
    if (s.lit) icons.push(["lit", "mdi:lightbulb-on"]);
    if (s.occupied) icons.push(["move", "mdi:motion-sensor"]);
    if (s.heating) icons.push(["heat", "mdi:fire"]);
    s.media.filter((m) => m.on).forEach((m) => icons.push(["media", m.icon || "mdi:play"]));
    s.devices.filter((d) => d.on).forEach((d) => icons.push(["dev", d.icon || "mdi:power"]));
    const r = Math.max(fs * 0.78, 16);
    const gapX = r * 0.35;
    const fit = Math.max(Math.floor((w * 0.9 + gapX) / (r * 2 + gapX)), 1);
    const shown = room.merge ? [] : icons.slice(0, fit);
    const showTemp = Number.isFinite(s.temp) && roomy;
    const ts = fs * 1.45;
    const sub = s.clOffline ? "thermostaat offline" : s.heating ? `verwarmt naar ${deg(h, s.target)}` : "";
    const showSub = sub && roomy;
    const gap = fs * 0.35;
    const total = fs + (shown.length ? gap + r * 2 : 0) + (showTemp ? gap + ts : 0) + (showSub ? gap * 0.5 + fs * 0.75 : 0);
    let cy = y - total / 2 + fs * 0.5; // line centre, text drawn with dominant-baseline central
    let out = `<text class="rname" x="${x}" y="${cy}" dominant-baseline="central" text-anchor="middle" font-size="${fs}">${esc(name)}</text>`;
    cy += fs * 0.5;
    if (shown.length) {
      const icy = cy + gap + r;
      const x0 = x - ((shown.length - 1) * (r * 2 + gapX)) / 2;
      const is = r * 1.25;
      shown.forEach(([cls, icon], i) => {
        const cx = x0 + i * (r * 2 + gapX);
        out += `<g class="badge ${cls}"><circle cx="${cx}" cy="${icy}" r="${r}"/></g>`;
        overlay.push(planIcon(vb, icon, cx, icy, is, `badge ${cls}`));
      });
      cy = icy + r;
    }
    if (showTemp) {
      cy += gap + ts / 2;
      out += `<text class="rtemp num ${s.heating ? "heat" : ""}" x="${x}" y="${cy}" dominant-baseline="central" text-anchor="middle" font-size="${ts}">${esc(deg(h, s.temp))}</text>`;
      cy += ts / 2;
    }
    if (showSub) {
      cy += gap * 0.5 + fs * 0.375;
      out += `<text class="rsub" x="${x}" y="${cy}" dominant-baseline="central" text-anchor="middle" font-size="${fs * 0.75}">${esc(sub)}</text>`;
    }
    return out;
  }

  _icons(s) {
    const out = [];
    if (s.doorsOpen.length) out.push(`<ha-icon class="door" icon="mdi:door-open"></ha-icon>`);
    if (s.battLow.length) out.push(`<ha-icon class="batt" icon="mdi:battery-alert-variant-outline"></ha-icon>`);
    if (s.occupied) out.push(`<ha-icon class="move" icon="mdi:motion-sensor"></ha-icon>`);
    if (s.heating) out.push(`<ha-icon class="heat" icon="mdi:fire"></ha-icon>`);
    s.media.filter((m) => m.on).forEach((m) => out.push(`<ha-icon class="on" icon="${esc(m.icon || "mdi:play")}"></ha-icon>`));
    s.devices.filter((d) => d.on).forEach((d) => out.push(`<ha-icon class="on" icon="${esc(d.icon || "mdi:power")}"></ha-icon>`));
    return out.join("");
  }

  /* what "off" has to switch: the group plus zones outside it (a plug lamp is often not a group member) */
  _lightIds(s) {
    if (!s) return [];
    return [...new Set([...(s.groupOn ? [s.sp.lights] : []), ...s.zonesOn.map((z) => z.entity)])];
  }

  _overview(floor, status) {
    const h = this._hass;
    const rooms = this._floorRooms(floor);
    const seen = new Set();
    const rows = [];
    let area = 0;
    floor.rooms.forEach((r) => { if (!r.inert) area += this._roomArea(r); });
    for (const r of rooms) {
      const id = this._spaceId(r);
      if (seen.has(id)) continue;
      seen.add(id);
      const s = status[id];
      const lightTarget = s.sp.lights || (s.sp.zones || [])[0]?.entity;
      const lightIds = this._lightIds(s);
      const bulb = lightTarget
        ? `<button class="bulb ${s.lit ? "on" : ""}" data-act="${s.lit ? "off" : "toggle"}" ${s.lit
          ? `data-entities="${esc(lightIds.join(","))}"` : `data-entity="${esc(lightTarget)}"`} data-key="bulb-${esc(id)}"
          aria-label="Verlichting ${esc(s.sp.name)} ${s.lit ? "uit" : "aan"}"><ha-icon icon="${s.lit ? "mdi:lightbulb-on" : "mdi:lightbulb-outline"}"></ha-icon></button>`
        : `<span class="bulb none"></span>`;
      const multi = rooms.filter((x) => this._spaceId(x) === id).length > 1;
      const label = multi ? s.sp.name : this._label(r, s);
      rows.push(`<div class="rr"><button class="go" data-act="room" data-room="${esc(r.id)}" data-key="row-${esc(r.id)}">
        <span class="dot ${s.lit ? "lit" : ""}"></span><span class="nm">${esc(label)}</span>
        <span class="ics">${this._icons(s)}</span>
        <span class="tp num ${s.heating ? "heat" : ""}">${Number.isFinite(s.temp) ? esc(deg(h, s.temp)) : ""}</span></button>${bulb}</div>`);
    }

    const ids = [...seen];
    const litIds = ids.flatMap((id) => this._lightIds(status[id]));
    const lampsOn = (floor.lamps || []).map((l) => this._lamps[l.key]?.entity).filter((e) => e && h.states[e]?.state === "on");
    const off = [...new Set([...litIds, ...lampsOn])];
    const alerts = [];
    for (const id of ids) {
      for (const d of status[id].doorsOpen) {
        if (alerts.some((a) => a.entity === d.entity)) continue;
        alerts.push(d);
      }
    }
    const offline = ids.filter((id) => status[id].clOffline);
    const alertHtml = (offline.length ? `<button class="alertbox" data-act="more-info" data-entity="${esc(status[offline[0]].sp.climate)}">
      <ha-icon icon="mdi:thermometer-off"></ha-icon><span>${offline.length === 1 ? `Thermostaat ${esc(status[offline[0]].sp.name)}` : `${offline.length} thermostaten`} offline · ${esc(ago(status[offline[0]].cl?.last_changed))}</span></button>` : "")
      + alerts.map((d) => `<button class="alertbox" data-act="more-info" data-entity="${esc(d.entity)}">
      <ha-icon icon="mdi:door-open"></ha-icon><span>${esc(d.name)} open · ${esc(ago(d.st?.last_changed))}</span></button>`).join("");

    const lamps = (floor.lamps || []).map((l) => {
      const cfg = this._lamps[l.key];
      if (!cfg?.entity) return "";
      const on = h.states[cfg.entity]?.state === "on";
      return `<button class="pill ${on ? "on" : ""}" data-act="toggle" data-entity="${esc(cfg.entity)}" data-key="pill-${esc(l.key)}">
        <ha-icon icon="${esc(cfg.icon || "mdi:outdoor-lamp")}"></ha-icon>${esc(cfg.name || l.label)}</button>`;
    }).join("");

    // every sensed door on this floor, open or closed
    const doorSeen = new Set();
    const doorRows = ids.flatMap((id) => status[id].doors).filter((d) => !doorSeen.has(d.entity) && doorSeen.add(d.entity))
      .map((d) => this._doorRow(d)).join("");

    // batteries to replace: rooms on this floor, plus outside devices on the floor that has the outside lamps
    const outside = (floor.lamps || []).length ? this._battList(OUTSIDE).filter((b) => b.low) : [];
    const battRows = [...ids.flatMap((id) => status[id].battLow.map((b) => ({ ...b, where: status[id].sp.name }))),
      ...outside.map((b) => ({ ...b, where: "Buiten" }))]
      .sort((a, b) => (a.pct || 0) - (b.pct || 0)).map((b) => this._battRow(b, true)).join("");

    // a floor that is one space (the basement) lists that space's devices instead of a single room row
    const devRows = ids.length === 1 ? status[ids[0]].devices.map((d) => this._deviceRow(d)).join("") : "";

    const litCount = ids.filter((id) => status[id].lit).length;
    return `<div class="sh"><span class="ic ${litCount ? "lit" : ""}"><ha-icon icon="mdi:floor-plan"></ha-icon></span>
        <div class="who"><div class="t">${esc(floor.name)}</div>
        <div class="m num">${esc(fmt(h, area, 1))} m² · ${ids.length} ${ids.length === 1 ? "ruimte" : "kamers"}${litCount ? ` · ${litCount} verlicht` : ""}</div></div></div>
      ${alertHtml}
      ${devRows ? `<div><div class="lbl">Toestellen</div><div class="rows">${devRows}</div></div>` : ""}
      ${ids.length > 1 || !devRows ? `<div><div class="lbl">Kamers${off.length ? `<button class="pill aside" data-act="off" data-entities="${esc(off.join(","))}"
        data-key="alloff"><ha-icon icon="mdi:lightbulb-group-off-outline"></ha-icon>Alles uit</button>` : ""}</div>
        <div class="rows">${rows.join("")}</div></div>` : ""}
      ${doorRows ? `<div><div class="lbl">Deuren</div><div class="rows">${doorRows}</div></div>` : ""}
      ${this._garageOn(floor) ? `<div><div class="lbl">Poort</div><div class="rows">${this._garageRow()}</div></div>` : ""}
      ${battRows ? `<div><div class="lbl">Batterijen vervangen<span class="aside">≤ ${esc(fmt(h, this._battMax, 0))}%</span></div><div class="rows">${battRows}</div></div>` : ""}
      ${lamps ? `<div><div class="lbl">Buiten</div><div class="pills">${lamps}</div></div>` : ""}
      <div class="note">Tik een kamer aan voor verlichting en verwarming. Lang indrukken opent de lichtgroep.${this._garageOn(floor)
        ? " De garagepoort beweegt na twee tikken, op het plan of hierboven." : ""}</div>`;
  }

  /* the floor has a garage opening and the control is on (never in vacuum mode, where a tap picks rooms) */
  _garageOn(floor) {
    return !!this._garage?.script && this._mode !== "vacuum" && (floor.openings || []).some((o) => o.k === "garage");
  }

  /* the door's contact: known (on/off and the sensor reachable), open, and since when */
  _garageState() {
    const st = this._garage?.contact && this._hass.states[this._garage.contact];
    const known = !!st && ["on", "off"].includes(st.state) && !this._commLost(st.entity_id);
    return { known, open: known && st.state === "on", since: st?.last_changed };
  }

  _garageRow() {
    const g = this._garage;
    const armed = this._armed === "garage";
    const d = this._garageState();
    const v = armed ? "Tik opnieuw om te bewegen" : d.known ? `${d.open ? "Open" : "Dicht"} · ${ago(d.since)}` : "Openen of sluiten";
    return `<button class="r ${armed ? "armed" : d.open ? "alert" : d.known ? "ok" : ""}" data-act="run" data-entity="${esc(g.script)}" data-confirm="garage" data-key="garage-row">
      <ha-icon icon="${esc(d.open ? g.icon_open : g.icon)}"></ha-icon><span class="k">${esc(g.name)}</span>
      <span class="v">${esc(v)}</span></button>`;
  }

  _doorRow(d) {
    const known = !d.lost && d.st && ["on", "off"].includes(d.st.state);
    const open = known && d.st.state === "on";
    const v = d.lost ? `Offline · ${ago(d.lost.since)}` : known ? `${open ? "Open" : "Dicht"} · ${ago(d.st.last_changed)}` : "Niet bereikbaar";
    return `<button class="r ${open ? "alert" : known ? "ok" : ""}" data-act="more-info" data-entity="${esc(d.entity)}" data-key="door-${esc(d.entity)}">
      <ha-icon icon="${open ? "mdi:door-open" : "mdi:door-closed"}"></ha-icon><span class="k">${esc(d.name)}</span><span class="v">${esc(v)}</span></button>`;
  }

  _battRow(b, where) {
    const pct = b.offline ? `Offline · ${ago(b.since)}` : Number.isFinite(b.pct) ? `${fmt(this._hass, b.pct, 0)}%` : b.known ? (b.low ? "Laag" : "OK") : "Niet bereikbaar";
    const lvl = Number.isFinite(b.pct) ? Math.min(Math.floor(b.pct / 10) * 10, 90) : null;
    const icon = b.offline ? "mdi:battery-off-outline" : b.low ? "mdi:battery-alert-variant-outline" : lvl === null ? "mdi:battery-unknown" : lvl >= 90 ? "mdi:battery" : `mdi:battery-${Math.max(lvl, 10)}`;
    return `<button class="r ${b.low ? "warn" : ""}" data-act="more-info" data-entity="${esc(b.entity)}" data-key="batt-${esc(b.entity)}">
      <ha-icon icon="${icon}"></ha-icon><span class="k">${esc(b.name)}</span><span class="v">${where && b.where ? `${esc(b.where)} · ` : ""}${esc(pct)}</span></button>`;
  }

  _deviceRow(d) {
    const h = this._hass;
    const st = d.st;
    let v = st ? stateText(h, st) : "Niet bereikbaar";
    const det = d.detail && h.states[d.detail];
    if (d.on && det && !OFFISH.has(det.state)) v += ` · nog ${stateText(h, det)}`;
    return `<button class="r ${d.on ? "on" : ""}" data-act="more-info" data-entity="${esc(d.entity)}" data-key="dev-${esc(d.entity)}">
      <ha-icon icon="${esc(d.icon || "mdi:power")}"></ha-icon><span class="k">${esc(d.name)}</span><span class="v">${esc(v)}</span></button>`;
  }

  _detail(floor, room, status) {
    const h = this._hass;
    const s = status[this._spaceId(room)];
    const sp = s.sp;
    const title = this._label(room, s);
    const parts = [floor.name];
    if (room.label && room.label !== sp.name) parts.unshift(sp.name);
    const merged = floor.rooms.filter((r) => r.merge === room.id);
    const area = [room, ...merged].reduce((t, r) => t + this._roomArea(r), 0);
    parts.push(`${fmt(h, area, 1)} m²`);
    const dims = merged.length ? "" : this._roomDims(room);
    if (dims) parts.push(dims);

    let html = `<div class="sh"><button class="back" data-act="back" data-key="back" aria-label="Terug naar ${esc(floor.name)}">
        <ha-icon icon="mdi:chevron-left"></ha-icon></button>
      <span class="ic ${s.lit ? "lit" : ""}"><ha-icon icon="${esc(sp.icon || "mdi:floor-plan")}"></ha-icon></span>
      <div class="who"><div class="t">${esc(title)}</div><div class="m num">${esc(parts.join(" · "))}</div></div></div>`;

    html += s.doorsOpen.map((d) => `<button class="alertbox" data-act="more-info" data-entity="${esc(d.entity)}">
      <ha-icon icon="mdi:door-open"></ha-icon><span>${esc(d.name)} open · ${esc(ago(d.st?.last_changed))}</span></button>`).join("");

    // climate
    if (s.clOffline) {
      html += `<button class="alertbox" data-act="more-info" data-entity="${esc(sp.climate)}"><ha-icon icon="mdi:thermometer-off"></ha-icon>
        <span>Thermostaat offline · ${esc(ago(s.cl?.last_changed))}. De verwarmingscloud is onbereikbaar: het doel kan niet gelezen of gezet worden</span></button>`;
    }
    if (s.cl || Number.isFinite(s.temp)) {
      const src = sp.temperature && h.states[sp.temperature] ? sp.temperature : sp.climate;
      let set = "";
      if (s.cl && s.heatOn) {
        set = `<div class="tset">
          <button class="step" data-act="temp" data-entity="${esc(sp.climate)}" data-delta="-1" data-key="tdown" aria-label="Doel lager">
            <ha-icon icon="mdi:minus"></ha-icon></button>
          <button class="tv ${s.heating ? "heat" : ""}" data-act="more-info" data-entity="${esc(sp.climate)}">
            <b class="num">${esc(deg(h, s.target))}</b><small>${s.heating ? "verwarmt" : "doel"}</small></button>
          <button class="step" data-act="temp" data-entity="${esc(sp.climate)}" data-delta="1" data-key="tup" aria-label="Doel hoger">
            <ha-icon icon="mdi:plus"></ha-icon></button></div>`;
      } else if (s.cl && !s.clOffline) {
        set = `<button class="toff" data-act="more-info" data-entity="${esc(sp.climate)}">Verwarming uit</button>`;
      }
      html += `<div class="clim"><button class="tnow" data-act="more-info" data-entity="${esc(src)}">
        <span class="v num">${esc(deg(h, s.temp))}</span><span class="k">nu</span></button>${set}</div>`;
    }

    // lights
    const pills = [];
    if (sp.lights) {
      pills.push(`<button class="pill main ${s.groupOn ? "on" : ""}" data-act="toggle" data-entity="${esc(sp.lights)}" data-hold="${esc(sp.lights)}"
        data-key="lights"><ha-icon icon="${s.groupOn ? "mdi:lightbulb-on" : "mdi:lightbulb-outline"}"></ha-icon>${s.groupOn ? "Aan" : "Uit"}</button>`);
    }
    (sp.zones || []).forEach((z) => {
      const st = h.states[z.entity];
      const on = st?.state === "on";
      pills.push(`<button class="pill ${on ? "on" : ""} ${!st || st.state === "unavailable" ? "bad" : ""}" data-act="toggle"
        data-entity="${esc(z.entity)}" data-hold="${esc(z.entity)}" data-key="zone-${esc(z.entity)}">
        <ha-icon icon="${esc(z.icon || "mdi:lightbulb-outline")}"></ha-icon>${esc(z.name)}</button>`);
    });
    // toggle, not run: a tap while the scene's script still runs (a colour loop) stops it
    (sp.scenes || []).forEach((sc) => {
      const on = h.states[sc.script]?.state === "on";
      pills.push(`<button class="pill ${on ? "on" : ""}" data-act="toggle" data-entity="${esc(sc.script)}" data-key="scene-${esc(sc.script)}"
        aria-pressed="${on}"><ha-icon icon="${esc(sc.icon || "mdi:palette-outline")}"></ha-icon>${esc(sc.name)}</button>`);
    });
    if (pills.length) html += `<div><div class="lbl">Verlichting</div><div class="pills">${pills.join("")}</div></div>`;

    // status rows
    const rows = [];
    if (s.occ) {
      const when = s.occ.state === "off" ? ago(s.occ.last_changed) : "";
      const v = s.occupied ? "Nu" : when ? cap(when) : "Onbekend";
      rows.push(`<button class="r ${s.occupied ? "move" : ""}" data-act="more-info" data-entity="${esc(sp.occupancy)}">
        <ha-icon icon="mdi:motion-sensor"></ha-icon><span class="k">Activiteit</span><span class="v">${esc(v)}</span></button>`);
    }
    s.doors.forEach((d) => rows.push(this._doorRow(d)));
    if (this._garageOn(floor)) rows.push(this._garageRow());
    s.media.forEach((m) => {
      let v = m.st ? stateText(h, m.st) : "Niet bereikbaar";
      const title = m.st?.attributes?.media_title;
      if (m.on && title) v = title;
      rows.push(`<button class="r ${m.on ? "on" : ""}" data-act="more-info" data-entity="${esc(m.entity)}">
        <ha-icon icon="${esc(m.icon || "mdi:play")}"></ha-icon><span class="k">${esc(m.name)}</span><span class="v">${esc(v)}</span></button>`);
    });
    s.devices.forEach((d) => rows.push(this._deviceRow(d)));
    if (rows.length) html += `<div class="rows">${rows.join("")}</div>`;
    if (s.batteries.length) {
      html += `<div><div class="lbl">Batterijen${s.battLow.length ? `<span class="aside">${s.battLow.length} te vervangen</span>` : ""}</div>
        <div class="rows">${s.batteries.map((b) => this._battRow(b, false)).join("")}</div></div>`;
    }
    if (!pills.length && !rows.length && !s.batteries.length && !s.cl && !Number.isFinite(s.temp)) html += `<div class="note">Nog niets verbonden in deze kamer.</div>`;
    return html;
  }
}

if (!customElements.get("floorplan-panel-card")) customElements.define("floorplan-panel-card", FloorplanPanelCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "floorplan-panel-card")) {
  window.customCards.push({ type: "floorplan-panel-card", name: "Grondplan-paneel", description: "Het huis op schaal met live kamers, verlichting, verwarming en deuren" });
}

console.info(`%c floorplan-panel ${VERSION} `, "background:#f0b453;color:#1c1c1c;border-radius:3px");

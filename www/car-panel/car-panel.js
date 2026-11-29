/*
 * car-panel: one bespoke card for the Car dashboard (Bizzylectric, Teslemetry).
 *
 *   custom:car-panel-card   battery with the smart-charging levels, the session and why it runs,
 *                           power flow against the monthly peak, plan, and a live top-down Model Y
 *
 * Reads the helpers and automations described in docs/ev-charging.md. Every entity has a
 * default below and can be overridden under `entities:` in the card config.
 *
 * No dependencies. Colours follow the active HA theme; the session colours the battery:
 * solar = sun, grid = blue, boost = heat, idle = muted.
 *
 * Served as /local/car-panel/car-panel.js and registered as a dashboard resource with
 * ?v=<VERSION>. /local/ is cached for 31 days: after editing this file, bump VERSION and
 * the ?v= on the resource URL, or clients keep the old copy.
 */

const VERSION = "1.2.0";

const DEFAULTS = {
  battery: "sensor.bizzylectric_battery_level",
  range: "sensor.bizzylectric_ideal_battery_range",
  charging: "sensor.bizzylectric_charging",
  cable: "binary_sensor.bizzylectric_charge_cable",
  charge_switch: "switch.bizzylectric_charge",
  amps: "number.bizzylectric_charge_current",
  actual_amps: "sensor.bizzylectric_charger_current",
  car_power: "sensor.bizzylectric_charger_power",
  limit: "number.bizzylectric_charge_limit",
  full_at: "sensor.bizzylectric_time_to_full_charge",
  energy_added: "sensor.bizzylectric_energy_added",
  location: "device_tracker.bizzylectric_location",
  session: "input_select.ev_charging_session",
  smart: "input_boolean.ev_smart_charging",
  boost: "input_boolean.ev_charge_full_now",
  minimum: "input_number.ev_minimum_battery",
  target: "input_number.ev_morning_target_battery",
  target_time: "input_datetime.ev_morning_target_time",
  deadline: "binary_sensor.ev_morning_target_charge_needed",
  min_forecast: "input_number.ev_minimum_solar_forecast",
  forecast_tomorrow: "sensor.energy_production_tomorrow",
  forecast_today_left: "sensor.energy_production_today_remaining",
  solar_now: "sensor.power_production_now",
  grid: "sensor.p1_meter_active_power",
  surplus: "sensor.ev_solar_surplus_2_min_average",
  start_surplus: "input_number.ev_solar_start_surplus",
  stop_surplus: "input_number.ev_solar_stop_surplus",
  peak: "sensor.p1_meter_peak_demand_current_month",
  peak_safe: "sensor.ev_peak_safe_charging_amps",
  lock: "lock.bizzylectric_lock",
  sentry: "switch.bizzylectric_sentry_mode",
  climate: "climate.bizzylectric_climate",
  inside: "sensor.bizzylectric_inside_temperature",
  outside: "sensor.bizzylectric_outside_temperature",
  vents: "cover.bizzylectric_vent_windows",
  trunk: "cover.bizzylectric_trunk",
  frunk: "cover.bizzylectric_frunk",
  charge_port: "cover.bizzylectric_charge_port_door",
  odometer: "sensor.bizzylectric_odometer",
  update: "update.bizzylectric_update",
  preheat: "input_boolean.ev_preheat_tomorrow",
  preheat_time: "input_datetime.ev_preheat_departure",
};

const OPENINGS = [
  ["binary_sensor.bizzylectric_front_driver_door", "Driver door"],
  ["binary_sensor.bizzylectric_front_passenger_door", "Passenger door"],
  ["binary_sensor.bizzylectric_rear_driver_door", "Rear left door"],
  ["binary_sensor.bizzylectric_rear_passenger_door", "Rear right door"],
  ["binary_sensor.bizzylectric_front_driver_window", "Driver window"],
  ["binary_sensor.bizzylectric_front_passenger_window", "Passenger window"],
  ["binary_sensor.bizzylectric_rear_driver_window", "Rear left window"],
  ["binary_sensor.bizzylectric_rear_passenger_window", "Rear right window"],
];

const TIRES = [
  ["sensor.bizzylectric_tire_pressure_front_left", "FL"],
  ["sensor.bizzylectric_tire_pressure_front_right", "FR"],
  ["sensor.bizzylectric_tire_pressure_rear_left", "RL"],
  ["sensor.bizzylectric_tire_pressure_rear_right", "RR"],
];

const VOLTS = 230; // 1-phase charging, see docs/ev-charging.md
const PEAK_MARGIN = 300; // grid and boost sessions stay this far under the month peak

const SESSIONS = [
  { id: "idle", name: "Idle", icon: "mdi:pause-circle-outline" },
  { id: "solar", name: "Solar", icon: "mdi:white-balance-sunny" },
  { id: "grid", name: "Grid", icon: "mdi:transmission-tower" },
  { id: "boost", name: "Boost", icon: "mdi:lightning-bolt" },
];

const STYLE = `
  :host {
    --cp-sun: #f0b453;
    --cp-grid: #6ea8e0;
    --cp-boost: #e8795a;
    --cp-good: #5fb88a;
    --cp-alert: var(--error-color, #db4437);
    --cp-surface: var(--ha-card-background, var(--card-background-color, #1c1c1c));
    --cp-text: var(--primary-text-color);
    --cp-muted: var(--secondary-text-color);
    --cp-line: var(--divider-color, rgba(127, 127, 127, 0.2));
    --cp-radius: var(--ha-card-border-radius, 12px);
    --cp-quiet: color-mix(in srgb, var(--cp-text) 6%, transparent);
    --cp-quiet-hover: color-mix(in srgb, var(--cp-text) 10%, transparent);
    --cp-accent: var(--cp-muted);
    display: block;
    container-type: inline-size;
    font-family: var(--ha-font-family-body, inherit);
    color: var(--cp-text);
    -webkit-tap-highlight-color: transparent;
  }
  :host([session="solar"]) { --cp-accent: var(--cp-sun); }
  :host([session="grid"]) { --cp-accent: var(--cp-grid); }
  :host([session="boost"]) { --cp-accent: var(--cp-boost); }
  * { box-sizing: border-box; }
  button {
    font: inherit; color: inherit; border: 0; background: none; padding: 0; margin: 0;
    cursor: pointer; text-align: left;
  }
  button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  ha-icon { --mdc-icon-size: 20px; display: inline-flex; }
  .num { font-variant-numeric: tabular-nums; }

  .wrap { display: grid; gap: 10px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .card {
    background: var(--cp-surface);
    border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--cp-line));
    border-radius: var(--cp-radius);
    padding: 14px;
  }
  .title { display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 500; margin-bottom: 6px; }
  .title ha-icon { color: var(--cp-muted); --mdc-icon-size: 18px; }

  /* hero */
  .hero {
    grid-column: 1 / -1; display: flex; flex-direction: column; gap: 16px; padding: 18px;
    background: linear-gradient(135deg, color-mix(in srgb, var(--cp-accent) 10%, var(--cp-surface)), var(--cp-surface) 60%);
    border-color: color-mix(in srgb, var(--cp-accent) 30%, var(--cp-line));
  }
  .top { display: flex; gap: 18px; align-items: flex-end; flex-wrap: wrap; }
  .soc { line-height: 1; }
  .soc .pct { font-size: 64px; font-weight: 250; letter-spacing: -2px; }
  .soc .pct small { font-size: 24px; font-weight: 400; color: var(--cp-muted); margin-left: 2px; letter-spacing: 0; }
  .soc .range { display: block; margin-top: 6px; font-size: 14px; color: var(--cp-muted); }
  .state { flex: 1; min-width: 200px; padding-bottom: 4px; }
  .state .now { font-size: 18px; font-weight: 500; display: flex; align-items: center; gap: 8px; }
  .state .now ha-icon { color: var(--cp-accent); }
  .state .why { margin-top: 4px; font-size: 13.5px; color: var(--cp-muted); line-height: 1.4; }
  .state .facts { margin-top: 8px; display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 13px; color: var(--cp-muted); }
  .state .facts b { color: var(--cp-text); font-weight: 500; }

  .seg { display: inline-flex; padding: 3px; gap: 2px; border-radius: 18px; background: var(--cp-quiet); flex: none; align-self: flex-start; }
  .seg span {
    height: 28px; padding: 0 11px; border-radius: 14px; font-size: 12.5px; color: var(--cp-muted);
    display: inline-flex; align-items: center; gap: 5px;
  }
  .seg span ha-icon { --mdc-icon-size: 15px; }
  .seg span.sel { background: var(--cp-surface); color: var(--cp-text); font-weight: 500; box-shadow: 0 0 0 1px var(--cp-line); }
  .seg span.sel ha-icon { color: var(--cp-accent); }

  /* battery bar with the levels the automations work to */
  .bar { position: relative; height: 34px; margin: 4px 0 22px; }
  .track {
    position: absolute; inset: 0; border-radius: 10px; overflow: hidden;
    background: var(--cp-quiet); box-shadow: inset 0 0 0 1px var(--cp-line);
  }
  .fill {
    position: absolute; inset: 0 auto 0 0; border-radius: 10px 0 0 10px;
    background: color-mix(in srgb, var(--cp-accent) 70%, var(--cp-surface));
    transition: width 600ms ease;
  }
  .fill.low { background: color-mix(in srgb, var(--cp-alert) 65%, var(--cp-surface)); }
  .fill.live::after {
    content: ""; position: absolute; inset: 0;
    background: repeating-linear-gradient(-45deg, transparent 0 10px, rgba(255,255,255,0.14) 10px 20px);
    background-size: 28px 28px; animation: flow 1.2s linear infinite;
  }
  @keyframes flow { to { background-position: 28px 0; } }
  @media (prefers-reduced-motion: reduce) { .fill.live::after { animation: none; } }
  .goal { position: absolute; top: 0; height: 100%; width: 0; }
  .goal::before { content: ""; position: absolute; top: -4px; bottom: -4px; left: -1px; width: 2px; border-radius: 1px; background: var(--cp-text); opacity: 0.55; }
  .goal.limit::before { opacity: 0.9; }
  .goal .lbl {
    position: absolute; top: calc(100% + 6px); transform: translateX(-50%); white-space: nowrap;
    font-size: 11.5px; color: var(--cp-muted);
  }
  .goal.right .lbl { transform: translateX(-100%); }
  .goal.left .lbl { transform: none; }
  .goal.shift .lbl { top: calc(100% + 20px); }

  /* pills */
  .pills { display: flex; flex-wrap: wrap; gap: 6px; }
  .pill {
    display: inline-flex; align-items: center; gap: 6px;
    height: 34px; padding: 0 13px 0 10px; border-radius: 17px;
    background: var(--cp-quiet); color: var(--cp-muted);
    font-size: 13px; font-weight: 500; white-space: nowrap;
    transition: background-color 160ms ease, color 160ms ease;
  }
  .pill ha-icon { --mdc-icon-size: 17px; }
  .pill:hover { background: var(--cp-quiet-hover); }
  .pill.on { background: color-mix(in srgb, var(--cp-pill, var(--cp-sun)) 22%, var(--cp-surface)); color: var(--cp-text); }
  .pill.on ha-icon { color: var(--cp-pill, var(--cp-sun)); }
  .pill.boost { --cp-pill: var(--cp-boost); }
  .pill.smart { --cp-pill: var(--cp-good); }
  .pill.charge { --cp-pill: var(--cp-grid); }

  /* power flow */
  .flow { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin: 4px 0 12px; }
  .node {
    display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 10px;
    border-radius: 10px; background: var(--cp-quiet);
  }
  .node:hover { background: var(--cp-quiet-hover); }
  .node ha-icon { --mdc-icon-size: 18px; color: var(--cp-muted); }
  .node .v { font-size: 19px; font-weight: 400; }
  .node .k { font-size: 11.5px; color: var(--cp-muted); }
  .node.sun ha-icon { color: var(--cp-sun); }
  .node.out .v { color: var(--cp-sun); }
  .node.car ha-icon { color: var(--cp-accent); }

  .meter { margin: 10px 0 2px; }
  .meter .head { display: flex; justify-content: space-between; font-size: 12.5px; color: var(--cp-muted); margin-bottom: 6px; }
  .meter .head b { color: var(--cp-text); font-weight: 500; }
  .mtrack { position: relative; height: 8px; border-radius: 4px; background: var(--cp-quiet); }
  .mfill { position: absolute; inset: 0 auto 0 0; border-radius: 4px; background: var(--cp-accent); }
  .mmark { position: absolute; top: -4px; bottom: -4px; width: 2px; margin-left: -1px; border-radius: 1px; background: var(--cp-text); opacity: 0.6; }
  .mfill.over { background: var(--cp-alert); }

  /* rows */
  .rows { display: flex; flex-direction: column; }
  .r {
    display: flex; align-items: baseline; justify-content: space-between; gap: 12px; width: 100%;
    padding: 8px 0; border-top: 1px solid var(--cp-line); font-size: 13.5px;
  }
  .r:first-child { border-top: 0; }
  .r .k { color: var(--cp-muted); flex: none; }
  .r .v { text-align: right; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .r .v small { color: var(--cp-muted); font-size: 12.5px; }
  .r.alert .v { color: var(--cp-alert); font-weight: 500; }
  .r.ok .v { color: var(--cp-muted); }
  button.r:hover .v { color: var(--primary-color); }
  .preheat { border-top: 1px solid var(--cp-line); margin-top: 2px; }
  .preheat .r { border-top: 0; }
  .days { display: grid; grid-template-columns: repeat(14, minmax(0, 1fr)); gap: 3px; padding: 2px 0 6px; }
  .day {
    display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 5px 0;
    border-radius: 8px; background: var(--cp-quiet); font-size: 10.5px; color: var(--cp-muted);
  }
  .day .dn { font-size: 12px; color: var(--cp-text); }
  .day.today { box-shadow: inset 0 0 0 1px var(--cp-line); }
  .day.next { background: transparent; border: 1px dashed var(--cp-line); }
  .day.yes { background: color-mix(in srgb, var(--cp-boost) 28%, var(--cp-surface)); color: var(--cp-boost); }
  .day.yes .dn { color: var(--cp-text); font-weight: 500; }
  .day.planned { background: transparent; border: 1px dashed var(--cp-boost); }

  /* the Model Y, top-down, nose right: doors, trunks, tyres, plug and lock as they are */
  .vehicle { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 8px 24px; align-items: start; }
  .vehicle > .title { grid-column: 1 / -1; }
  .stage { position: relative; display: block; width: 100%; max-width: 560px; justify-self: center; padding: 0; }
  .stage svg { display: block; width: 100%; height: auto; overflow: visible; }
  .stage .paint { fill: url(#cp-paint); stroke: color-mix(in srgb, var(--cp-text) 22%, transparent); stroke-width: 1; }
  .stage .seam { fill: none; stroke: rgba(0, 0, 0, 0.22); stroke-width: 0.8; }
  .stage .glass { fill: url(#cp-glass); stroke: rgba(0, 0, 0, 0.35); stroke-width: 0.8; }
  .stage .glass.warm { fill: url(#cp-glass-warm); }
  .stage .pillar { fill: var(--cp-paint); opacity: 0.9; }
  .stage .tyre { fill: #111; }
  .stage .tyre.low { fill: var(--cp-alert); }
  .stage .lamp { fill: none; stroke: #fff; stroke-width: 2.2; stroke-linecap: round; opacity: 0.85; }
  .stage .tail { fill: none; stroke: #c8272c; stroke-width: 2.6; stroke-linecap: round; opacity: 0.85; }
  .stage .lid.open { fill: color-mix(in srgb, var(--cp-alert) 35%, transparent); stroke: var(--cp-alert); stroke-width: 1.4; }
  .stage .lid { fill: transparent; }
  .stage .door { fill: var(--cp-paint); stroke: rgba(0, 0, 0, 0.25); stroke-width: 0.8; }
  .stage .door.open { stroke: var(--cp-alert); stroke-width: 1.6; }
  .stage .win { stroke: transparent; stroke-width: 3; stroke-linecap: round; }
  .stage .win.open { stroke: var(--cp-alert); }
  .stage .lbl { font-size: 12.5px; fill: var(--cp-muted); font-variant-numeric: tabular-nums; }
  .stage .lbl.low { fill: var(--cp-alert); font-weight: 600; }
  .stage .lbl.warn { fill: var(--cp-alert); font-weight: 600; font-size: 10.5px; letter-spacing: 0.4px; }
  .stage .shadow { fill: #000; opacity: 0.35; filter: url(#cp-blur); }
  .stage .port { fill: color-mix(in srgb, var(--cp-text) 25%, transparent); }
  .stage .port.on { fill: var(--cp-accent); filter: url(#cp-glow); }
  .stage .cable { fill: none; stroke: color-mix(in srgb, var(--cp-text) 55%, var(--cp-surface)); stroke-width: 4; stroke-linecap: round; }
  .stage .juice { fill: none; stroke: var(--cp-accent); stroke-width: 2; stroke-linecap: round; stroke-dasharray: 4 8; animation: juice 0.9s linear infinite; }
  @keyframes juice { to { stroke-dashoffset: -12; } }
  .stage .eye { fill: var(--cp-alert); animation: eye 2.4s ease-in-out infinite; }
  @keyframes eye { 50% { opacity: 0.25; } }
  @media (prefers-reduced-motion: reduce) { .stage .juice, .stage .eye { animation: none; } }
  .stage .badge {
    position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
    display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px 4px 7px; border-radius: 14px;
    background: rgba(10, 12, 16, 0.55); color: #fff; font-size: 12.5px; font-weight: 500;
    backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); pointer-events: none; white-space: nowrap;
  }
  .stage .badge ha-icon { --mdc-icon-size: 15px; }
  .stage .badge.unlocked ha-icon { color: #ff8a80; }
  .vehicle .rows { align-self: center; }

  @container (max-width: 600px) {
    .wrap { grid-template-columns: minmax(0, 1fr); }
    .vehicle { grid-template-columns: minmax(0, 1fr); }
    .soc .pct { font-size: 52px; }
    .seg span:not(.sel) .n { display: none; }
    .seg span { padding: 0 9px; }
    .state { flex-basis: 100%; min-width: 0; }
    .r .v { white-space: normal; }
  }
`;

/* ---------- helpers ---------- */

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]));

const bad = (st) => !st || ["unavailable", "unknown"].includes(st.state);
const isOn = (st) => !!st && st.state === "on";
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function lang(hass) { return hass?.locale?.language || hass?.language || "en"; }

function fmt(hass, value, decimals = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return new Intl.NumberFormat(lang(hass), { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n);
}

function watts(hass, w) {
  if (!Number.isFinite(w)) return "—";
  return Math.abs(w) >= 1000 ? `${fmt(hass, w / 1000, 1)} kW` : `${fmt(hass, w, 0)} W`;
}

function clock(hass, date) {
  return new Intl.DateTimeFormat(lang(hass), { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
}

const PREHEAT_DAYS = 14; // recorder keeps 14 days here

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

/* "06:00:00" → "06:00" */
const hhmm = (s) => String(s || "").slice(0, 5);

class CarPanelCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hold = null;
    this._held = false;
    const root = this.shadowRoot;
    root.addEventListener("click", (ev) => this._onClick(ev));
    root.addEventListener("pointerdown", (ev) => this._onDown(ev));
    ["pointerup", "pointercancel", "pointerleave"].forEach((t) => root.addEventListener(t, () => clearTimeout(this._hold)));
    root.addEventListener("contextmenu", (ev) => {
      const el = ev.composedPath().find((n) => n.dataset?.hold);
      if (el) { ev.preventDefault(); this._moreInfo(el.dataset.hold); }
    });
  }

  setConfig(config) {
    this._config = config || {};
    this._e = { ...DEFAULTS, ...(this._config.entities || {}) };
    if (this._hass) this._render();
  }

  set hass(hass) {
    const prev = this._hass;
    this._hass = hass;
    if (!this._config) return;
    if (!prev || this._watched().some((id) => prev.states[id] !== hass.states[id])) this._render();
    const pre = this._e.preheat;
    const stale = !this._preheatAt || Date.now() - this._preheatAt > 15 * 60 * 1000;
    if (hass.states[pre] && (stale || (prev && prev.states[pre] !== hass.states[pre]))) this._fetchPreheat();
  }

  /* Mornings the Tesla preheated (or will): input_boolean.ev_preheat_tomorrow was on at the
     preheat time (departure - 20 min). Tanja's "Ja" turns it on, the preheat run turns it off. */
  async _fetchPreheat() {
    this._preheatAt = Date.now();
    const id = this._e.preheat;
    const start = new Date(Date.now() - PREHEAT_DAYS * 86400000);
    let rows = [];
    try {
      const res = await this._hass.callWS({
        type: "history/history_during_period", start_time: start.toISOString(), entity_ids: [id],
        minimal_response: true, no_attributes: true, significant_changes_only: false,
      });
      rows = (res && res[id]) || [];
    } catch (err) {
      console.warn("car-panel: preheat history", err);
      return;
    }
    const [hh, mm] = String(this._hass.states[this._e.preheat_time]?.state || "06:35").split(":").map(Number);
    const days = new Map(); // day key → preheat time (ms)
    rows.forEach((r, i) => {
      if (r.s !== "on") return;
      const from = (r.lc ?? r.lu) * 1000;
      const next = rows[i + 1];
      const to = next ? (next.lc ?? next.lu) * 1000 : Infinity;
      const d = new Date(from); d.setHours(0, 0, 0, 0);
      // the first preheat time after it turned on; the preheat run turns it off at that
      // very moment, so allow a couple of minutes for that off
      for (let k = 0; k < 3; k += 1, d.setDate(d.getDate() + 1)) {
        const fire = new Date(d); fire.setHours(hh, mm - 20, 0, 0);
        if (fire.getTime() < from) continue;
        if (fire.getTime() <= to + 120000) days.set(dayKey(fire), fire.getTime());
        break;
      }
    });
    this._preheatDays = days;
    this._render();
  }

  get hass() { return this._hass; }

  getCardSize() { return 12; }

  getGridOptions() { return { columns: "full", rows: "auto" }; }

  _watched() {
    return [...Object.values(this._e), ...OPENINGS.map(([id]) => id), ...TIRES.map(([id]) => id)];
  }

  _st(key) { return this._hass.states[this._e[key]]; }

  _num(key, attr) {
    const st = this._st(key);
    if (!st) return NaN;
    const raw = attr ? st.attributes[attr] : st.state;
    return raw === null || raw === undefined || raw === "" ? NaN : Number(raw);
  }

  /* ---------- interaction ---------- */

  _onDown(ev) {
    const el = ev.composedPath().find((n) => n.dataset?.hold);
    this._held = false;
    clearTimeout(this._hold);
    if (!el) return;
    this._hold = setTimeout(() => { this._held = true; this._moreInfo(el.dataset.hold); }, 500);
  }

  _onClick(ev) {
    if (this._held) { this._held = false; return; }
    const el = ev.composedPath().find((n) => n.dataset?.act);
    if (!el) return;
    const d = el.dataset;
    if (d.act === "toggle") this._hass.callService("homeassistant", "toggle", { entity_id: d.entity });
    else if (d.act === "more-info") this._moreInfo(d.entity);
  }

  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }

  /* ---------- derived state ---------- */

  _facts() {
    const h = this._hass;
    const charging = this._st("charging")?.state;
    const session = this._st("session")?.state || "idle";
    const home = this._st("location")?.state === "home";
    const plugged = isOn(this._st("cable"));
    const battery = this._num("battery");
    const minimum = this._num("minimum");
    const target = this._num("target");
    const limit = this._num("limit");
    const forecast = this._num("forecast_tomorrow");
    const minForecast = this._num("min_forecast");
    const smart = isOn(this._st("smart"));
    const live = charging === "charging" || charging === "starting";
    return { h, charging, session, home, plugged, battery, minimum, target, limit, forecast, minForecast, smart, live };
  }

  /* headline + one sentence on why, from the same rules the automations use */
  _story(f) {
    const tt = hhmm(this._st("target_time")?.state);
    const pct = (v) => `${fmt(f.h, v)} %`;
    const stopAt = Math.max(f.minimum || 0, f.target || 0);
    if (bad(this._st("battery"))) return { icon: "mdi:car-off", now: "Car unavailable", why: "Teslemetry has no data right now." };
    if (!f.home) {
      const where = this._st("location");
      const name = where && !bad(where) && where.state !== "not_home" ? this._hass.formatEntityState?.(where) || where.state : "Away";
      return { icon: "mdi:car-arrow-right", now: name, why: "Smart charging waits until the car is home and plugged in." };
    }
    if (!f.plugged) {
      const remind = this._num("forecast_today_left");
      return {
        icon: "mdi:power-plug-off-outline", now: "Not plugged in",
        why: f.battery < f.minimum
          ? `Below the ${pct(f.minimum)} minimum: plug in and it charges straight away.`
          : Number.isFinite(remind) && remind > 1
            ? `${fmt(f.h, remind, 1)} kWh of sun still to come today — plug in to use it.`
            : "Plug in tonight so tomorrow's sun can top it up.",
      };
    }
    if (f.charging === "complete") return { icon: "mdi:battery-check", now: "Charged", why: `At the ${pct(f.limit)} charge limit.` };
    switch (f.session) {
      case "solar":
        return { icon: "mdi:white-balance-sunny", now: f.live ? "Charging on sun" : "Solar session",
          why: "Amps follow the surplus so nothing is exported; a small grid top-up at the 5 A minimum is fine." };
      case "boost": {
        const paused = !f.live && !isOn(this._st("charge_switch"));
        return { icon: "mdi:lightning-bolt", now: paused ? "Boost paused" : "Charging full now",
          why: paused
            ? "Even 5 A would set a new monthly peak. Resumes once 6 A fits for 3 minutes."
            : `To the ${pct(f.limit)} limit, staying under this month's peak.` };
      }
      case "grid": {
        let why;
        if (f.battery < f.minimum) why = `Below the ${pct(f.minimum)} minimum — charging to ${pct(stopAt)} under the monthly peak.`;
        else if (isOn(this._st("deadline"))) why = `Started early to reach ${pct(f.target)} by ${tt}.`;
        else if (Number.isFinite(f.forecast) && f.forecast < f.minForecast) why = `Poor forecast (${fmt(f.h, f.forecast, 1)} kWh tomorrow): night charge until 07:00.`;
        else why = `Night charge to ${pct(stopAt)} by ${tt}; the rest comes from tomorrow's sun.`;
        return { icon: "mdi:transmission-tower", now: f.live ? "Charging from the grid" : "Grid session", why };
      }
      default:
        if (!f.smart) return { icon: "mdi:ev-station", now: f.live ? "Charging natively" : "Plugged in",
          why: "Smart charging is off: the car charges on its own, unsteered." };
        return { icon: "mdi:weather-sunny-alert", now: "Waiting for sun",
          why: `Starts once the surplus stays above ${fmt(f.h, this._num("start_surplus"))} W for 5 minutes.` };
    }
  }

  /* ---------- sections ---------- */

  _hero(f) {
    const h = f.h;
    const s = this._story(f);
    const bat = clamp(f.battery || 0, 0, 100);
    const range = this._num("range");
    const amps = this._num("actual_amps");
    const kw = this._num("car_power");
    const facts = [];
    if (f.live) {
      if (Number.isFinite(amps)) facts.push(`<span><b class="num">${fmt(h, amps)} A</b></span>`);
      if (Number.isFinite(kw)) facts.push(`<span><b class="num">${fmt(h, kw, 1)} kW</b></span>`);
      const full = new Date(this._st("full_at")?.state);
      if (Number.isFinite(full.getTime()) && full > Date.now()) facts.push(`<span>full at <b class="num">${clock(h, full)}</b></span>`);
    }
    const added = this._num("energy_added");
    if (f.plugged && Number.isFinite(added) && added > 0) facts.push(`<span><b class="num">${fmt(h, added, 1)} kWh</b> added</span>`);

    // marks on the battery bar: minimum, morning target, charge limit
    const tt = hhmm(this._st("target_time")?.state);
    const marks = [];
    if (Number.isFinite(f.minimum)) marks.push({ v: f.minimum, label: `min ${fmt(h, f.minimum)}`, entity: this._e.minimum });
    if (Number.isFinite(f.target) && f.target !== f.minimum) marks.push({ v: f.target, label: `${tt} ${fmt(h, f.target)}`, entity: this._e.target });
    else if (marks.length) marks[0].label = `min · ${tt} ${fmt(h, f.minimum)}`;
    if (Number.isFinite(f.limit)) marks.push({ v: f.limit, label: `limit ${fmt(h, f.limit)}`, entity: this._e.limit, cls: "limit" });
    marks.sort((a, b) => a.v - b.v);
    const goals = marks.map((m, i) => {
      const cls = [m.cls, m.v > 88 ? "right" : m.v < 10 ? "left" : "", i > 0 && m.v - marks[i - 1].v < 30 && !marks[i - 1].shift ? (m.shift = "shift") : ""];
      return `<button class="goal ${cls.join(" ")}" style="left:${clamp(m.v, 0, 100)}%" data-act="more-info" data-entity="${esc(m.entity)}"
        aria-label="${esc(m.label)} %"><span class="lbl num">${esc(m.label)} %</span></button>`;
    }).join("");
    const shifted = marks.some((m) => m.shift);

    const seg = SESSIONS.map((x) => `<span class="${f.session === x.id ? "sel" : ""}"><ha-icon icon="${x.icon}"></ha-icon><span class="n">${x.name}</span></span>`).join("");

    const pill = (key, cls, icon, name) => {
      const st = this._st(key);
      const on = isOn(st);
      return `<button class="pill ${cls} ${on ? "on" : ""}" data-act="toggle" data-entity="${esc(this._e[key])}"
        data-hold="${esc(this._e[key])}" aria-pressed="${on}"><ha-icon icon="${icon}"></ha-icon>${esc(name)}</button>`;
    };
    const pills = [
      pill("smart", "smart", "mdi:brain", "Smart charging"),
      pill("boost", "boost", "mdi:lightning-bolt", "Charge full now"),
    ];
    if (f.home && f.plugged) pills.push(pill("charge_switch", "charge", "mdi:ev-plug-type2", isOn(this._st("charge_switch")) ? "Charging" : "Charging paused"));
    const preheat = this._st("preheat");
    if (preheat) pills.push(pill("preheat", "", "mdi:car-seat-heater", `Preheat ${hhmm(this._st("preheat_time")?.state)}`));

    return `<section class="card hero">
      <div class="top">
        <button class="soc" data-act="more-info" data-entity="${esc(this._e.battery)}">
          <span class="pct num">${fmt(h, f.battery)}<small>%</small></span>
          <span class="range num">${Number.isFinite(range) ? `${fmt(h, range)} km` : "—"}</span>
        </button>
        <div class="state">
          <div class="now"><ha-icon icon="${s.icon}"></ha-icon>${esc(s.now)}</div>
          <div class="why">${esc(s.why)}</div>
          ${facts.length ? `<div class="facts">${facts.join("")}</div>` : ""}
        </div>
        <div class="seg" role="img" aria-label="Session: ${esc(f.session)}" data-hold="${esc(this._e.session)}">${seg}</div>
      </div>
      <div class="bar" style="${shifted ? "margin-bottom:36px" : ""}">
        <div class="track"><div class="fill ${f.live ? "live" : ""} ${f.battery < f.minimum && f.session === "idle" ? "low" : ""}" style="width:${bat}%"></div></div>
        ${goals}
      </div>
      <div class="pills">${pills.join("")}</div>
    </section>`;
  }

  _power(f) {
    const h = f.h;
    const solar = this._num("solar_now");
    const grid = this._num("grid");
    const car = f.live ? this._num("car_power") * 1000 : 0;
    const peak = this._num("peak");
    const cap = Math.max(peak, 2500) - PEAK_MARGIN;
    const surplus = this._num("surplus");
    const amps = this._num("amps");
    const ampsMax = this._num("amps", "max") || 13;
    const safe = this._num("peak_safe");

    const exporting = grid < 0;
    const nodes = `<div class="flow">
      <button class="node sun" data-act="more-info" data-entity="${esc(this._e.solar_now)}">
        <ha-icon icon="mdi:solar-power-variant"></ha-icon><span class="v num">${watts(h, solar)}</span><span class="k">Solar</span></button>
      <button class="node ${exporting ? "out" : ""}" data-act="more-info" data-entity="${esc(this._e.grid)}">
        <ha-icon icon="${exporting ? "mdi:transmission-tower-export" : "mdi:transmission-tower-import"}"></ha-icon>
        <span class="v num">${watts(h, Math.abs(grid))}</span><span class="k">${exporting ? "Exporting" : "Importing"}</span></button>
      <button class="node car" data-act="more-info" data-entity="${esc(this._e.car_power)}">
        <ha-icon icon="mdi:car-electric"></ha-icon><span class="v num">${watts(h, car)}</span><span class="k">Car</span></button>
    </div>`;

    // import against the capacity-tariff cap
    const imp = Math.max(grid, 0);
    const scale = Math.max(peak, imp, 2500) * 1.08;
    const peakMeter = `<div class="meter">
      <div class="head"><span>Import vs month peak</span><span><b class="num">${watts(h, imp)}</b> / <span class="num">${watts(h, peak)}</span></span></div>
      <div class="mtrack"><div class="mfill ${imp > cap ? "over" : ""}" style="width:${clamp((imp / scale) * 100, 0, 100)}%"></div>
        <div class="mmark" style="left:${clamp((cap / scale) * 100, 0, 100)}%" title="cap ${watts(h, cap)}"></div></div>
    </div>`;

    // amps: what the car is set to, against what fits under the peak
    const ampsMeter = `<div class="meter">
      <div class="head"><span>Charge current · peak-safe <b class="num">${fmt(h, safe)} A</b></span><span><b class="num">${fmt(h, amps)}</b> / <span class="num">${fmt(h, ampsMax)} A</span></span></div>
      <div class="mtrack"><div class="mfill ${amps > safe ? "over" : ""}" style="width:${clamp((amps / ampsMax) * 100, 0, 100)}%;opacity:${f.live ? 1 : 0.35}"></div>
        <div class="mmark" style="left:${clamp((safe / ampsMax) * 100, 0, 100)}%"></div></div>
    </div>`;

    const start = this._num("start_surplus");
    const stop = this._num("stop_surplus");
    const surplusRow = `<div class="rows" style="margin-top:6px">
      <button class="r" data-act="more-info" data-entity="${esc(this._e.surplus)}"><span class="k">Surplus for the car</span>
        <span class="v num">${watts(h, surplus)} <small>· start ${fmt(h, start)} / stop ${fmt(h, stop)} W</small></span></button>
    </div>`;

    return `<section class="card"><div class="title"><ha-icon icon="mdi:flash-outline"></ha-icon>Power</div>${nodes}${peakMeter}${ampsMeter}${surplusRow}</section>`;
  }

  _plan(f) {
    const h = f.h;
    const row = (k, v, entity, cls = "") => `<button class="r ${cls}" data-act="more-info" data-entity="${esc(entity)}">
      <span class="k">${esc(k)}</span><span class="v">${v}</span></button>`;
    const pct = (v) => `<span class="num">${fmt(h, v)} %</span>`;
    const poor = Number.isFinite(f.forecast) && f.forecast < f.minForecast;
    const deadline = isOn(this._st("deadline"));
    const left = this._num("forecast_today_left");
    const rows = [
      row("Minimum, any time", pct(f.minimum), this._e.minimum, f.battery < f.minimum ? "alert" : ""),
      row("Morning target", `${pct(f.target)} <small>by ${esc(hhmm(this._st("target_time")?.state))}</small>`, this._e.target),
      row("Charge limit", `${pct(f.limit)} <small>· sun only</small>`, this._e.limit),
      row("Sun left today", `<span class="num">${fmt(h, left, 1)} kWh</span>`, this._e.forecast_today_left),
      row("Sun tomorrow", `<span class="num">${fmt(h, f.forecast, 1)} kWh</span> <small>· ${poor ? "poor" : "good"}</small>`,
        this._e.forecast_tomorrow, poor ? "" : "ok"),
      row("Early start for target", deadline ? "now" : "not needed", this._e.deadline, deadline ? "" : "ok"),
    ];
    return `<section class="card"><div class="title"><ha-icon icon="mdi:calendar-clock-outline"></ha-icon>Plan</div><div class="rows">${rows.join("")}</div></section>`;
  }

  /* Top-down Model Y in a 400 x 200 box, nose right, so the driver's (left) side is on top.
     Doors swing out on their front hinge, frunk/trunk light up when open, tyres carry their
     pressure, the charge port (rear left) glows in the session colour with the cable in. */
  _vehicle(f) {
    const h = f.h;
    const open = (id) => isOn(h.states[id]);
    const cover = (k) => this._st(k)?.state === "open";
    const [fl, fp, rl, rp, wfl, wfp, wrl, wrp] = OPENINGS.map(([id]) => open(id));

    // door: x from..to along the body edge, hinge at the front (to); top side swings up
    const door = (from, to, top, isOpen) => {
      const y = top ? 42.5 : 151.5;
      const hingeY = top ? 43 : 157;
      const turn = isOpen ? (top ? 38 : -38) : 0;
      return `<rect class="door ${isOpen ? "open" : ""}" x="${from}" y="${y}" width="${to - from}" height="6" rx="2"
        transform="rotate(${turn} ${to} ${hingeY})"/>`;
    };
    const win = (from, to, top, isOpen) => {
      const y = top ? 62.5 : 137.5;
      return `<line class="win ${isOpen ? "open" : ""}" x1="${from}" y1="${y}" x2="${to}" y2="${y}"/>`;
    };

    const psi = TIRES.map(([id]) => Number(h.states[id]?.state) * 0.0689476);
    const tyre = (x, top, bar, name) => {
      const low = Number.isFinite(bar) && bar < 2.2;
      const ty = top ? 33 : 151;
      const ly = top ? 22 : 186;
      return `<rect class="tyre ${low ? "low" : ""}" x="${x - 19}" y="${ty}" width="38" height="16" rx="5"/>
        <text class="lbl ${low ? "low" : ""}" x="${x}" y="${ly}" text-anchor="middle">${name} ${Number.isFinite(bar) ? fmt(h, bar, 1) : "—"}</text>`;
    };

    const climate = this._st("climate");
    const warm = climate && !bad(climate) && climate.state !== "off";
    const frunk = cover("frunk");
    const trunk = cover("trunk");
    const vents = this._st("vents")?.state === "open";
    const plugged = f.plugged;
    const lock = this._st("lock");
    const locked = lock?.state === "locked";
    const inside = this._num("inside");
    const sentry = isOn(this._st("sentry"));

    const svg = `<svg viewBox="0 0 400 200" role="img" aria-label="Model Y: ${locked ? "locked" : "unlocked"}">
      <defs>
        <linearGradient id="cp-paint" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="var(--cp-paint)" stop-opacity="0.82"/>
          <stop offset="0.5" stop-color="var(--cp-paint)"/>
          <stop offset="1" stop-color="var(--cp-paint)" stop-opacity="0.82"/>
        </linearGradient>
        <linearGradient id="cp-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#2b3440"/><stop offset="0.45" stop-color="#11161d"/><stop offset="1" stop-color="#232b35"/>
        </linearGradient>
        <linearGradient id="cp-glass-warm" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#4a3a2e"/><stop offset="0.45" stop-color="#1d1611"/><stop offset="1" stop-color="#3d2e24"/>
        </linearGradient>
        <linearGradient id="cp-shine" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
        </linearGradient>
        <filter id="cp-blur" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="7"/></filter>
        <filter id="cp-glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="2.5" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      <ellipse class="shadow" cx="206" cy="104" rx="160" ry="62"/>
      ${tyre(300, true, psi[0], "FL")}${tyre(300, false, psi[1], "FR")}${tyre(104, true, psi[2], "RL")}${tyre(104, false, psi[3], "RR")}
      ${door(128, 198, true, rl)}${door(200, 264, true, fl)}${door(128, 198, false, rp)}${door(200, 264, false, fp)}
      <path class="paint" d="M52 72 C50 51 63 43 92 43 L298 46 C334 48 356 60 360 82 L361 118 C356 140 334 152 298 154 L92 157 C63 157 50 149 52 128 Z"/>
      <ellipse cx="270" cy="40" rx="7" ry="4" class="paint"/><ellipse cx="270" cy="160" rx="7" ry="4" class="paint"/>
      <path class="seam" d="M128 46 L128 58 M200 45 L200 60 M264 46 L264 60 M128 154 L128 142 M200 155 L200 140 M264 154 L264 140"/>
      <path class="lid ${frunk ? "open" : ""}" d="M298 60 C328 62 350 72 354 100 C350 128 328 138 298 140 C303 118 303 82 298 60 Z"/>
      <path class="seam" d="M298 60 C328 62 350 72 354 100 C350 128 328 138 298 140"/>
      <path class="lid ${trunk ? "open" : ""}" d="M58 76 C58 62 72 58 108 60 C103 82 103 118 108 140 C72 142 58 138 58 124 Z"/>
      <path class="seam" d="M108 60 C103 82 103 118 108 140"/>
      <path class="glass ${warm ? "warm" : ""}" d="M112 60 C108 80 108 120 112 140 L262 137 C281 131 293 118 294 100 C293 82 281 69 262 63 Z"/>
      <rect class="pillar" x="196" y="61" width="5" height="78" rx="1.5"/>
      <path d="M118 66 L250 66 C270 70 282 82 286 96 L118 96 Z" fill="url(#cp-shine)"/>
      ${win(132, 194, true, wrl || vents)}${win(205, 258, true, wfl || vents)}${win(132, 194, false, wrp || vents)}${win(205, 258, false, wfp || vents)}
      <path class="lamp" d="M349 64 C354 70 357 76 358 84 M349 136 C354 130 357 124 358 116"/>
      <path class="tail" d="M56 66 C53 76 52 90 52 100 C52 110 53 124 56 134"/>
      ${frunk ? `<text class="lbl warn" x="326" y="104" text-anchor="middle">OPEN</text>` : ""}
      ${trunk ? `<text class="lbl warn" x="82" y="104" text-anchor="middle">OPEN</text>` : ""}
      ${plugged ? `<path class="cable" d="M72 46 C66 24 44 14 8 12"/>${f.live ? `<path class="juice" d="M8 12 C44 14 66 24 72 46"/>` : ""}` : ""}
      <circle class="port ${plugged ? "on" : ""}" cx="72" cy="47" r="${plugged ? 3.6 : 2.4}"/>
      ${sentry ? `<circle class="eye" cx="266" cy="100" r="3"/>` : ""}
    </svg>`;

    const badge = `<span class="badge ${locked ? "" : "unlocked"}"><ha-icon icon="${locked ? "mdi:lock" : "mdi:lock-open-variant"}"></ha-icon>${
      Number.isFinite(inside) ? `<span class="num">${fmt(h, inside, 1)}°</span>` : esc(locked ? "Locked" : "Unlocked")}</span>`;
    return `<button class="stage" data-act="more-info" data-entity="${esc(this._e.lock)}" data-hold="${esc(this._e.climate)}"
      aria-label="Lock">${svg}${badge}</button>`;
  }

  _car(f) {
    const h = f.h;
    const row = (k, v, entity, cls = "") => `<button class="r ${cls}" data-act="more-info" data-entity="${esc(entity)}">
      <span class="k">${esc(k)}</span><span class="v">${v}</span></button>`;
    const lock = this._st("lock");
    const locked = lock?.state === "locked";
    const open = OPENINGS.filter(([id]) => isOn(h.states[id])).map(([, n]) => n);
    ["vents", "trunk", "frunk"].forEach((k) => {
      const st = this._st(k);
      if (st && st.state === "open") open.push({ vents: "Vents", trunk: "Trunk", frunk: "Frunk" }[k]);
    });
    const climate = this._st("climate");
    const climateOn = climate && climate.state !== "off" && !bad(climate);
    const sentry = this._st("sentry");
    const update = this._st("update");
    const rows = [
      row("Lock", locked ? "Locked" : esc(lock ? (h.formatEntityState?.(lock) || lock.state) : "—"), this._e.lock, locked ? "ok" : "alert"),
      row("Doors, windows, trunks", open.length ? `${esc(open.join(", "))} open` : "All closed", OPENINGS[0][0], open.length ? "alert" : "ok"),
      row("Cabin", `<span class="num">${fmt(h, this._num("inside"), 1)}°</span> <small>· outside ${fmt(h, this._num("outside"), 1)}°${climateOn ? " · climate on" : ""}</small>`, this._e.climate),
      row("Sentry", isOn(sentry) ? "On" : "Off", this._e.sentry, "ok"),
      row("Odometer", `<span class="num">${fmt(h, this._num("odometer"))} km</span>`, this._e.odometer, "ok"),
    ];
    if (isOn(update)) rows.push(row("Software", "Update available", this._e.update));
    return `<section class="card vehicle"><div class="title"><ha-icon icon="mdi:car-side"></ha-icon>${esc(this._config.name || "Model Y")}</div>
      ${this._vehicle(f)}<div><div class="rows">${rows.join("")}</div>${this._preheatStrip()}</div></section>`;
  }

  _preheatStrip() {
    const h = this._hass;
    if (!h.states[this._e.preheat]) return "";
    const days = this._preheatDays;
    const time = hhmm(this._st("preheat_time")?.state);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const wd = new Intl.DateTimeFormat(lang(h), { weekday: "narrow" });
    const long = new Intl.DateTimeFormat(lang(h), { weekday: "long", day: "numeric", month: "short" });
    const cells = [];
    let count = 0;
    let planned = null;
    for (let k = -(PREHEAT_DAYS - 2); k <= 1; k += 1) {
      const d = new Date(today); d.setDate(d.getDate() + k);
      const at = days && days.get(dayKey(d));
      const yes = !!at;
      const future = yes && at > Date.now();
      if (yes && !future) count += 1;
      if (future) planned = k === 0 ? "today" : "tomorrow";
      const cls = [yes ? "yes" : "", future ? "planned" : "", k === 0 ? "today" : "", k === 1 ? "next" : ""].join(" ");
      const tip = `${long.format(d)}: ${yes ? (future ? `preheat at ${time}` : "preheated") : "no preheat"}`;
      cells.push(`<span class="day ${cls}" title="${esc(tip)}" aria-label="${esc(tip)}">
        <span class="wd">${esc(wd.format(d))}</span><span class="dn num">${d.getDate()}</span></span>`);
    }
    const summary = !days ? "loading…"
      : `${count ? `${count} of the last ${PREHEAT_DAYS - 1} days` : `none in the last ${PREHEAT_DAYS - 1} days`}${planned ? ` · ${planned} ${time}` : ""}`;
    return `<div class="preheat">
      <button class="r" data-act="more-info" data-entity="${esc(this._e.preheat)}">
        <span class="k">Preheat for Tanja</span><span class="v"><small>${esc(summary)}</small></span></button>
      <div class="days">${cells.join("")}</div>
    </div>`;
  }

  _render() {
    if (!this._hass) return;
    const f = this._facts();
    this.setAttribute("session", f.session);
    this.style.setProperty("--cp-paint", this._config.paint || "#e9eaec");
    this.shadowRoot.innerHTML = `<style>${STYLE}</style>
      <div class="wrap">${this._hero(f)}${this._power(f)}${this._plan(f)}${this._car(f)}</div>`;
  }
}

if (!customElements.get("car-panel-card")) customElements.define("car-panel-card", CarPanelCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "car-panel-card")) {
  window.customCards.push({ type: "car-panel-card", name: "Car panel", description: "Battery, smart-charging session, power and car status" });
}

console.info(`%c car-panel ${VERSION} `, "background:#6ea8e0;color:#1c1c1c;border-radius:3px");

/*
 * car-panel: one bespoke card for the Car dashboard (Bizzylectric, Teslemetry).
 *
 *   custom:car-panel-card   battery with the smart-charging levels, the session and why it runs,
 *                           power flow against the monthly peak, plan, and the car itself
 *
 * Reads the helpers and automations described in docs/ev-charging.md. Every entity has a
 * default below and can be overridden under `entities:` in the card config.
 *
 * No dependencies. Colours follow the active HA theme; the session colours the battery:
 * solar = sun, grid = blue, boost = heat, idle = muted.
 *
 * Served as /local/car-panel/car-panel.js through the panel-loader resource
 * (/local/panel-loader/panel-loader.js?v=1&src=/local/car-panel/car-panel.js), which keys the
 * browser cache on this file's ETag: a deployed edit reaches clients on their next reload, no
 * ?v= bump needed. VERSION is only logged to the console.
 */

const VERSION = "1.3.0";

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

  .wrap { display: grid; gap: 10px; grid-template-columns: repeat(3, minmax(0, 1fr)); }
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
  .tires { display: inline-flex; gap: 10px; }
  .tires span.low { color: var(--cp-alert); font-weight: 500; }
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

  @container (max-width: 900px) {
    .wrap { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .vehicle { grid-column: 1 / -1; }
  }
  @container (max-width: 600px) {
    .wrap { grid-template-columns: minmax(0, 1fr); }
    .vehicle { grid-column: auto; }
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
    const psi = TIRES.map(([id, n]) => [Number(h.states[id]?.state), n]);
    const tires = psi.every(([v]) => Number.isFinite(v))
      ? `<span class="tires num">${psi.map(([v, n]) => `<span class="${v * 0.0689476 < 2.2 ? "low" : ""}">${n} ${fmt(h, v * 0.0689476, 1)}</span>`).join("")}</span>`
      : "—";
    const update = this._st("update");
    const rows = [
      row("Lock", locked ? "Locked" : esc(lock ? (h.formatEntityState?.(lock) || lock.state) : "—"), this._e.lock, locked ? "ok" : "alert"),
      row("Doors, windows, trunks", open.length ? `${esc(open.join(", "))} open` : "All closed", OPENINGS[0][0], open.length ? "alert" : "ok"),
      row("Cabin", `<span class="num">${fmt(h, this._num("inside"), 1)}°</span> <small>· outside ${fmt(h, this._num("outside"), 1)}°${climateOn ? " · climate on" : ""}</small>`, this._e.climate),
      row("Sentry", isOn(sentry) ? "On" : "Off", this._e.sentry, "ok"),
      row("Tyres (bar)", tires, TIRES[0][0]),
      row("Odometer", `<span class="num">${fmt(h, this._num("odometer"))} km</span>`, this._e.odometer, "ok"),
    ];
    if (isOn(update)) rows.push(row("Software", "Update available", this._e.update));
    return `<section class="card vehicle"><div class="title"><ha-icon icon="mdi:car-side"></ha-icon>Car</div><div class="rows">${rows.join("")}</div>${this._preheatStrip()}</section>`;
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

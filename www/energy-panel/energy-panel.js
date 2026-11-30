/*
 * energy-panel: one bespoke card for the Energy dashboard.
 *
 *   custom:energy-panel-card   live power flow (sun, grid, house, car, gas) with a one-line story,
 *                              today, the capacity-tariff peak, money and what is drawing power now
 *
 * Reads the P1 meter, the SMA inverter, the solar forecast and the tariff/cost helpers described in
 * docs/energy-prices.md. Every entity has a default below and can be overridden under `entities:`.
 * Supplier entities (Frank Energie now, EnergyVision from 2027) are found by suffix, the same way the
 * tariff template helpers find them, so a contract switch needs no edit here.
 *
 * The flow diagram is a nested custom:power-flow-card-plus (Marketplace: flixlix/power-flow-card-plus),
 * configured from the same entities; extra options go under `flow:`. Until that card is loaded the
 * built-in SVG flow is shown instead. Colours: sun = amber, grid = blue, house = green, car = violet,
 * gas = coral.
 *
 * Served as /local/energy-panel/energy-panel.js through the panel-loader resource
 * (/local/panel-loader/panel-loader.js?v=1&src=/local/energy-panel/energy-panel.js), which keys the
 * browser cache on this file's ETag: a deployed edit reaches clients on their next reload, no
 * ?v= bump needed. VERSION is only logged to the console.
 */

const VERSION = "1.1.0";

const DEFAULTS = {
  solar: "sensor.sb3_0_1av_41_570_grid_power", // inverter AC output (power_production_now is the forecast)
  solar_today: "sensor.sb3_0_1av_41_570_daily_yield", // Wh
  forecast_today: "sensor.energy_production_today",
  forecast_left: "sensor.energy_production_today_remaining",
  forecast_tomorrow: "sensor.energy_production_tomorrow",
  grid: "sensor.p1_meter_active_power", // + import, − export
  demand: "sensor.p1_meter_active_average_demand", // running 15-minute average (capacity tariff)
  peak: "sensor.p1_meter_peak_demand_current_month",
  car: "sensor.bizzylectric_charger_power", // kW
  car_session: "input_select.ev_charging_session",
  import_today: "sensor.daily_power",
  export_today: "sensor.daily_power_export",
  self_today: "sensor.daily_solar_self_consumption", // kWh of own solar used at home (yield − export)
  self_rate_today: "sensor.daily_solar_self_consumption_rate", // %
  self_month: "sensor.monthly_solar_self_consumption",
  self_rate_month: "sensor.monthly_solar_self_consumption_rate",
  gas_today: "sensor.daily_gas",
  cost_power_today: "sensor.daily_power_cost",
  cost_gas_today: "sensor.daily_gas_cost",
  cost_fixed_today: "sensor.daily_energy_fixed_cost",
  cost_power_month: "sensor.monthly_power_cost",
  cost_gas_month: "sensor.monthly_gas_cost",
  cost_fixed_month: "sensor.monthly_energy_fixed_cost",
  cost_power_last: "sensor.monthly_power_cost_last_period",
  cost_gas_last: "sensor.monthly_gas_cost_last_period",
  cost_fixed_last: "sensor.monthly_energy_fixed_cost_last_period",
  import_month: "sensor.monthly_power",
  export_month: "sensor.monthly_power_export",
  gas_month: "sensor.monthly_gas",
  price: "sensor.electricity_price_peak", // mono meter: peak = off-peak
  price_injection: "sensor.electricity_price_injection",
  price_gas: "sensor.gas_price",
};

/* supplier entities, found by suffix next to a marker entity of the same entry */
const SUPPLIERS = {
  power: { marker: "_injection_price", keys: ["_current_year_cost", "_projected_year_end_cost", "_capacity_cost"] },
  gas: { marker: "_current_price_per_m3", keys: ["_current_year_cost", "_projected_year_end_cost"] },
  water: { marker: "_all_in_basis_rate", keys: ["_current_year_cost", "_projected_annual_cost"] },
};

/* what is drawing power now; car is added from `car` (kW) */
const DEVICES = [
  { entity: "sensor.espresso_machine_power", name: "Espresso", icon: "mdi:coffee-maker-outline" },
  { entity: "sensor.shelly_bathroom_power", name: "Bathroom", icon: "mdi:shower-head" },
  { entity: "sensor.gas_burner_power", name: "Gas burner", icon: "mdi:fire" },
  { entity: "sensor.heat_pump_boiler_power", name: "Heat pump boiler", icon: "mdi:water-boiler" },
  { entity: "sensor.shelly_kerstboom_power", name: "Christmas tree", icon: "mdi:pine-tree" },
];

const STYLE = `
  :host {
    --ep-sun: #f0b453;
    --ep-grid: #6ea8e0;
    --ep-home: #5fb88a;
    --ep-car: #a98be0;
    --ep-gas: #e8795a;
    --ep-alert: var(--error-color, #db4437);
    --ep-surface: var(--ha-card-background, var(--card-background-color, #1c1c1c));
    --ep-text: var(--primary-text-color);
    --ep-muted: var(--secondary-text-color);
    --ep-line: var(--divider-color, rgba(127, 127, 127, 0.2));
    --ep-radius: var(--ha-card-border-radius, 12px);
    --ep-quiet: color-mix(in srgb, var(--ep-text) 6%, transparent);
    --ep-quiet-hover: color-mix(in srgb, var(--ep-text) 10%, transparent);
    --ep-accent: var(--ep-grid);
    display: block;
    container-type: inline-size;
    font-family: var(--ha-font-family-body, inherit);
    color: var(--ep-text);
    -webkit-tap-highlight-color: transparent;
  }
  :host([mode="export"]) { --ep-accent: var(--ep-sun); }
  :host([mode="solar"]) { --ep-accent: var(--ep-home); }
  :host([mode="peak"]) { --ep-accent: var(--ep-alert); }
  * { box-sizing: border-box; }
  button {
    font: inherit; color: inherit; border: 0; background: none; padding: 0; margin: 0;
    cursor: pointer; text-align: left;
  }
  button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  ha-icon { --mdc-icon-size: 20px; display: inline-flex; }
  .num { font-variant-numeric: tabular-nums; }
  small { color: var(--ep-muted); font-size: 0.85em; }

  .wrap { display: grid; gap: 10px; grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .card {
    background: var(--ep-surface);
    border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--ep-line));
    border-radius: var(--ep-radius);
    padding: 14px; min-width: 0;
  }
  .title { display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 500; margin-bottom: 8px; }
  .title ha-icon { color: var(--ep-muted); --mdc-icon-size: 18px; }
  .title .aside { margin-left: auto; font-size: 12.5px; font-weight: 400; color: var(--ep-muted); }

  /* hero: story + flow */
  .hero {
    grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 8px 22px;
    align-items: center; padding: 18px;
    background: linear-gradient(135deg, color-mix(in srgb, var(--ep-accent) 11%, var(--ep-surface)), var(--ep-surface) 62%);
    border-color: color-mix(in srgb, var(--ep-accent) 30%, var(--ep-line));
  }
  .story .use { line-height: 1; }
  .story .use .v { font-size: 60px; font-weight: 250; letter-spacing: -2px; }
  .story .use .v small { font-size: 22px; font-weight: 400; letter-spacing: 0; margin-left: 3px; }
  .story .use .k { display: block; margin-top: 6px; font-size: 13.5px; color: var(--ep-muted); }
  .story .now { margin-top: 16px; font-size: 18px; font-weight: 500; display: flex; align-items: center; gap: 8px; }
  .story .now ha-icon { color: var(--ep-accent); }
  .story .why { margin-top: 4px; font-size: 13.5px; color: var(--ep-muted); line-height: 1.45; }
  .chips { margin-top: 14px; display: flex; flex-wrap: wrap; gap: 6px; }
  .chip {
    display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 11px; border-radius: 15px;
    background: var(--ep-quiet); font-size: 12.5px; color: var(--ep-muted);
  }
  .chip:hover { background: var(--ep-quiet-hover); }
  .chip b { color: var(--ep-text); font-weight: 500; }
  .chip ha-icon { --mdc-icon-size: 15px; }

  .pfc { min-width: 0; }
  .pfc > * { display: block; }
  svg.flow { width: 100%; height: auto; display: block; overflow: visible; }
  .flow .wire { fill: none; stroke: var(--ep-line); stroke-width: 3; stroke-linecap: round; }
  .flow .dash { fill: none; stroke-width: 3; stroke-linecap: round; stroke-dasharray: 2 13; animation: run linear infinite; }
  .flow .dash.off { display: none; }
  @keyframes run { to { stroke-dashoffset: -30; } }
  @media (prefers-reduced-motion: reduce) { .flow .dash { animation: none; stroke-dasharray: none; opacity: 0.55; } }
  .flow .ring { fill: var(--ep-surface); stroke-width: 2.5; }
  .flow .halo { opacity: 0.12; }
  .flow text { fill: var(--ep-text); font-family: inherit; text-anchor: middle; }
  .flow .fv { font-size: 17px; font-weight: 500; font-variant-numeric: tabular-nums; }
  .flow .fk { font-size: 11px; fill: var(--ep-muted); }
  .flow g.node { cursor: pointer; }
  .flow g.node:hover .ring { stroke-width: 3.5; }
  .flow .split { font-size: 10.5px; fill: var(--ep-muted); font-variant-numeric: tabular-nums; }

  /* rows */
  .rows { display: grid; gap: 2px; }
  .r {
    display: flex; align-items: baseline; justify-content: space-between; gap: 10px;
    padding: 7px 8px; margin: 0 -8px; border-radius: 8px; font-size: 13.5px; width: calc(100% + 16px);
  }
  .r:hover { background: var(--ep-quiet); }
  .r .k { color: var(--ep-muted); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .r .v { font-weight: 500; white-space: nowrap; }
  .r.total { border-top: 1px solid var(--ep-line); margin-top: 4px; padding-top: 9px; border-radius: 0 0 8px 8px; }
  .r.total .k { color: var(--ep-text); }
  .up { color: var(--ep-alert); }
  .down { color: var(--ep-home); }

  /* today: big numbers + ratio rings */
  .big { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-bottom: 10px; }
  .big button { display: grid; gap: 2px; padding: 8px; border-radius: 10px; background: var(--ep-quiet); }
  .big button:hover { background: var(--ep-quiet-hover); }
  .big .v { font-size: 19px; font-variant-numeric: tabular-nums; }
  .big .v small { font-size: 12px; }
  .big .k { font-size: 11.5px; color: var(--ep-muted); display: flex; align-items: center; gap: 4px; }
  .big .k ha-icon { --mdc-icon-size: 14px; }
  .big .sun ha-icon { color: var(--ep-sun); }
  .big .imp ha-icon { color: var(--ep-grid); }
  .big .exp ha-icon { color: var(--ep-sun); }
  .ratios { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .ratio { display: flex; align-items: center; gap: 10px; font-size: 12.5px; color: var(--ep-muted); line-height: 1.3; }
  .ratio b { display: block; font-size: 16px; color: var(--ep-text); font-weight: 500; }
  .ratio svg { flex: none; width: 40px; height: 40px; transform: rotate(-90deg); }
  .ratio circle { fill: none; stroke-width: 5; }
  .ratio .bg { stroke: var(--ep-quiet); }
  button.ratio { padding: 4px; margin: -4px; border-radius: 10px; }
  button.ratio:hover { background: var(--ep-quiet); }

  /* meters */
  .meter { margin: 8px 0 4px; }
  .meter .head { display: flex; justify-content: space-between; gap: 8px; font-size: 12.5px; color: var(--ep-muted); margin-bottom: 6px; }
  .meter .head b { color: var(--ep-text); font-weight: 500; }
  .mtrack { position: relative; height: 10px; border-radius: 5px; background: var(--ep-quiet); }
  .mfill { position: absolute; inset: 0 auto 0 0; border-radius: 5px; background: var(--ep-grid); transition: width 600ms ease; }
  .mfill.warn { background: var(--ep-sun); }
  .mfill.over { background: var(--ep-alert); }
  .mmark { position: absolute; top: -4px; bottom: -4px; width: 2px; margin-left: -1px; background: var(--ep-text); border-radius: 1px; opacity: 0.7; }
  .mlabel { position: absolute; top: 15px; transform: translateX(-50%); font-size: 11px; color: var(--ep-muted); white-space: nowrap; }
  .peaknote { margin-top: 22px; font-size: 12.5px; color: var(--ep-muted); line-height: 1.45; }

  /* devices */
  .dev { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; align-items: center; gap: 4px 10px;
    padding: 6px 8px; margin: 0 -8px; border-radius: 8px; width: calc(100% + 16px); font-size: 13.5px; }
  .dev:hover { background: var(--ep-quiet); }
  .dev ha-icon { --mdc-icon-size: 18px; color: var(--ep-muted); }
  .dev.on ha-icon { color: var(--ep-dev, var(--ep-home)); }
  .dev .n { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dev .w { font-weight: 500; font-variant-numeric: tabular-nums; }
  .dev .b { grid-column: 2 / -1; height: 4px; border-radius: 2px; background: var(--ep-quiet); overflow: hidden; }
  .dev .b i { display: block; height: 100%; border-radius: 2px; background: var(--ep-dev, var(--ep-home)); }
  .dev.idle { color: var(--ep-muted); }
  .dev.idle .b { display: none; }
  .dev.car { --ep-dev: var(--ep-car); }
  .dev.rest { --ep-dev: var(--ep-muted); }

  @container (max-width: 1100px) {
    .wrap { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @container (max-width: 720px) {
    .hero { grid-template-columns: 1fr; }
    .story .use .v { font-size: 52px; }
  }
  @container (max-width: 560px) {
    .wrap { grid-template-columns: 1fr; }
  }
`;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const bad = (st) => !st || st.state === "unavailable" || st.state === "unknown";
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);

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

function euro(hass, v, decimals = 2) {
  if (!Number.isFinite(v)) return "—";
  return new Intl.NumberFormat(lang(hass), { style: "currency", currency: "EUR", minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(v);
}

/* dash animation: faster with more power, 0.5 s at 5 kW, 4 s near nothing */
const speed = (w) => `${clamp(4 - (Math.abs(w) / 5000) * 3.5, 0.5, 4).toFixed(2)}s`;
const ACTIVE = 25; // W below which a flow counts as idle

class EnergyPanelCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.addEventListener("click", (ev) => {
      const el = ev.composedPath().find((n) => n.dataset?.entity);
      if (el) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: el.dataset.entity }, bubbles: true, composed: true }));
    });
  }

  setConfig(config) {
    this._config = config || {};
    this._e = { ...DEFAULTS, ...(this._config.entities || {}) };
    this._devices = this._config.devices || DEVICES;
    this._sup = null;
    this._built = false;
    if (this._pfc) this._pfc.setConfig(this._flowConfig());
    if (this._hass) this._render();
  }

  set hass(hass) {
    const prev = this._hass;
    this._hass = hass;
    if (!this._config) return;
    if (this._pfc) this._pfc.hass = hass;
    if (!this._sup || !prev || Object.keys(prev.states).length !== Object.keys(hass.states).length) this._sup = this._suppliers();
    if (!prev || this._watched().some((id) => prev.states[id] !== hass.states[id])) this._render();
  }

  get hass() { return this._hass; }

  getCardSize() { return 12; }

  getGridOptions() { return { columns: "full", rows: "auto" }; }

  /* { power: { _current_year_cost: "sensor.frank_..._current_year_cost", ... }, gas: ..., water: ... } */
  _suppliers() {
    const ids = Object.keys(this._hass.states).filter((id) => id.startsWith("sensor."));
    const out = {};
    for (const [kind, { marker, keys }] of Object.entries(SUPPLIERS)) {
      const m = ids.find((id) => id.endsWith(marker) && !bad(this._hass.states[id]));
      const prefix = m ? m.slice(0, -marker.length) : null;
      out[kind] = Object.fromEntries(keys.map((k) => [k, prefix && this._hass.states[prefix + k] ? prefix + k : null]));
    }
    return out;
  }

  _watched() {
    const sup = Object.values(this._sup || {}).flatMap((o) => Object.values(o)).filter(Boolean);
    return [...Object.values(this._e), ...this._devices.map((d) => d.entity), ...sup];
  }

  _st(key) { return this._hass.states[this._e[key]]; }

  _num(key, attr) { return this._val(this._e[key], attr); }

  _val(id, attr) {
    const st = id && this._hass.states[id];
    if (!st || (!attr && bad(st))) return NaN;
    const raw = attr ? st.attributes[attr] : st.state;
    return raw === null || raw === undefined || raw === "" ? NaN : Number(raw);
  }

  _supNum(kind, key, attr) { return this._val(this._sup?.[kind]?.[key], attr); }

  /* ---------- derived state ---------- */

  _facts() {
    const solar = Math.max(fin(this._num("solar")), 0);
    const grid = fin(this._num("grid"));
    const carKw = this._num("car");
    const car = Math.max(fin(carKw) * 1000, 0);
    const house = Math.max(solar + grid, 0); // everything behind the meter, car included
    const exp = Math.max(-grid, 0);
    const imp = Math.max(grid, 0);
    const sunToHouse = Math.min(solar, house);
    const demand = this._num("demand");
    const peak = this._num("peak");
    return { solar, grid, car, house, exp, imp, sunToHouse, demand, peak, price: this._num("price"), inj: this._num("price_injection") };
  }

  _mode(f) {
    if (Number.isFinite(f.demand) && Number.isFinite(f.peak) && f.demand > f.peak * 0.9 && f.demand > 2500) return "peak";
    if (f.exp > ACTIVE) return "export";
    if (f.solar > ACTIVE && f.sunToHouse >= f.house * 0.5) return "solar";
    return "grid";
  }

  _story(f, mode) {
    const h = this._hass;
    const eur = (v) => euro(h, v, 2);
    const carNote = f.car > ACTIVE ? ` The car takes ${watts(h, f.car)} of it.` : "";
    switch (mode) {
      case "peak":
        return { icon: "mdi:alert-octagon-outline", now: "Near this month's peak",
          why: `15-minute average ${watts(h, f.demand)} against a ${watts(h, f.peak)} peak — a new peak raises the capacity tariff for a year.` };
      case "export": {
        const loss = Number.isFinite(f.price) && Number.isFinite(f.inj) ? f.price - f.inj : NaN;
        return { icon: "mdi:transmission-tower-export", now: `Exporting ${watts(h, f.exp)}`,
          why: Number.isFinite(loss)
            ? `Sold at ${eur(f.inj)}/kWh while buying back costs ${eur(f.price)}: every kWh used at home instead saves ${eur(loss)}.`
            : "The sun covers the house and the rest goes to the grid." };
      }
      case "solar": {
        const pct = f.house > 0 ? Math.round((f.sunToHouse / f.house) * 100) : 100;
        return { icon: "mdi:white-balance-sunny", now: `Sun covers ${pct} %`,
          why: f.imp > ACTIVE ? `${watts(h, f.imp)} still comes from the grid at ${eur(f.price)}/kWh.${carNote}` : `Nothing imported, nothing exported.${carNote}` };
      }
      default: {
        const left = this._num("forecast_left");
        const sunNote = f.solar > ACTIVE ? `Sun gives ${watts(h, f.solar)}. ` : Number.isFinite(left) && left > 0.5
          ? `${fmt(h, left, 1)} kWh of sun still forecast today. ` : "";
        return { icon: "mdi:transmission-tower-import", now: `Importing ${watts(h, f.imp)}`,
          why: `${sunNote}At ${eur(f.price)}/kWh that is ${eur((f.imp / 1000) * fin(f.price))} an hour.${carNote}` };
      }
    }
  }

  /* ---------- sections ---------- */

  _flow(f) {
    const h = this._hass;
    const P = { sun: [60, 62], grid: [360, 62], house: [210, 150], car: [360, 238], gas: [60, 238] };
    const gasToday = this._num("gas_today");
    const wire = (d, color, w, rev = false) => `
      <path class="wire" d="${d}"/>
      <path class="dash ${w > ACTIVE ? "" : "off"}" d="${d}" stroke="${color}"
        style="animation-duration:${speed(w)};${rev ? "animation-direction:reverse;" : ""}"/>`;
    const node = (key, [x, y], r, color, value, label, entity, extra = "") => `
      <g class="node" data-entity="${esc(entity)}" role="button" aria-label="${esc(label)} ${esc(value)}">
        <circle class="halo" cx="${x}" cy="${y}" r="${r + 9}" fill="${color}"/>
        <circle class="ring" cx="${x}" cy="${y}" r="${r}" stroke="${color}"/>
        <foreignObject x="${x - 12}" y="${y - r + 9}" width="24" height="24">
          <ha-icon xmlns="http://www.w3.org/1999/xhtml" icon="${key}" style="color:${color};--mdc-icon-size:22px"></ha-icon></foreignObject>
        <text class="fv" x="${x}" y="${y + 9}">${esc(value)}</text>
        <text class="fk" x="${x}" y="${y + 25}">${esc(label)}</text>${extra}
      </g>`;
    const toHouse = (from) => {
      const [x1, y1] = from;
      const [x2, y2] = P.house;
      return `M${x1 + (x1 < x2 ? 34 : -34)},${y1} C${x2},${y1} ${x2},${y1} ${x2 + (x1 < x2 ? -40 : 40)},${y2 - 30}`;
    };
    const sunGrid = `M${P.sun[0] + 36},${P.sun[1]} L${P.grid[0] - 36},${P.grid[1]}`;
    const houseCar = `M${P.house[0] + 40},${P.house[1] + 30} C${P.car[0]},${P.house[1] + 30} ${P.car[0]},${P.house[1] + 30} ${P.car[0]},${P.car[1] - 36}`;
    const gasHouse = `M${P.gas[0]},${P.gas[1] - 36} C${P.gas[0]},${P.house[1] + 30} ${P.gas[0]},${P.house[1] + 30} ${P.house[0] - 40},${P.house[1] + 30}`;
    const rest = Math.max(f.house - f.car, 0);
    const split = f.car > ACTIVE
      ? `<text class="split" x="${P.house[0]}" y="${P.house[1] + 76}">house ${esc(watts(h, rest))} · car ${esc(watts(h, f.car))}</text>` : "";
    return `<svg class="flow" viewBox="0 0 420 290" role="img" aria-label="Power flow">
      ${wire(sunGrid, "var(--ep-sun)", f.exp)}
      ${wire(toHouse(P.sun), "var(--ep-sun)", f.sunToHouse)}
      ${wire(toHouse(P.grid), "var(--ep-grid)", f.imp)}
      ${wire(houseCar, "var(--ep-car)", f.car)}
      <path class="wire" d="${gasHouse}" style="stroke-dasharray:1 7"/>
      ${node("mdi:solar-power-variant", P.sun, 36, "var(--ep-sun)", watts(h, f.solar), "Solar", this._e.solar)}
      ${node(f.exp > ACTIVE ? "mdi:transmission-tower-export" : "mdi:transmission-tower-import", P.grid, 36, "var(--ep-grid)",
        watts(h, f.exp > ACTIVE ? f.exp : f.imp), f.exp > ACTIVE ? "Export" : "Import", this._e.grid)}
      ${node("mdi:home-lightning-bolt-outline", P.house, 46, "var(--ep-home)", watts(h, f.house), "House", this._e.grid, split)}
      ${node("mdi:car-electric", P.car, 36, "var(--ep-car)", watts(h, f.car), "Car", this._e.car)}
      ${node("mdi:fire", P.gas, 36, "var(--ep-gas)", `${fmt(h, gasToday, 2)} m³`, "Gas today", this._e.gas_today)}
    </svg>`;
  }

  /* config for the nested power-flow-card-plus; `flow:` in the card config is merged on top */
  _flowConfig() {
    const e = this._e;
    const c = { sun: "#f0b453", grid: "#6ea8e0", car: "#a98be0" };
    const base = {
      type: "custom:power-flow-card-plus",
      entities: {
        solar: { entity: e.solar, name: "Solar", icon: "mdi:solar-power-variant", color: c.sun, color_icon: true, display_zero_state: true },
        grid: {
          entity: e.grid, name: "Grid", icon: "mdi:transmission-tower",
          color: { consumption: c.grid, production: c.sun },
          color_icon: "color_dynamically", color_circle: "color_dynamically", display_state: "one_way_no_zero",
        },
        home: {
          name: "House", icon: "mdi:home-lightning-bolt-outline", color_icon: "solar",
          secondary_info: { entity: e.gas_today, unit_of_measurement: "m³", icon: "mdi:fire", decimals: 2, display_zero: true },
        },
        individual: [
          { entity: e.car, name: "Car", icon: "mdi:car-electric", color: c.car, color_icon: true, color_value: true, display_zero: true, decimals: 1 },
        ],
      },
      clickable_entities: true,
      display_zero_lines: { mode: "transparency", transparency: 70 },
      watt_threshold: 1000,
      base_decimals: 0,
      kilo_decimals: 1,
      style_ha_card: "background: none; border: none; box-shadow: none;",
    };
    return { ...base, ...(this._config.flow || {}) };
  }

  /* the nested card, created once and kept across renders so its dot animation never restarts */
  _flowCard() {
    if (this._pfc) return this._pfc;
    if (!customElements.get("power-flow-card-plus")) {
      if (!this._waiting) {
        this._waiting = true;
        customElements.whenDefined("power-flow-card-plus").then(() => { this._built = false; this._render(); });
      }
      return null;
    }
    const el = document.createElement("power-flow-card-plus");
    try {
      el.setConfig(this._flowConfig());
    } catch (err) {
      console.warn("energy-panel: power-flow-card-plus config rejected, using built-in flow", err);
      return null;
    }
    el.hass = this._hass;
    this._pfc = el;
    return el;
  }

  _hero(f, mode) {
    return `<section class="card hero">
      <div class="story">${this._storyHtml(f, mode)}</div>
      <div class="pfc"></div>
    </section>`;
  }

  _storyHtml(f, mode) {
    const h = this._hass;
    const s = this._story(f, mode);
    const chip = (entity, icon, label, value) => `<button class="chip" data-entity="${esc(entity)}"><ha-icon icon="${icon}"></ha-icon>${esc(label)} <b class="num">${value}</b></button>`;
    const kwh = (v) => `${euro(h, v, 3)}`;
    return `
        <button class="use" data-entity="${esc(this._e.grid)}">
          <span class="v num">${fmt(h, f.house >= 1000 ? f.house / 1000 : f.house, f.house >= 1000 ? 2 : 0)}<small>${f.house >= 1000 ? "kW" : "W"}</small></span>
          <span class="k">used in the house right now</span>
        </button>
        <div class="now"><ha-icon icon="${s.icon}"></ha-icon>${esc(s.now)}</div>
        <div class="why">${esc(s.why)}</div>
        <div class="chips">
          ${chip(this._e.price, "mdi:flash", "Buy", `${kwh(f.price)}`)}
          ${chip(this._e.price_injection, "mdi:solar-power", "Sell", `${kwh(f.inj)}`)}
          ${chip(this._e.price_gas, "mdi:fire", "Gas", `${euro(h, this._num("price_gas"), 2)}/m³`)}
        </div>`;
  }

  _today(f) {
    const h = this._hass;
    const solarKwh = this._num("solar_today") / 1000;
    const forecast = this._num("forecast_today");
    const imp = this._num("import_today");
    const exp = this._num("export_today");
    const selfToday = this._num("self_today");
    const used = Number.isFinite(selfToday) ? Math.max(selfToday, 0) : Math.max(fin(solarKwh) - fin(exp), 0); // own solar used
    const rateToday = this._num("self_rate_today");
    const selfUse = Number.isFinite(rateToday) ? rateToday / 100 : solarKwh > 0.05 ? used / solarKwh : NaN;
    const rateMonth = this._num("self_rate_month");
    const selfSuff = used + fin(imp) > 0.05 ? used / (used + fin(imp)) : NaN;
    const ring = (v, color) => {
      const C = 2 * Math.PI * 16;
      return `<svg viewBox="0 0 40 40"><circle class="bg" cx="20" cy="20" r="16"/>
        <circle cx="20" cy="20" r="16" stroke="${color}" stroke-linecap="round"
          stroke-dasharray="${(fin(v) * C).toFixed(1)} ${C.toFixed(1)}"/></svg>`;
    };
    const pct = (v) => (Number.isFinite(v) ? `${Math.round(v * 100)} %` : "—");
    const cost = fin(this._num("cost_power_today")) + fin(this._num("cost_gas_today")) + fin(this._num("cost_fixed_today"));
    const kwh = (v) => `${fmt(h, v, 1)}<small> kWh</small>`;
    return `<section class="card">
      <div class="title"><ha-icon icon="mdi:calendar-today-outline"></ha-icon>Today<span class="aside num">${euro(h, cost)}</span></div>
      <div class="big">
        <button class="sun" data-entity="${esc(this._e.solar_today)}"><span class="v">${kwh(solarKwh)}</span>
          <span class="k"><ha-icon icon="mdi:white-balance-sunny"></ha-icon>of ${fmt(h, forecast, 1)}</span></button>
        <button class="imp" data-entity="${esc(this._e.import_today)}"><span class="v">${kwh(imp)}</span>
          <span class="k"><ha-icon icon="mdi:arrow-down-bold"></ha-icon>bought</span></button>
        <button class="exp" data-entity="${esc(this._e.export_today)}"><span class="v">${kwh(exp)}</span>
          <span class="k"><ha-icon icon="mdi:arrow-up-bold"></ha-icon>sold</span></button>
      </div>
      <div class="ratios">
        <div class="ratio">${ring(selfSuff, "var(--ep-home)")}<span><b class="num">${pct(selfSuff)}</b>from own sun</span></div>
        <button class="ratio" data-entity="${esc(this._e.self_rate_today)}">${ring(selfUse, "var(--ep-sun)")}<span><b class="num">${pct(selfUse)}</b>of sun used</span></button>
      </div>
      <div class="rows" style="margin-top:10px">
        <button class="r" data-entity="${esc(this._e.self_rate_month)}"><span class="k">Own sun used this month
          <small>${fmt(h, this._num("self_month"), 0)} kWh</small></span>
          <span class="v num">${pct(Number.isFinite(rateMonth) ? rateMonth / 100 : NaN)}</span></button>
        <button class="r" data-entity="${esc(this._e.forecast_tomorrow)}"><span class="k">Sun tomorrow</span>
          <span class="v num">${fmt(h, this._num("forecast_tomorrow"), 1)} kWh</span></button>
      </div>
    </section>`;
  }

  _peak(f) {
    const h = this._hass;
    const demand = fin(f.demand);
    const peak = fin(f.peak);
    const billed = this._supNum("power", "_capacity_cost", "billed_peak_kw") * 1000;
    const capCost = this._supNum("power", "_capacity_cost");
    const scale = Math.max(peak, demand, billed || 0, 2500) * 1.1;
    const ratio = peak > 0 ? demand / peak : 0;
    const cls = ratio > 1 ? "over" : ratio > 0.8 ? "warn" : "";
    const marks = [`<div class="mmark" style="left:${clamp((peak / scale) * 100, 0, 100)}%"></div>
      <span class="mlabel num" style="left:${clamp((peak / scale) * 100, 6, 94)}%">peak ${esc(watts(h, peak))}</span>`];
    const headroom = peak - demand;
    const note = headroom > 0
      ? `${watts(h, headroom)} of room in this quarter-hour before the month peak rises.`
      : "This quarter-hour is setting a new month peak.";
    const rows = [];
    if (Number.isFinite(billed) && billed > 0) rows.push(`<button class="r" data-entity="${esc(this._sup.power._capacity_cost)}">
      <span class="k">Billed peak <small>12-month mean</small></span><span class="v num">${watts(h, billed)}</span></button>`);
    if (Number.isFinite(capCost)) rows.push(`<button class="r" data-entity="${esc(this._sup.power._capacity_cost)}">
      <span class="k">Capacity tariff</span><span class="v num">${euro(h, capCost)}<small> / month</small></span></button>`);
    return `<section class="card">
      <div class="title"><ha-icon icon="mdi:speedometer"></ha-icon>Capacity peak</div>
      <div class="meter" data-entity="${esc(this._e.demand)}">
        <div class="head"><span>15-minute average</span><span><b class="num">${watts(h, demand)}</b></span></div>
        <div class="mtrack"><div class="mfill ${cls}" style="width:${clamp((demand / scale) * 100, 0, 100)}%"></div>${marks.join("")}</div>
      </div>
      <div class="peaknote">${esc(note)}</div>
      <div class="rows" style="margin-top:8px">${rows.join("")}</div>
    </section>`;
  }

  _money() {
    const h = this._hass;
    const p = this._num("cost_power_month");
    const g = this._num("cost_gas_month");
    const x = this._num("cost_fixed_month");
    const month = fin(p) + fin(g) + fin(x);
    const last = fin(this._num("cost_power_last")) + fin(this._num("cost_gas_last")) + fin(this._num("cost_fixed_last"));
    const diff = last > 0 ? month - last : NaN;
    const row = (k, v, entity, cls = "") => `<button class="r ${cls}" data-entity="${esc(entity)}"><span class="k">${k}</span><span class="v num">${v}</span></button>`;
    const yearP = this._supNum("power", "_current_year_cost");
    const yearG = this._supNum("gas", "_current_year_cost");
    const yearW = this._supNum("water", "_current_year_cost");
    const projP = this._supNum("power", "_projected_year_end_cost");
    const projG = this._supNum("gas", "_projected_year_end_cost");
    const projW = this._supNum("water", "_projected_annual_cost");
    const year = fin(yearP) + fin(yearG) + fin(yearW);
    const proj = fin(projP, yearP) + fin(projG, yearG) + fin(projW, yearW);
    const vs = Number.isFinite(diff)
      ? `<small class="${diff > 0 ? "up" : "down"}">${diff > 0 ? "+" : "−"}${euro(h, Math.abs(diff), 0)} vs last month</small>` : "";
    return `<section class="card">
      <div class="title"><ha-icon icon="mdi:cash-multiple"></ha-icon>This month<span class="aside">${vs}</span></div>
      <div class="rows">
        ${row(`Electricity <small>${fmt(h, this._num("import_month"), 0)} kWh</small>`, euro(h, p), this._e.cost_power_month)}
        ${row(`Gas <small>${fmt(h, this._num("gas_month"), 0)} m³</small>`, euro(h, g), this._e.cost_gas_month)}
        ${row("Fixed costs", euro(h, x), this._e.cost_fixed_month)}
        ${row("Total", euro(h, month), this._e.cost_power_month, "total")}
        ${row(`This year <small>energy + water</small>`, euro(h, year, 0), this._sup.power._current_year_cost || this._e.cost_power_month)}
        ${row("Year-end forecast", euro(h, proj, 0), this._sup.power._projected_year_end_cost || this._e.cost_power_month)}
      </div>
    </section>`;
  }

  _devicesCard(f) {
    const h = this._hass;
    const list = this._devices.map((d) => ({ ...d, w: this._val(d.entity) }));
    list.push({ entity: this._e.car, name: "Car", icon: "mdi:car-electric", w: f.car, cls: "car" });
    const known = list.reduce((s, d) => s + Math.max(fin(d.w), 0), 0);
    const rest = f.house - known;
    if (rest > ACTIVE) list.push({ entity: this._e.grid, name: "Everything else", icon: "mdi:home-outline", w: rest, cls: "rest" });
    list.sort((a, b) => fin(b.w, -1) - fin(a.w, -1));
    const max = Math.max(...list.map((d) => fin(d.w)), 1);
    const rows = list.map((d) => {
      const on = fin(d.w) > 3;
      return `<button class="dev ${d.cls || ""} ${on ? "on" : "idle"}" data-entity="${esc(d.entity)}">
        <ha-icon icon="${esc(d.icon || "mdi:power-plug-outline")}"></ha-icon><span class="n">${esc(d.name)}</span>
        <span class="w">${on ? watts(h, d.w) : "off"}</span>
        <span class="b"><i style="width:${clamp((fin(d.w) / max) * 100, 0, 100)}%"></i></span></button>`;
    }).join("");
    return `<section class="card">
      <div class="title"><ha-icon icon="mdi:power-plug-outline"></ha-icon>Drawing power</div>
      <div class="rows">${rows}</div>
    </section>`;
  }

  _render() {
    if (!this._hass) return;
    if (!this._sup) this._sup = this._suppliers();
    const f = this._facts();
    const mode = this._mode(f);
    this.setAttribute("mode", mode);
    const rest = `${this._today(f)}${this._peak(f)}${this._money()}${this._devicesCard(f)}`;
    if (!this._built) {
      /* skeleton once; later renders patch story and the lower cards so the flow card stays mounted */
      this.shadowRoot.innerHTML = `<style>${STYLE}</style>
        <div class="wrap">${this._hero(f, mode)}<div class="rest" style="display:contents">${rest}</div></div>`;
      this._built = true;
    } else {
      this.shadowRoot.querySelector(".story").innerHTML = this._storyHtml(f, mode);
      this.shadowRoot.querySelector(".rest").innerHTML = rest;
    }
    const slot = this.shadowRoot.querySelector(".pfc");
    const card = this._flowCard();
    if (card) {
      if (card.parentNode !== slot) slot.replaceChildren(card);
    } else {
      slot.innerHTML = this._flow(f);
    }
  }
}

if (!customElements.get("energy-panel-card")) customElements.define("energy-panel-card", EnergyPanelCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "energy-panel-card")) {
  window.customCards.push({ type: "energy-panel-card", name: "Energy panel", description: "Live power flow, today, capacity peak, costs and devices" });
}

console.info(`%c energy-panel ${VERSION} `, "background:#5fb88a;color:#1c1c1c;border-radius:3px");

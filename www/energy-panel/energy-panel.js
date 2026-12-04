/*
 * energy-panel: the bespoke cards of the Energy dashboard.
 *
 *   custom:energy-panel-card     right now: live power flow (sun, grid, house, car, gas) with a plain-language
 *                                story, the capacity-tariff peak, this month's bill and what is drawing power
 *   custom:energy-history-card   fixed periods (today, yesterday, 7 days, 30 days, 12 months): totals,
 *                                a chart, what stands out and where the electricity went, all explained
 *
 * The panel card reads the P1 meter, the SMA inverter, the solar forecast and the tariff/cost helpers described
 * in docs/energy-prices.md. Every entity has a default below and can be overridden under `entities:`.
 * Supplier entities (Frank Energie now, EnergyVision from 2027) are found by suffix, the same way the
 * tariff template helpers find them, so a contract switch needs no edit here.
 *
 * The history card reads long-term statistics (recorder/statistics_during_period) of the sources configured
 * in the Energy dashboard settings (grid import/export, solar, gas and their cost statistics), so it follows
 * any change made there. Overrides go under `sources:`; the device list under `devices:`.
 *
 * The flow diagram is a nested custom:power-flow-card-plus (Marketplace: flixlix/power-flow-card-plus),
 * configured from the same entities; extra options go under `flow:`. Until that card is loaded the
 * built-in SVG flow is shown instead. Colours: sun = amber, grid = blue, house = green, car = violet,
 * gas = coral.
 *
 * Served as /local/energy-panel/energy-panel.js through the shared panel-loader resource
 * (one &src= on /local/panel-loader/panel-loader.js, see that file), which keys the
 * browser cache on this file's ETag: a deployed edit reaches clients on their next reload, no
 * ?v= bump needed. VERSION is only logged to the console.
 */

const VERSION = "2.1.1";

const DEFAULTS = {
  solar: "sensor.sb3_0_1av_41_570_grid_power", // inverter AC output (power_production_now is the forecast)
  solar_today: "sensor.sb3_0_1av_41_570_daily_yield", // Wh
  forecast_today: "sensor.energy_production_today",
  forecast_left: "sensor.energy_production_today_remaining",
  forecast_tomorrow: "sensor.energy_production_tomorrow",
  grid: "sensor.p1_meter_active_power", // + import, − export
  demand: "sensor.p1_meter_active_average_demand", // running 15-minute average (capacity tariff)
  peak: "sensor.capacity_peak_this_month", // P1 month peak with the 2.5 kW minimum, ignores last month's value at the month start
  car: "sensor.bizzylectric_charger_power", // kW
  gas_today: "sensor.daily_gas",
  cost_power_month: "sensor.monthly_power_cost",
  cost_gas_month: "sensor.monthly_gas_cost",
  cost_fixed_month: "sensor.monthly_energy_fixed_cost",
  cost_power_last: "sensor.monthly_power_cost_last_period",
  cost_gas_last: "sensor.monthly_gas_cost_last_period",
  cost_fixed_last: "sensor.monthly_energy_fixed_cost_last_period",
  cost_fixed_day: "sensor.daily_energy_fixed_cost",
  import_month: "sensor.monthly_power",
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
  { entity: "sensor.shelly_bathroom_power", name: "Badkamer", icon: "mdi:shower-head" },
  { entity: "sensor.gas_burner_power", name: "Gasketel", icon: "mdi:fire" },
  { entity: "sensor.heat_pump_boiler_power", name: "Warmtepompboiler", icon: "mdi:water-boiler" },
  { entity: "sensor.shelly_kerstboom_power", name: "Kerstboom", icon: "mdi:pine-tree" },
];

/* energy meters behind "where the electricity went"; `car` counts every charge the car reports */
const HISTORY_DEVICES = [
  { stat: "sensor.bizzylectric_energy_added", name: "Auto", icon: "mdi:car-electric", car: true },
  { stat: "sensor.heat_pump_boiler_consumption", name: "Warmtepompboiler", icon: "mdi:water-boiler" },
  { stat: "sensor.gas_burner_consumption", name: "Gasketel (pomp, sturing)", icon: "mdi:fire" },
  { stat: "sensor.washing_machine_energy", name: "Wasmachine", icon: "mdi:washing-machine" },
  { stat: "sensor.shelly_bathroom_energy", name: "Badkamer", icon: "mdi:shower-head" },
  { stat: "sensor.espresso_machine_energy", name: "Espresso", icon: "mdi:coffee-maker-outline" },
  { stat: "sensor.shelly_kerstboom_energy", name: "Kerstboom", icon: "mdi:pine-tree" },
];

/* ---------- shared helpers ---------- */

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const bad = (st) => !st || st.state === "unavailable" || st.state === "unknown";
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const uniq = (a) => [...new Set(a.filter(Boolean))];

/* the cards speak Dutch with Belgian number and date formats, whatever language Home Assistant itself uses */
const LOCALE = "nl-BE";
function lang() { return LOCALE; }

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

/* € with cents below 100, whole euros above */
const eur = (hass, v) => euro(hass, v, Math.abs(v) < 100 ? 2 : 0);
const kwh = (hass, v) => `${fmt(hass, v, Math.abs(v) < 10 ? 1 : 0)} kWh`;
const m3 = (hass, v) => `${fmt(hass, v, Math.abs(v) < 10 ? 1 : 0)} m³`;
const cap = (t) => String(t).replace(/^./, (c) => c.toUpperCase());
const pct = (v) => (Number.isFinite(v) ? `${Math.round(v * 100)} %` : "—");
/* a relative change in words: "12 % meer", "35 % minder", "3,4× zoveel" from doubling on */
const moreLess = (hass, r) => (r >= 1 ? `${fmt(hass, r + 1, 1)}× zoveel` : `${Math.round(Math.abs(r) * 100)} % ${r > 0 ? "meer" : "minder"}`);

function dateText(hass, d, opts) { return new Intl.DateTimeFormat(lang(hass), opts).format(d); }

/* supplier lookup shared by both cards: { power: { _capacity_cost: "sensor.frank_..." }, ... } */
function findSuppliers(hass) {
  const ids = Object.keys(hass.states).filter((id) => id.startsWith("sensor."));
  const out = {};
  for (const [kind, { marker, keys }] of Object.entries(SUPPLIERS)) {
    const m = ids.find((id) => id.endsWith(marker) && !bad(hass.states[id]));
    const prefix = m ? m.slice(0, -marker.length) : null;
    out[kind] = Object.fromEntries(keys.map((k) => [k, prefix && hass.states[prefix + k] ? prefix + k : null]));
  }
  return out;
}

function stateNum(hass, id, attr) {
  const st = id && hass.states[id];
  if (!st || (!attr && bad(st))) return NaN;
  const raw = attr ? st.attributes[attr] : st.state;
  return raw === null || raw === undefined || raw === "" ? NaN : Number(raw);
}

/* dash animation: faster with more power, 0.5 s at 5 kW, 4 s near nothing */
const speed = (w) => `${clamp(4 - (Math.abs(w) / 5000) * 3.5, 0.5, 4).toFixed(2)}s`;
const ACTIVE = 25; // W below which a flow counts as idle

const BASE_STYLE = `
  :host {
    --ep-sun: #f0b453;
    --ep-grid: #6ea8e0;
    --ep-home: #5fb88a;
    --ep-car: #a98be0;
    --ep-gas: #e8795a;
    --ep-alert: var(--error-color, #db4437);
    --ep-good: var(--success-color, #43a047);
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
  * { box-sizing: border-box; }
  button {
    font: inherit; color: inherit; border: 0; background: none; padding: 0; margin: 0;
    cursor: pointer; text-align: left;
  }
  button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  ha-icon { --mdc-icon-size: 20px; display: inline-flex; }
  .num { font-variant-numeric: tabular-nums; }
  small { color: var(--ep-muted); font-size: 0.85em; }
  b { font-weight: 600; }
  .card {
    background: var(--ep-surface);
    border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--ep-line));
    border-radius: var(--ep-radius);
    padding: 18px; min-width: 0;
  }
  .title { display: flex; align-items: center; gap: 8px; font-size: 17px; font-weight: 500; margin: 0 0 4px; }
  .title ha-icon { color: var(--ep-muted); --mdc-icon-size: 20px; }
  .title .aside { margin-left: auto; font-size: 14px; font-weight: 400; color: var(--ep-muted); }
  .explain { margin: 0 0 12px; font-size: 14px; line-height: 1.5; color: var(--ep-muted); }

  .rows { display: grid; gap: 2px; }
  .r {
    display: flex; align-items: baseline; justify-content: space-between; gap: 10px;
    padding: 8px 8px; margin: 0 -8px; border-radius: 8px; font-size: 15px; width: calc(100% + 16px);
  }
  button.r:hover { background: var(--ep-quiet); }
  .r .k { color: var(--ep-muted); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .r .v { font-weight: 500; white-space: nowrap; }
  .r.total { border-top: 1px solid var(--ep-line); margin-top: 4px; padding-top: 10px; border-radius: 0 0 8px 8px; }
  .r.total .k { color: var(--ep-text); }
  .note { margin-top: 12px; font-size: 14.5px; line-height: 1.5; }
`;

/* ======================================================================= */
/*  energy-panel-card: right now                                           */
/* ======================================================================= */

const PANEL_STYLE = `
  :host([mode="export"]) { --ep-accent: var(--ep-sun); }
  :host([mode="solar"]) { --ep-accent: var(--ep-home); }
  :host([mode="peak"]) { --ep-accent: var(--ep-alert); }

  .wrap { display: grid; gap: 12px; grid-template-columns: repeat(3, minmax(0, 1fr)); }

  /* hero: story + flow */
  .hero {
    grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 8px 22px;
    align-items: center; padding: 22px;
    background: linear-gradient(135deg, color-mix(in srgb, var(--ep-accent) 11%, var(--ep-surface)), var(--ep-surface) 62%);
    border-color: color-mix(in srgb, var(--ep-accent) 30%, var(--ep-line));
  }
  .story .eyebrow { font-size: 13px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ep-muted); margin-bottom: 6px; }
  .story .use { line-height: 1; }
  .story .use .v { font-size: 60px; font-weight: 300; letter-spacing: -2px; }
  .story .use .v small { font-size: 22px; font-weight: 400; letter-spacing: 0; margin-left: 3px; }
  .story .use .k { display: block; margin-top: 8px; font-size: 15px; color: var(--ep-muted); }
  .story .now { margin-top: 18px; font-size: 20px; font-weight: 500; display: flex; align-items: center; gap: 8px; }
  .story .now ha-icon { color: var(--ep-accent); --mdc-icon-size: 22px; }
  .story .why { margin-top: 6px; font-size: 15.5px; line-height: 1.5; color: var(--ep-text); opacity: 0.86; }
  .chips { margin-top: 16px; display: flex; flex-wrap: wrap; gap: 8px; }
  .chip {
    display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px; border-radius: 16px;
    background: var(--ep-quiet); font-size: 14px; color: var(--ep-muted);
  }
  .chip:hover { background: var(--ep-quiet-hover); }
  .chip b { color: var(--ep-text); font-weight: 500; }
  .chip ha-icon { --mdc-icon-size: 16px; }

  .pfc { min-width: 0; }
  .pfc > * { display: block; }
  svg.flow { width: 100%; height: auto; display: block; overflow: visible; }
  /* node icon layer: same box as svg.flow, positions in % of its viewBox; ha-icon as flex keeps it off a line box */
  .flowbox { position: relative; }
  .ficons { position: absolute; inset: 0; pointer-events: none; }
  .fi { position: absolute; }
  .fi ha-icon { display: flex; width: 100%; height: 100%; --mdc-icon-size: 100%; }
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

  .up { color: var(--ep-alert); }
  .down { color: var(--ep-good); }

  /* meters */
  .meter { margin: 6px 0 4px; display: block; width: 100%; }
  .meter .head { display: flex; justify-content: space-between; gap: 8px; font-size: 14.5px; color: var(--ep-muted); margin-bottom: 8px; }
  .meter .head b { color: var(--ep-text); font-weight: 600; font-size: 17px; }
  .mtrack { position: relative; height: 12px; border-radius: 6px; background: color-mix(in srgb, var(--ep-grid) 16%, transparent); }
  .mfill { position: absolute; inset: 0 auto 0 0; border-radius: 6px; background: var(--ep-grid); transition: width 600ms ease; }
  .mfill.warn { background: var(--ep-sun); }
  .mfill.over { background: var(--ep-alert); }
  .mmark { position: absolute; top: -5px; bottom: -5px; width: 2px; margin-left: -1px; background: var(--ep-text); border-radius: 1px; opacity: 0.75; }
  .mlabel { position: absolute; top: 18px; transform: translateX(-50%); font-size: 13px; color: var(--ep-muted); white-space: nowrap; }

  /* devices */
  .dev { display: grid; grid-template-columns: 24px minmax(0, 1fr) auto; align-items: center; gap: 4px 10px;
    padding: 7px 8px; margin: 0 -8px; border-radius: 8px; width: calc(100% + 16px); font-size: 15px; }
  .dev:hover { background: var(--ep-quiet); }
  .dev ha-icon { --mdc-icon-size: 20px; color: var(--ep-muted); }
  .dev.on ha-icon { color: var(--ep-dev, var(--ep-home)); }
  .dev .n { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dev .w { font-weight: 500; font-variant-numeric: tabular-nums; }
  .dev .b { grid-column: 2 / -1; height: 4px; border-radius: 2px; background: var(--ep-quiet); overflow: hidden; }
  .dev .b i { display: block; height: 100%; border-radius: 2px; background: var(--ep-dev, var(--ep-home)); }
  .dev.idle { color: var(--ep-muted); }
  .dev.idle .b { display: none; }
  .dev.car { --ep-dev: var(--ep-car); }
  .dev.rest { --ep-dev: var(--ep-muted); }

  @container (max-width: 980px) {
    .wrap { grid-template-columns: 1fr; }
  }
  @container (max-width: 720px) {
    .hero { grid-template-columns: 1fr; padding: 18px; }
    .story .use .v { font-size: 52px; }
  }
`;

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
    if (!this._sup || !prev || Object.keys(prev.states).length !== Object.keys(hass.states).length) this._sup = findSuppliers(hass);
    if (!prev || this._watched().some((id) => prev.states[id] !== hass.states[id])) this._render();
  }

  get hass() { return this._hass; }

  getCardSize() { return 12; }

  getGridOptions() { return { columns: "full", rows: "auto" }; }

  _watched() {
    const sup = Object.values(this._sup || {}).flatMap((o) => Object.values(o)).filter(Boolean);
    return [...Object.values(this._e), ...this._devices.map((d) => d.entity), ...sup];
  }

  _num(key, attr) { return stateNum(this._hass, this._e[key], attr); }

  _supNum(kind, key, attr) { return stateNum(this._hass, this._sup?.[kind]?.[key], attr); }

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
    const e2 = (v) => euro(h, v, 2);
    const carNote = f.car > ACTIVE ? ` De auto laadt daarvan ${watts(h, f.car)}.` : "";
    switch (mode) {
      case "peak":
        return { icon: "mdi:alert-octagon-outline", now: "Dicht bij de piek van deze maand",
          why: `Het voorbije kwartier was gemiddeld ${watts(h, f.demand)}, tegen een maandpiek van ${watts(h, f.peak)}. Een nieuwe piek verhoogt het capaciteitstarief voor twaalf maanden: wacht even met grote verbruikers.` };
      case "export": {
        const loss = Number.isFinite(f.price) && Number.isFinite(f.inj) ? f.price - f.inj : NaN;
        return { icon: "mdi:transmission-tower-export", now: `${watts(h, f.exp)} gaat naar het net`,
          why: Number.isFinite(loss)
            ? `De zon levert meer dan het huis nodig heeft. Het net betaalt ${e2(f.inj)} per kWh, terugkopen kost ${e2(f.price)}: een goed moment voor de auto, de wasmachine of de boiler.`
            : "De zon dekt het huis en de rest gaat naar het net." };
      }
      case "solar": {
        const share = f.house > 0 ? Math.round((f.sunToHouse / f.house) * 100) : 100;
        return { icon: "mdi:white-balance-sunny", now: `De zon dekt ${share} % daarvan`,
          why: f.imp > ACTIVE
            ? `De andere ${watts(h, f.imp)} komt van het net aan ${e2(f.price)} per kWh.${carNote}`
            : `Er wordt niets gekocht en niets teruggeleverd.${carNote}` };
      }
      default: {
        const left = this._num("forecast_left");
        const sunNote = f.solar > ACTIVE ? `De panelen leveren ${watts(h, f.solar)}, de rest komt van het net. `
          : Number.isFinite(left) && left > 0.5 ? `Vandaag wordt nog ${fmt(h, left, 1)} kWh zon verwacht. ` : "";
        return { icon: "mdi:transmission-tower-import", now: `${watts(h, f.imp)} van het net`,
          why: `${sunNote}Aan ${e2(f.price)} per kWh kost dat ${e2((f.imp / 1000) * fin(f.price))} per uur.${carNote}` };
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
    /* node icons go in an HTML layer over the SVG (.ficons), never in a <foreignObject>: WebKit (Safari, the HA apps)
       paints ha-icon's position: relative ha-svg-icon there without the viewBox scaling, far from its node */
    const VB = [420, 290];
    const pct = (n) => `${Math.round(n * 1e6) / 1e4}%`;
    const icons = [];
    const node = (key, [x, y], r, color, value, label, entity, extra = "") => {
      const s = 22;
      icons.push(`<span class="fi" style="left:${pct((x - s / 2) / VB[0])};top:${pct((y - r + 21 - s / 2) / VB[1])};`
        + `width:${pct(s / VB[0])};height:${pct(s / VB[1])};color:${color}"><ha-icon icon="${esc(key)}"></ha-icon></span>`);
      return `
      <g class="node" data-entity="${esc(entity)}" role="button" aria-label="${esc(label)} ${esc(value)}">
        <circle class="halo" cx="${x}" cy="${y}" r="${r + 9}" fill="${color}"/>
        <circle class="ring" cx="${x}" cy="${y}" r="${r}" stroke="${color}"/>
        <text class="fv" x="${x}" y="${y + 9}">${esc(value)}</text>
        <text class="fk" x="${x}" y="${y + 25}">${esc(label)}</text>${extra}
      </g>`;
    };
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
      ? `<text class="split" x="${P.house[0]}" y="${P.house[1] + 76}">huis ${esc(watts(h, rest))} · auto ${esc(watts(h, f.car))}</text>` : "";
    const svg = `<svg class="flow" viewBox="0 0 ${VB.join(" ")}" role="img" aria-label="Energiestroom">
      ${wire(sunGrid, "var(--ep-sun)", f.exp)}
      ${wire(toHouse(P.sun), "var(--ep-sun)", f.sunToHouse)}
      ${wire(toHouse(P.grid), "var(--ep-grid)", f.imp)}
      ${wire(houseCar, "var(--ep-car)", f.car)}
      <path class="wire" d="${gasHouse}" style="stroke-dasharray:1 7"/>
      ${node("mdi:solar-power-variant", P.sun, 36, "var(--ep-sun)", watts(h, f.solar), "Zon", this._e.solar)}
      ${node(f.exp > ACTIVE ? "mdi:transmission-tower-export" : "mdi:transmission-tower-import", P.grid, 36, "var(--ep-grid)",
        watts(h, f.exp > ACTIVE ? f.exp : f.imp), f.exp > ACTIVE ? "Teruglevering" : "Afname", this._e.grid)}
      ${node("mdi:home-lightning-bolt-outline", P.house, 46, "var(--ep-home)", watts(h, f.house), "Huis", this._e.grid, split)}
      ${node("mdi:car-electric", P.car, 36, "var(--ep-car)", watts(h, f.car), "Auto", this._e.car)}
      ${node("mdi:fire", P.gas, 36, "var(--ep-gas)", `${fmt(h, gasToday, 2)} m³`, "Gas vandaag", this._e.gas_today)}
    </svg>`;
    return `<div class="flowbox">${svg}<div class="ficons" aria-hidden="true">${icons.join("")}</div></div>`;
  }

  /* config for the nested power-flow-card-plus; `flow:` in the card config is merged on top */
  _flowConfig() {
    const e = this._e;
    const c = { sun: "#f0b453", grid: "#6ea8e0", car: "#a98be0" };
    const base = {
      type: "custom:power-flow-card-plus",
      entities: {
        solar: { entity: e.solar, name: "Zon", icon: "mdi:solar-power-variant", color: c.sun, color_icon: true, display_zero_state: true },
        grid: {
          entity: e.grid, name: "Net", icon: "mdi:transmission-tower",
          color: { consumption: c.grid, production: c.sun },
          color_icon: "color_dynamically", color_circle: "color_dynamically", display_state: "one_way_no_zero",
        },
        home: {
          name: "Huis", icon: "mdi:home-lightning-bolt-outline", color_icon: "solar",
          secondary_info: { entity: e.gas_today, unit_of_measurement: "m³", icon: "mdi:fire", decimals: 2, display_zero: true },
        },
        individual: [
          { entity: e.car, name: "Auto", icon: "mdi:car-electric", color: c.car, color_icon: true, color_value: true, display_zero: true, decimals: 1 },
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
    return `
        <div class="eyebrow">Nu</div>
        <button class="use" data-entity="${esc(this._e.grid)}">
          <span class="v">${fmt(h, f.house >= 1000 ? f.house / 1000 : f.house, f.house >= 1000 ? 2 : 0)}<small>${f.house >= 1000 ? "kW" : "W"}</small></span>
          <span class="k">verbruik in huis, auto inbegrepen</span>
        </button>
        <div class="now"><ha-icon icon="${s.icon}"></ha-icon>${esc(s.now)}</div>
        <div class="why">${esc(s.why)}</div>
        <div class="chips">
          ${chip(this._e.price, "mdi:flash", "Kopen", `${euro(h, f.price, 3)}/kWh`)}
          ${chip(this._e.price_injection, "mdi:solar-power", "Terugleveren", `${euro(h, f.inj, 3)}/kWh`)}
          ${chip(this._e.price_gas, "mdi:fire", "Gas", `${euro(h, this._num("price_gas"), 2)}/m³`)}
        </div>`;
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
    const headroom = peak - demand;
    const month = dateText(h, new Date(), { month: "long" });
    const note = headroom > 0
      ? `Nog <b>${esc(watts(h, headroom))}</b> ruimte in dit kwartier voor de piek van ${esc(month)} stijgt.`
      : `Dit kwartier zet een nieuwe piek voor ${esc(month)}.`;
    const rows = [];
    if (Number.isFinite(billed) && billed > 0) rows.push(`<button class="r" data-entity="${esc(this._sup.power._capacity_cost)}">
      <span class="k">Aangerekende piek <small>gemiddelde van 12 maanden</small></span><span class="v num">${watts(h, billed)}</span></button>`);
    if (Number.isFinite(capCost)) rows.push(`<button class="r" data-entity="${esc(this._sup.power._capacity_cost)}">
      <span class="k">Capaciteitstarief</span><span class="v num">${euro(h, capCost)}<small> per maand</small></span></button>`);
    return `<section class="card">
      <h3 class="title"><ha-icon icon="mdi:speedometer"></ha-icon>Capaciteitspiek</h3>
      <p class="explain">Fluvius rekent de hoogste kwartierpiek van elke maand aan. Het gemiddelde van de laatste 12 maanden
        bepaalt het capaciteitstarief: grote verbruikers (auto, oven, boiler) spreiden houdt de factuur laag.</p>
      <button class="meter" data-entity="${esc(this._e.demand)}">
        <div class="head"><span>Gemiddelde van het voorbije kwartier</span><b class="num">${watts(h, demand)}</b></div>
        <div class="mtrack"><div class="mfill ${cls}" style="width:${clamp((demand / scale) * 100, 0, 100)}%"></div>
          <div class="mmark" style="left:${clamp((peak / scale) * 100, 0, 100)}%"></div>
          <span class="mlabel num" style="left:${clamp((peak / scale) * 100, 12, 88)}%">piek ${esc(month)} ${esc(watts(h, peak))}</span></div>
      </button>
      <div class="note" style="margin-top:30px">${note}</div>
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
    const now = new Date();
    const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const elapsed = (now.getDate() - 1 + (now.getHours() * 60 + now.getMinutes()) / 1440) / days;
    const pace = elapsed >= 0.1 ? month / elapsed : NaN; // a forecast from about the fourth day on
    const lastName = dateText(h, new Date(now.getFullYear(), now.getMonth() - 1, 1), { month: "long" });
    const row = (k, v, entity, cls = "") => `<button class="r ${cls}" data-entity="${esc(entity)}"><span class="k">${k}</span><span class="v num">${v}</span></button>`;
    const yearP = this._supNum("power", "_current_year_cost");
    const yearG = this._supNum("gas", "_current_year_cost");
    const yearW = this._supNum("water", "_current_year_cost");
    const projP = this._supNum("power", "_projected_year_end_cost");
    const projG = this._supNum("gas", "_projected_year_end_cost");
    const projW = this._supNum("water", "_projected_annual_cost");
    const year = fin(yearP) + fin(yearG) + fin(yearW);
    const proj = fin(projP, yearP) + fin(projG, yearG) + fin(projW, yearW);
    let note;
    if (Number.isFinite(pace) && last > 0) {
      const diff = pace - last;
      note = Math.abs(diff) < last * 0.05
        ? `Op koers voor ongeveer <b>${euro(h, pace, 0)}</b>, ongeveer evenveel als ${esc(lastName)}.`
        : `Op koers voor ongeveer <b>${euro(h, pace, 0)}</b>: <b class="${diff > 0 ? "up" : "down"}">${euro(h, Math.abs(diff), 0)} ${diff > 0 ? "meer" : "minder"}</b> dan ${esc(lastName)}.`;
    } else if (last > 0) {
      note = `Te vroeg in de maand voor een prognose. ${esc(cap(lastName))} kwam op <b>${euro(h, last, 0)}</b>.`;
    } else note = "";
    return `<section class="card">
      <h3 class="title"><ha-icon icon="mdi:cash-multiple"></ha-icon>Factuur deze maand</h3>
      <p class="explain">Wat deze maand tot nu toe kost. Vaste kosten zijn de abonnementen van leverancier en netbeheerder.</p>
      <div class="rows">
        ${row(`Stroom <small>${fmt(h, this._num("import_month"), 0)} kWh gekocht</small>`, euro(h, p), this._e.cost_power_month)}
        ${row(`Gas <small>${fmt(h, this._num("gas_month"), 0)} m³</small>`, euro(h, g), this._e.cost_gas_month)}
        ${row("Vaste kosten", euro(h, x), this._e.cost_fixed_month)}
        ${row("Tot nu toe", euro(h, month), this._e.cost_power_month, "total")}
      </div>
      ${note ? `<div class="note">${note}</div>` : ""}
      <div class="rows" style="margin-top:10px">
        ${row(`${esc(cap(lastName))} <small>hele maand</small>`, euro(h, last, 0), this._e.cost_power_last)}
        ${row(`Dit jaar <small>energie + water</small>`, euro(h, year, 0), this._sup.power._current_year_cost || this._e.cost_power_month)}
        ${row(`Prognose jaareinde <small>schatting leverancier</small>`, euro(h, proj, 0), this._sup.power._projected_year_end_cost || this._e.cost_power_month)}
      </div>
    </section>`;
  }

  _devicesCard(f) {
    const h = this._hass;
    const list = this._devices.map((d) => ({ ...d, w: stateNum(h, d.entity) }));
    list.push({ entity: this._e.car, name: "Auto", icon: "mdi:car-electric", w: f.car, cls: "car" });
    const known = list.reduce((s, d) => s + Math.max(fin(d.w), 0), 0);
    const rest = f.house - known;
    if (rest > ACTIVE) list.push({ entity: this._e.grid, name: "Rest van het huis", icon: "mdi:home-outline", w: rest, cls: "rest" });
    list.sort((a, b) => fin(b.w, -1) - fin(a.w, -1));
    const max = Math.max(...list.map((d) => fin(d.w)), 1);
    const rows = list.map((d) => {
      const on = fin(d.w) > 3;
      return `<button class="dev ${d.cls || ""} ${on ? "on" : "idle"}" data-entity="${esc(d.entity)}">
        <ha-icon icon="${esc(d.icon || "mdi:power-plug-outline")}"></ha-icon><span class="n">${esc(d.name)}</span>
        <span class="w">${on ? watts(h, d.w) : "uit"}</span>
        <span class="b"><i style="width:${clamp((fin(d.w) / max) * 100, 0, 100)}%"></i></span></button>`;
    }).join("");
    return `<section class="card">
      <h3 class="title"><ha-icon icon="mdi:power-plug-outline"></ha-icon>Nu in gebruik</h3>
      <p class="explain">Gemeten stopcontacten en de auto. "Rest van het huis" is al de rest: verlichting, koelkast, koken, stand-by.</p>
      <div class="rows">${rows}</div>
    </section>`;
  }

  _render() {
    if (!this._hass) return;
    if (!this._sup) this._sup = findSuppliers(this._hass);
    const f = this._facts();
    const mode = this._mode(f);
    this.setAttribute("mode", mode);
    const rest = `${this._peak(f)}${this._money()}${this._devicesCard(f)}`;
    if (!this._built) {
      /* skeleton once; later renders patch story and the lower cards so the flow card stays mounted */
      this.shadowRoot.innerHTML = `<style>${BASE_STYLE}${PANEL_STYLE}</style>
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

/* ======================================================================= */
/*  energy-history-card: fixed periods                                     */
/* ======================================================================= */

const PERIODS = [
  { key: "today", tab: "Vandaag", title: "Vandaag", lead: "Vandaag tot nu", prev: "gisteren op hetzelfde uur", vs: "gisteren" },
  { key: "yesterday", tab: "Gisteren", title: "Gisteren", lead: "Gisteren", prev: "de dag ervoor", vs: "de dag ervoor" },
  { key: "week", tab: "7 dagen", title: "Laatste 7 dagen", lead: "De laatste 7 dagen", prev: "de 7 dagen ervoor", vs: "vorige 7 dagen" },
  { key: "month", tab: "30 dagen", title: "Laatste 30 dagen", lead: "De laatste 30 dagen", prev: "de 30 dagen ervoor", vs: "vorige 30 dagen" },
  { key: "year", tab: "12 maanden", title: "Laatste 12 maanden", lead: "De laatste 12 maanden", prev: "de 12 maanden ervoor", vs: "vorige 12 maanden" },
];

const HOUR = 36e5;
const DAY = 864e5;
const STORE_KEY = "energy-history-period";
/* costs before this used hand-typed tariffs (about 18 % low), see docs/energy-prices.md */
const LIVE_PRICES_SINCE = new Date(2026, 10, 27).getTime();

function startOfDay(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function addMonths(d, n) { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; }
function startOfHour(t) { const x = new Date(t); x.setMinutes(0, 0, 0); return x.getTime(); }
const stamp = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const toMs = (v) => (typeof v === "number" ? v : Date.parse(v));

/* the current window [start, end) and the equally long window before it [prev, start) */
function periodWindow(key, now) {
  const d0 = startOfDay(now);
  switch (key) {
    case "today": return { start: d0, end: addDays(d0, 1), prev: addDays(d0, -1), unit: "hour" };
    case "yesterday": return { start: addDays(d0, -1), end: d0, prev: addDays(d0, -2), unit: "hour" };
    case "week": return { start: addDays(d0, -7), end: d0, prev: addDays(d0, -14), unit: "day" };
    case "month": return { start: addDays(d0, -30), end: d0, prev: addDays(d0, -60), unit: "day" };
    default: {
      const m0 = new Date(d0);
      m0.setDate(1);
      return { start: addMonths(m0, -12), end: m0, prev: addMonths(m0, -24), unit: "month" };
    }
  }
}

function bucketStarts(from, to, unit) {
  const out = [];
  for (let t = new Date(from); t < to; ) {
    out.push(t.getTime());
    t = unit === "hour" ? new Date(t.getTime() + HOUR) : unit === "day" ? addDays(t, 1) : addMonths(t, 1);
  }
  return out;
}

/* 0 / step / 2·step … with step from 1, 2, 2.5, 5 × 10^n */
function niceStep(max) {
  if (!(max > 0)) return 1;
  const raw = max / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw);
}

const HISTORY_STYLE = `
  :host {
    --eh-sun: #c5841c;
    --eh-buy: #3f7fc4;
    --eh-sold: #1d9b78;
    --eh-gas: #c9552c;
  }
  :host([dark]) {
    --eh-sun: #c4851c;
    --eh-buy: #4a8bd0;
    --eh-sold: #36a372;
    --eh-gas: #d9683f;
  }
  .card { padding: 20px 22px 18px; }
  .hhead { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 20px; }
  .hhead h2 { margin: 0; font-size: 22px; font-weight: 500; letter-spacing: -0.2px; }
  .hhead .range { display: block; margin-top: 2px; font-size: 14px; color: var(--ep-muted); }
  .tabs { display: flex; gap: 2px; padding: 3px; border-radius: 12px; background: var(--ep-quiet); overflow-x: auto; max-width: 100%; }
  .tabs button { flex: none; padding: 8px 14px; border-radius: 9px; font-size: 14.5px; color: var(--ep-muted); white-space: nowrap; }
  .tabs button:hover { color: var(--ep-text); }
  .tabs button[aria-selected="true"] { background: var(--ep-surface); color: var(--ep-text); font-weight: 500;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.18); }

  .body { transition: opacity 200ms ease; }
  .body.loading { opacity: 0.5; pointer-events: none; }
  .lead { margin: 18px 0 16px; font-size: 19px; line-height: 1.45; max-width: 60em; }
  .lead b { font-weight: 600; }
  .err { margin: 18px 0; font-size: 15px; color: var(--ep-alert); }

  .kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
  .kpi { padding: 14px; border-radius: 12px; background: var(--ep-quiet); min-width: 0; }
  .kpi .k { display: flex; align-items: center; gap: 6px; font-size: 14px; color: var(--ep-muted); }
  .kpi .k i { width: 10px; height: 10px; border-radius: 3px; flex: none; }
  .kpi .v { margin-top: 6px; font-size: 28px; font-weight: 500; letter-spacing: -0.5px; line-height: 1.1; }
  .kpi .v small { font-size: 15px; font-weight: 400; letter-spacing: 0; }
  .kpi .s { margin-top: 6px; font-size: 13.5px; line-height: 1.4; color: var(--ep-muted); }
  .delta { display: inline-flex; align-items: center; gap: 2px; margin-top: 6px; font-size: 13.5px; color: var(--ep-muted); }
  .delta b { color: var(--ep-text); font-weight: 500; }
  .delta ha-icon { --mdc-icon-size: 16px; }
  .delta.good ha-icon { color: var(--ep-good); }
  .delta.bad ha-icon { color: var(--ep-alert); }

  .chartbox { margin-top: 22px; }
  .chead { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; }
  .chead h3 { margin: 0; font-size: 17px; font-weight: 500; }
  .chead h3 small { font-weight: 400; margin-left: 4px; }
  .seg { display: flex; gap: 2px; padding: 3px; border-radius: 10px; background: var(--ep-quiet); }
  .seg button { padding: 6px 12px; border-radius: 7px; font-size: 13.5px; color: var(--ep-muted); }
  .seg button[aria-pressed="true"] { background: var(--ep-surface); color: var(--ep-text); font-weight: 500; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.18); }
  .legend { display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 10px 0 8px; font-size: 14px; color: var(--ep-muted); }
  .legend span { display: inline-flex; align-items: center; gap: 7px; }
  .legend i { width: 12px; height: 12px; border-radius: 3px; }
  .c-sun { background: var(--eh-sun); }
  .c-buy { background: var(--eh-buy); }
  .c-sold { background: var(--eh-sold); }
  .c-gas { background: var(--eh-gas); }
  .legend .pnow { margin-left: auto; }
  .legend .pnow b { color: var(--ep-text); font-weight: 500; }
  .legend i.lk { width: 18px; height: 0; border-radius: 0; background: none; border-top: 3px dotted var(--pc); }
  .pyax { position: relative; height: 64px; margin-top: 14px; }
  .pyax span { position: absolute; right: 8px; font-size: 12px; color: var(--ep-muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .pyax .hi { top: 0; transform: translateY(-50%); }
  .pyax .lo { bottom: 0; transform: translateY(50%); }
  .pstrip { position: relative; height: 64px; margin-top: 14px; border-top: 1px solid var(--ep-line); border-bottom: 1px solid var(--ep-line); }
  .pstrip svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .pstrip polyline { fill: none; stroke: var(--pc); stroke-width: 2.5; stroke-linecap: round; stroke-dasharray: 0.1 7; }
  .pdot { position: absolute; width: 9px; height: 9px; margin: -4.5px 0 0 -4.5px; border-radius: 50%; background: var(--pc); box-shadow: 0 0 0 2px var(--ep-surface); }
  .pdot.est { background: var(--ep-surface); border: 2px solid var(--pc); }
  .pnote { grid-column: 2; margin-top: 8px; font-size: 13px; line-height: 1.4; color: var(--ep-muted); }

  .chart { display: grid; grid-template-columns: 44px minmax(0, 1fr); }
  .yax { position: relative; height: 220px; }
  .yax span { position: absolute; right: 8px; transform: translateY(50%); font-size: 12px; color: var(--ep-muted);
    font-variant-numeric: tabular-nums; white-space: nowrap; }
  .plot { position: relative; height: 220px; }
  .gl { position: absolute; left: 0; right: 0; height: 1px; background: var(--ep-line); }
  .gl.zero { background: color-mix(in srgb, var(--ep-text) 35%, transparent); }
  .cols { position: absolute; inset: 0; display: grid; }
  .col { position: relative; height: 100%; border-radius: 6px; }
  .col::before { content: ""; position: absolute; inset: 0 1px; border-radius: 6px; background: transparent; }
  .col:hover::before, .col.sel::before { background: var(--ep-quiet); }
  .stk { position: absolute; left: 50%; transform: translateX(-50%); width: min(24px, 70%); display: flex; gap: 2px; }
  .stk.up { bottom: calc(var(--zero) + 1px); flex-direction: column-reverse; }
  .stk.dn { top: calc(100% - var(--zero) + 1px); flex-direction: column; }
  .stk i { display: block; flex: 1 1 0; min-height: 0; }
  .stk.up i:last-child { border-radius: 4px 4px 0 0; }
  .stk.dn i:last-child { border-radius: 0 0 4px 4px; }
  .col:hover .stk, .col.sel .stk { filter: brightness(1.12) saturate(1.05); }
  .col.future { pointer-events: none; }
  .xax { grid-column: 2; display: grid; margin-top: 6px; height: 18px; }
  .xax span { font-size: 12px; color: var(--ep-muted); text-align: center; white-space: nowrap; overflow: visible;
    display: flex; justify-content: center; font-variant-numeric: tabular-nums; }
  .empty { padding: 50px 0; text-align: center; color: var(--ep-muted); font-size: 15px; }
  .detail { margin-top: 12px; min-height: 46px; padding: 11px 14px; border-radius: 10px; background: var(--ep-quiet);
    font-size: 14.5px; line-height: 1.5; color: var(--ep-muted); }
  .detail b { color: var(--ep-text); font-weight: 600; }
  .detail .when { color: var(--ep-text); font-weight: 600; margin-right: 6px; }

  .cols2 { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 24px; margin-top: 24px; }
  .cols2 h3 { margin: 0 0 10px; font-size: 17px; font-weight: 500; }
  .ins { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
  .ins li { display: grid; grid-template-columns: 28px minmax(0, 1fr); gap: 10px; font-size: 15.5px; line-height: 1.5; }
  .ins .ic { width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center; background: var(--ep-quiet); }
  .ins .ic ha-icon { --mdc-icon-size: 17px; color: var(--ep-muted); }

  .where .wrow { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; align-items: center; gap: 3px 10px; padding: 6px 0; font-size: 15px; }
  .where ha-icon { --mdc-icon-size: 19px; color: var(--ep-muted); }
  .where .n { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .where .v { font-weight: 500; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .where .v small { font-weight: 400; margin-left: 6px; }
  .where .b { grid-column: 2 / -1; height: 6px; border-radius: 3px; background: var(--ep-quiet); overflow: hidden; }
  .where .b i { display: block; height: 100%; border-radius: 3px; background: color-mix(in srgb, var(--ep-text) 45%, transparent); }
  .where .foot { margin-top: 8px; font-size: 13.5px; line-height: 1.45; color: var(--ep-muted); }

  details.how { margin-top: 22px; border-top: 1px solid var(--ep-line); padding-top: 12px; }
  details.how summary { cursor: pointer; font-size: 15px; color: var(--ep-muted); list-style: none; display: flex; align-items: center; gap: 6px; }
  details.how summary::-webkit-details-marker { display: none; }
  details.how summary ha-icon { --mdc-icon-size: 18px; transition: transform 150ms ease; }
  details.how[open] summary ha-icon { transform: rotate(90deg); }
  details.how dl { margin: 12px 0 0; display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 8px 18px; font-size: 14.5px; line-height: 1.5; }
  details.how dt { font-weight: 500; }
  details.how dd { margin: 0; color: var(--ep-muted); }

  @container (max-width: 900px) {
    .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .cols2 { grid-template-columns: 1fr; }
  }
  @container (max-width: 520px) {
    .card { padding: 16px; }
    .lead { font-size: 17px; }
    .kpi .v { font-size: 24px; }
    .xax .odd { visibility: hidden; }
    .hhead > div:first-child { width: 100%; }
    .tabs { width: 100%; }
    .tabs button { flex: 1 1 auto; padding: 8px 4px; font-size: 13.5px; text-align: center; }
    details.how dl { grid-template-columns: 1fr; gap: 2px; }
    details.how dd { margin-bottom: 8px; }
  }
`;

class EnergyHistoryCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._cache = {};
    this._mode = "elec";
    this._sel = null;
    let saved = null;
    try { saved = localStorage.getItem(STORE_KEY); } catch (e) { /* storage blocked */ }
    this._period = PERIODS.some((p) => p.key === saved) ? saved : "today";
    const root = this.shadowRoot;
    const pick = (ev, test) => ev.composedPath().find((n) => n instanceof HTMLElement && test(n));
    root.addEventListener("click", (ev) => {
      const el = pick(ev, (n) => n.dataset.period || n.dataset.mode || n.dataset.i !== undefined);
      if (!el) return;
      if (el.dataset.period) this._setPeriod(el.dataset.period);
      else if (el.dataset.mode) { this._mode = el.dataset.mode; this._sel = null; this._render(); }
      else this._select(Number(el.dataset.i));
    });
    const hover = (ev) => { const el = pick(ev, (n) => n.classList.contains("col")); if (el) this._select(Number(el.dataset.i)); };
    root.addEventListener("pointerover", hover);
    root.addEventListener("focusin", hover);
  }

  setConfig(config) {
    this._config = config || {};
    this._devices = this._config.devices || HISTORY_DEVICES;
    this._sources = null;
    this._cache = {};
    if (this._hass) this._load();
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    this.toggleAttribute("dark", !!hass.themes?.darkMode);
    if (!this._config) return;
    const today = stamp(new Date());
    if (first || today !== this._stamp) {
      this._stamp = today;
      this._cache = {};
      this._load();
    }
  }

  get hass() { return this._hass; }

  connectedCallback() {
    clearInterval(this._timer);
    /* today keeps filling up: refetch it every five minutes while it is on screen */
    this._timer = setInterval(() => {
      if (this._period !== "today" || document.hidden) return;
      delete this._cache.today;
      this._load();
    }, 5 * 60e3);
  }

  disconnectedCallback() { clearInterval(this._timer); clearTimeout(this._retry); }

  getCardSize() { return 16; }

  getGridOptions() { return { columns: "full", rows: "auto" }; }

  _setPeriod(key) {
    if (key === this._period) return;
    this._period = key;
    this._sel = null;
    try { localStorage.setItem(STORE_KEY, key); } catch (e) { /* storage blocked */ }
    this._load();
  }

  /* statistic ids from the Energy dashboard settings, so a change there needs no edit here */
  async _loadSources() {
    const h = this._hass;
    const over = this._config.sources || {};
    let prefs = null;
    let info = {};
    try { prefs = await h.callWS({ type: "energy/get_prefs" }); } catch (e) { /* not configured */ }
    try { info = await h.callWS({ type: "energy/info" }); } catch (e) { /* older core */ }
    const costOf = (stat, explicit, suffix) => explicit || info?.cost_sensors?.[stat] || (h.states[stat + suffix] ? stat + suffix : null);
    const s = { imp: [], exp: [], sol: [], gas: [], imp_cost: [], exp_credit: [], gas_cost: [] };
    for (const src of prefs?.energy_sources || []) {
      if (src.type === "grid") {
        const from = src.flow_from || (src.stat_energy_from ? [src] : []);
        const to = src.flow_to || (src.stat_energy_to ? [{ stat_energy_to: src.stat_energy_to, stat_compensation: src.stat_compensation }] : []);
        for (const f of from) { s.imp.push(f.stat_energy_from); s.imp_cost.push(costOf(f.stat_energy_from, f.stat_cost, "_cost")); }
        for (const t of to) { s.exp.push(t.stat_energy_to); s.exp_credit.push(costOf(t.stat_energy_to, t.stat_compensation, "_compensation")); }
      } else if (src.type === "solar") {
        s.sol.push(src.stat_energy_from);
      } else if (src.type === "gas") {
        s.gas.push(src.stat_energy_from);
        s.gas_cost.push(costOf(src.stat_energy_from, src.stat_cost, "_cost"));
      }
    }
    for (const k of Object.keys(s)) s[k] = uniq(Array.isArray(over[k]) ? over[k] : s[k]);
    s.temp = over.temperature === undefined ? "sensor.outside_temperature" : over.temperature;
    return s;
  }

  async _load() {
    const key = this._period;
    if (!this._hass || !this._config) return;
    if (this._cache[key]) { this._render(); return; }
    this._loading = key;
    this._render();
    try {
      if (!this._sources) {
        /* not cached until it worked: while Core is still starting, the energy commands do not exist yet */
        const src = await this._loadSources();
        if (!src.imp.length) throw new Error("geen netmeter in de instellingen van het Energie-dashboard (Home Assistant start misschien nog op).");
        this._sources = src;
      }
      this._cache[key] = await this._fetch(key);
      this._error = null;
    } catch (err) {
      console.warn("energy-history: could not load statistics", err);
      this._error = err?.message || String(err);
      clearTimeout(this._retry);
      this._retry = setTimeout(() => this._load(), 30e3);
    }
    if (this._loading === key) this._loading = null;
    if (this._period === key) this._render();
  }

  async _fetch(key) {
    const h = this._hass;
    const s = this._sources;
    const now = new Date();
    const w = periodWindow(key, now);
    const meters = uniq([...s.imp, ...s.exp, ...s.sol, ...s.gas, ...s.imp_cost, ...s.exp_credit, ...s.gas_cost,
      ...this._devices.map((d) => d.stat)]);
    const ids = uniq([...meters, s.temp]);
    const ws = (from, to, period, types = ["change", "mean"], list = ids) => h.callWS({
      type: "recorder/statistics_during_period", start_time: from.toISOString(), end_time: to.toISOString(),
      statistic_ids: list, period, types, units: { energy: "kWh", volume: "m³" },
    });
    const rows = {};
    const put = (res, bucket = (t) => t) => {
      for (const [id, list] of Object.entries(res || {})) {
        const m = rows[id] || (rows[id] = new Map());
        for (const r of list) {
          const t = bucket(toMs(r.start));
          const cur = m.get(t);
          m.set(t, cur
            ? { change: fin(cur.change) + fin(r.change), mean: (fin(cur.mean) * cur.n + fin(r.mean)) / (cur.n + 1), n: cur.n + 1 }
            : { change: r.change, mean: r.mean, n: 1 });
        }
      }
    };
    if (w.unit === "month") {
      /* Core builds month statistics from every hourly row, which takes minutes here for two years of meters.
         The meter sum at each month boundary needs one hourly row per meter instead. */
      const bounds = [...bucketStarts(w.prev, w.end, "month"), w.end.getTime()];
      const sums = await this._sumsAt(meters, bounds);
      const gaps = [];
      for (const id of meters) {
        const m = (rows[id] = new Map());
        for (let k = 0; k + 1 < bounds.length; k += 1) {
          const a = sums[id]?.get(bounds[k]);
          const b = sums[id]?.get(bounds[k + 1]);
          if (Number.isFinite(a) && Number.isFinite(b)) m.set(bounds[k], { change: b - a });
          else gaps.push([id, bounds[k], bounds[k + 1]]);
        }
      }
      /* a meter silent for over a week before a boundary (the cost statistics skip summer months): let Core
         compute that month's change, it handles gaps; a meter without any data there stays empty */
      await Promise.all(gaps.map(async ([id, from, to]) => {
        try {
          const r = await h.callWS({
            type: "recorder/statistic_during_period", statistic_id: id, types: ["change"],
            fixed_period: { start_time: new Date(from).toISOString(), end_time: new Date(to).toISOString() },
            units: { energy: "kWh", volume: "m³" },
          });
          if (Number.isFinite(r?.change)) rows[id].set(from, { change: r.change });
        } catch (e) { /* leave the month empty */ }
      }));
      if (s.temp) {
        const monthOf = (t) => { const d = startOfDay(t); d.setDate(1); return d.getTime(); };
        put(await ws(w.prev, w.end, "day", ["mean"], [s.temp]), monthOf);
      }
    } else {
      put(await ws(w.prev, w.end, w.unit));
    }
    if (key === "today") {
      /* the running hour is not compiled yet: add it from 5-minute statistics, folded into its hour */
      let from = w.start.getTime();
      for (const t of rows[s.imp[0]]?.keys() || []) if (t >= w.start.getTime()) from = Math.max(from, t + HOUR);
      if (from < now.getTime()) {
        const live = await ws(new Date(from), now, "5minute");
        const folded = {};
        for (const [id, list] of Object.entries(live || {})) {
          folded[id] = list.map((r) => ({ start: startOfHour(toMs(r.start)), change: r.change }));
        }
        put(folded);
      }
    }
    const point = (t) => this._point(rows, t);
    return {
      key, w, now,
      cur: bucketStarts(w.start, w.end, w.unit).map(point),
      prev: bucketStarts(w.prev, w.start, w.unit).map(point),
    };
  }

  /* cumulative meter sums at the given instants: the newest hourly row that ends at or before each one */
  async _sumsAt(ids, instants) {
    const h = this._hass;
    const out = Object.fromEntries(ids.map((id) => [id, new Map()]));
    const look = async (t, list, hours) => {
      const res = await h.callWS({
        type: "recorder/statistics_during_period", start_time: new Date(t - hours * HOUR).toISOString(),
        end_time: new Date(t).toISOString(), statistic_ids: list, period: "hour", types: ["sum"],
        units: { energy: "kWh", volume: "m³" },
      });
      for (const [id, list2] of Object.entries(res || {})) {
        const last = list2.reduce((a, r) => (a && toMs(a.start) > toMs(r.start) ? a : r), null);
        if (out[id] && last && Number.isFinite(last.sum)) out[id].set(t, last.sum);
      }
    };
    await Promise.all(instants.map((t) => look(t, ids, 3)));
    /* a meter that was offline just before a boundary: look further back, its sum has not moved since */
    const missing = instants.map((t) => [t, ids.filter((id) => !out[id].has(t))]).filter(([, list]) => list.length);
    await Promise.all(missing.map(([t, list]) => look(t, list, 24 * 7)));
    return out;
  }

  _point(rows, t) {
    const s = this._sources;
    const ch = (id) => { const r = rows[id]?.get(t); return r && Number.isFinite(r.change) ? Math.max(r.change, 0) : 0; };
    const sum = (list) => list.reduce((a, id) => a + ch(id), 0);
    const imp = sum(s.imp);
    const exp = sum(s.exp);
    const sol = sum(s.sol);
    const self = Math.max(sol - exp, 0); // solar used at home; the inverter reports later than the P1 meter
    const dev = Object.fromEntries(this._devices.map((d) => [d.stat, ch(d.stat)]));
    const temp = rows[s.temp]?.get(t)?.mean;
    return {
      t, imp, exp, sol, self, use: imp + self, gas: sum(s.gas),
      cImp: sum(s.imp_cost), cExp: sum(s.exp_credit), cGas: sum(s.gas_cost), dev,
      temp: Number.isFinite(temp) ? temp : NaN,
      any: s.imp.some((id) => rows[id]?.has(t)),
    };
  }

  /* totals over a list of points; `days` × `perDay` are the fixed fees */
  _totals(pts, days, perDay) {
    const T = { imp: 0, exp: 0, sol: 0, self: 0, use: 0, gas: 0, cImp: 0, cExp: 0, cGas: 0, dev: {}, n: pts.length, covered: 0 };
    let tSum = 0;
    let tN = 0;
    for (const p of pts) {
      for (const k of ["imp", "exp", "sol", "self", "use", "gas", "cImp", "cExp", "cGas"]) T[k] += p[k];
      for (const [id, v] of Object.entries(p.dev)) T.dev[id] = (T.dev[id] || 0) + v;
      if (p.any) T.covered += 1;
      if (Number.isFinite(p.temp)) { tSum += p.temp; tN += 1; }
    }
    /* only when the thermometer covers most of the period (its statistics start in November 2026) */
    T.temp = tN && tN >= 0.8 * Math.max(T.covered, 1) ? tSum / tN : NaN;
    T.fixed = days * perDay;
    T.cost = T.cImp - T.cExp + T.cGas + T.fixed;
    T.suff = T.use > 0.05 ? T.self / T.use : NaN;
    return T;
  }

  /* subscriptions + capacity tariff per day, at today's rates */
  _fixedPerDay() {
    const h = this._hass;
    const fixed = stateNum(h, this._config.fixed_cost_day || DEFAULTS.cost_fixed_day);
    const sup = findSuppliers(h);
    const cap = stateNum(h, this._config.capacity_cost || sup.power._capacity_cost);
    return fin(fixed) + (Number.isFinite(cap) ? (cap * 12) / 365 : 0);
  }

  _summary(data) {
    const { key, w, now, cur, prev } = data;
    const live = key === "today";
    const days = live ? (now - w.start) / DAY : (w.end - w.start) / DAY;
    const perDay = this._fixedPerDay();
    const T = this._totals(cur, days, perDay);
    /* today is compared with yesterday up to the same full hour */
    const done = live ? cur.filter((p) => p.t + HOUR <= now.getTime()).length : cur.length;
    const cmpDays = live ? done / 24 : days;
    const TC = live ? this._totals(cur.slice(0, done), cmpDays, perDay) : T;
    const P = this._totals(prev.slice(0, done), cmpDays, perDay);
    const ok = done > 0 && P.covered >= done * 0.9 && P.use > 0.1;
    return { T, TC, P, ok, days };
  }

  /* ---------- text ---------- */

  _bucketLabel(t, unit, long = false) {
    const h = this._hass;
    const d = new Date(t);
    if (unit === "hour") {
      const a = d.getHours();
      const pad = (n) => String(n).padStart(2, "0");
      return `${pad(a)}:00–${pad((a + 1) % 24)}:00`;
    }
    if (unit === "day") return dateText(h, d, long ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "short", day: "numeric", month: "short" });
    return dateText(h, d, { month: "long", year: "numeric" });
  }

  _rangeText(data) {
    const h = this._hass;
    const { key, w, now } = data;
    const day = (d) => dateText(h, d, { weekday: "short", day: "numeric", month: "short" });
    if (key === "today") return `${day(w.start)} · tot ${dateText(h, now, { hour: "2-digit", minute: "2-digit" })}`;
    if (key === "yesterday") return dateText(h, w.start, { weekday: "long", day: "numeric", month: "long" });
    if (key === "year") {
      const m = (d) => dateText(h, d, { month: "short", year: "numeric" });
      return `${m(w.start)} – ${m(addMonths(w.end, -1))} · volle maanden`;
    }
    return `${day(w.start)} – ${day(addDays(w.end, -1))} · volle dagen`;
  }

  _lead(per, sm) {
    const h = this._hass;
    const { T, days } = sm;
    const gas = T.gas >= 0.05 ? ` en <b>${m3(h, T.gas)}</b> gas` : "";
    let rate = "";
    if (per.key === "week" || per.key === "month") rate = ` (${eur(h, T.cost / days)} per dag)`;
    if (per.key === "year") rate = ` (${eur(h, T.cost / 12)} per maand)`;
    return `${per.lead} verbruikte het huis <b>${kwh(h, T.use)}</b> stroom${gas}. Alles inbegrepen kostte dat ongeveer <b>${eur(h, T.cost)}</b>${rate}.`;
  }

  _delta(per, cur, prev, ok, { goodUp = false, points = false } = {}) {
    if (!ok || !Number.isFinite(cur) || !Number.isFinite(prev)) return "";
    let d;
    let txt;
    if (points) {
      d = (cur - prev) * 100;
      if (Math.abs(d) < 1) return `<div class="delta">gelijk aan ${esc(per.vs)}</div>`;
      txt = `${Math.round(Math.abs(d))} %-punt`;
    } else {
      if (prev < 0.05) return "";
      d = (cur - prev) / prev;
      if (Math.abs(d) < 0.03) return `<div class="delta">gelijk aan ${esc(per.vs)}</div>`;
      txt = d >= 1 ? `${fmt(this._hass, cur / prev, 1)}×` : `${Math.round(Math.abs(d) * 100)} %`;
    }
    const good = goodUp ? d > 0 : d < 0;
    return `<div class="delta ${good ? "good" : "bad"}"><ha-icon icon="mdi:arrow-${d > 0 ? "up" : "down"}"></ha-icon><b>${txt}</b>&nbsp;t.o.v. ${esc(per.vs)}</div>`;
  }

  _kpis(per, sm) {
    const h = this._hass;
    const { T, TC, P, ok, days } = sm;
    const multi = per.key !== "today" && per.key !== "yesterday";
    const perDay = multi ? `gemiddeld ${kwh(h, T.use / days)} per dag` : `${kwh(h, T.imp)} gekocht, ${kwh(h, T.self)} van de zon`;
    const gasSub = T.gas < 0.05 ? "Geen gas verbruikt" : Number.isFinite(T.temp) ? `${eur(h, T.cGas)} · gemiddeld ${fmt(h, T.temp, 1)} °C buiten` : eur(h, T.cGas);
    const tile = (swatch, label, value, sub, delta) => `<div class="kpi">
        <div class="k">${swatch ? `<i class="${swatch}"></i>` : ""}${label}</div>
        <div class="v">${value}</div>${delta}<div class="s">${sub}</div></div>`;
    const unitSplit = (s) => s.replace(/ (kWh|m³)$/, "<small> $1</small>");
    return `<div class="kpis">
      ${tile("", "Stroomverbruik", unitSplit(kwh(h, T.use)), perDay, this._delta(per, TC.use, P.use, ok))}
      ${tile("c-sun", "Eigen zon", pct(T.suff), `${kwh(h, T.self)} van ${kwh(h, T.use)}`, this._delta(per, TC.suff, P.suff, ok, { goodUp: true, points: true }))}
      ${tile("c-gas", "Gas", unitSplit(m3(h, T.gas)), gasSub, this._delta(per, TC.gas, P.gas, ok))}
      ${tile("", "Totale kosten", eur(h, T.cost), `${eur(h, T.cImp - T.cExp)} stroom · ${eur(h, T.cGas)} gas · ${eur(h, T.fixed)} vast`, this._delta(per, TC.cost, P.cost, ok))}
    </div>`;
  }

  _insights(per, data, sm) {
    const h = this._hass;
    const { T, TC, P, ok } = sm;
    const unit = data.w.unit;
    const out = [];
    const add = (icon, html) => out.push({ icon, html });
    const car = this._devices.find((d) => d.car);
    const carKwh = car ? fin(T.dev[car.stat]) : 0;
    const than = (r) => (r >= 1 ? "als" : "dan");

    /* compared with the period before, with the biggest mover named */
    if (ok && P.use > 0.5) {
      const d = TC.use - P.use;
      const r = d / P.use;
      if (Math.abs(r) < 0.03) {
        add("mdi:equal", `Stroomverbruik ongeveer gelijk aan ${esc(per.prev)} (${kwh(h, P.use)}).`);
      } else {
        let why = "";
        const movers = this._devices.map((dv) => ({ dv, d: fin(TC.dev[dv.stat]) - fin(P.dev[dv.stat]) }))
          .filter((m) => Math.sign(m.d) === Math.sign(d)).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
        const top = movers[0];
        if (top && Math.abs(top.d) >= Math.abs(d) * 0.5 && Math.abs(top.d) >= 0.5) {
          why = `, vooral ${top.dv.car ? "de auto" : `de ${esc(top.dv.name.toLowerCase())}`} (${top.d > 0 ? "+" : "−"}${kwh(h, Math.abs(top.d))})`;
        }
        add(d > 0 ? "mdi:trending-up" : "mdi:trending-down",
          `<b>${moreLess(h, r)}</b> stroom ${than(r)} ${esc(per.prev)}: ${d > 0 ? "+" : "−"}${kwh(h, Math.abs(d))}${why}.`);
      }
    }

    /* the sun */
    if (T.sol < 0.1) {
      add("mdi:weather-cloudy", per.key === "today" && data.now.getHours() < 10
        ? "Nog geen zonnestroom vandaag."
        : `De panelen leverden bijna niets (${kwh(h, T.sol)}), dus vrijwel alle stroom kwam van het net.`);
    } else {
      const rest = T.exp >= 0.05
        ? `; de overige <b>${kwh(h, T.exp)}</b> ging naar het net`
        : ", er ging niets naar het net";
      add("mdi:white-balance-sunny", `De panelen leverden <b>${kwh(h, T.sol)}</b>. Het huis gebruikte daarvan meteen <b>${kwh(h, T.self)}</b>,
        goed voor <b>${pct(T.suff)}</b> van alle stroom${rest}.`);
    }

    /* what exporting is worth */
    if (T.exp >= 0.5 && T.cExp > 0 && T.imp > 0.5) {
      const sell = T.cExp / T.exp;
      const buy = T.cImp / T.imp;
      const gain = T.exp * (buy - sell);
      if (gain > 0.05) {
        add("mdi:cash-sync", `Die teruglevering bracht <b>${eur(h, T.cExp)}</b> op (${euro(h, sell, 3)}/kWh), terwijl gekochte stroom ${euro(h, buy, 3)}/kWh kostte.
          Zelf verbruiken (auto, wasmachine, boiler terwijl de zon schijnt) had ongeveer <b>${eur(h, gain)}</b> bespaard.`);
      }
    }

    /* the car */
    if (car && carKwh >= 0.5) {
      const share = T.use > 0 ? carKwh / T.use : NaN;
      add("mdi:car-electric", share > 1
        ? `De auto laadde <b>${kwh(h, carKwh)}</b>, meer dan het hele huis verbruikte: een deel werd dus elders geladen.`
        : `De auto laadde <b>${kwh(h, carKwh)}</b>, ongeveer <b>${pct(share)}</b> van alle stroom. Dit telt elke laadbeurt, ook buitenshuis.`);
    }

    /* gas, explained by the weather when there is a temperature */
    if (T.gas >= 0.05) {
      let txt = `Gas: <b>${m3(h, T.gas)}</b> voor ${eur(h, T.cGas)}`;
      if (ok && P.gas > 0.2) {
        const r = (TC.gas - P.gas) / P.gas;
        const dt = TC.temp - P.temp;
        if (Math.abs(r) >= 0.03) {
          txt += `, <b>${moreLess(h, r)}</b> ${than(r)} ${esc(per.prev)}`;
          if (Number.isFinite(dt) && Math.abs(dt) >= 0.8) {
            const colder = dt < 0;
            const fits = (r > 0) === colder;
            const how = `gemiddeld ${fmt(h, Math.abs(dt), 1)} °C ${colder ? "kouder" : "warmer"} (${fmt(h, TC.temp, 1)} tegenover ${fmt(h, P.temp, 1)} °C)`;
            txt += fits
              ? `: het was ${how}, dus de verwarming moest ${colder ? "harder" : "minder hard"} werken`
              : `, ook al was het ${how}`;
          } else if (r >= 2) {
            txt += ": het stookseizoen is begonnen";
          } else if (r <= -0.67) {
            txt += ": de verwarming stond grotendeels uit";
          }
        } else txt += `, ongeveer evenveel als ${esc(per.prev)}`;
      } else if (Number.isFinite(T.temp)) {
        txt += `, bij gemiddeld ${fmt(h, T.temp, 1)} °C buiten`;
      }
      add("mdi:fire", `${txt}.`);
    } else if (per.key !== "today") {
      add("mdi:fire-off", "Geen gas verbruikt: de verwarming bleef uit.");
    }

    /* busiest bucket */
    const busiest = data.cur.reduce((a, p) => (p.use > (a?.use ?? 0) ? p : a), null);
    if (busiest && busiest.use > 0.1 && data.cur.length > 1) {
      const noun = unit === "hour" ? "uur" : unit === "day" ? "dag" : "maand";
      const carPart = car ? fin(busiest.dev[car.stat]) : 0;
      const note = carPart >= busiest.use * 0.5 ? ", vooral door het laden van de auto" : "";
      add("mdi:chart-bar", `Drukste ${noun}: <b>${esc(this._bucketLabel(busiest.t, unit, true))}</b> met ${kwh(h, busiest.use)}${note}.`);
    }

    /* today: sun still to come */
    if (per.key === "today") {
      const left = stateNum(h, DEFAULTS.forecast_left);
      const tomorrow = stateNum(h, DEFAULTS.forecast_tomorrow);
      const parts = [];
      if (Number.isFinite(left) && left >= 0.1) parts.push(`Vandaag wordt nog <b>${kwh(h, left)}</b> zon verwacht`);
      if (Number.isFinite(tomorrow)) parts.push(parts.length ? `morgen <b>${kwh(h, tomorrow)}</b>` : `Morgen wordt <b>${kwh(h, tomorrow)}</b> zon verwacht`);
      if (parts.length) {
        const tip = tomorrow >= 8 ? ". Morgen is een goede dag om de auto te laden of de wasmachine op zon te laten draaien." : ".";
        add("mdi:weather-sunny-alert", `${parts.join(", ")}${tip}`);
      }
    }
    return out;
  }

  /* ---------- chart ---------- */

  _series(mode) {
    if (mode === "gas") return { pos: [["gas", "c-gas", "Gas"]], neg: [] };
    if (mode === "cost") return { pos: [["cImp", "c-buy", "Stroom gekocht"], ["cGas", "c-gas", "Gas"]], neg: [["cExp", "c-sold", "Teruglevering"]] };
    return { pos: [["self", "c-sun", "Eigen zon gebruikt"], ["imp", "c-buy", "Gekocht"]], neg: [["exp", "c-sold", "Teruggeleverd"]] };
  }

  _chart(data) {
    const h = this._hass;
    const { cur, w, now } = data;
    const mode = this._mode;
    const S = this._series(mode);
    const sumOf = (p, list) => list.reduce((a, [k]) => a + p[k], 0);
    const maxPos = Math.max(0, ...cur.map((p) => sumOf(p, S.pos)));
    const maxNeg = Math.max(0, ...cur.map((p) => sumOf(p, S.neg)));
    const unitWord = w.unit === "hour" ? "per uur" : w.unit === "day" ? "per dag" : "per maand";
    const what = mode === "gas" ? "Gas" : mode === "cost" ? "Kosten" : "Stroom";
    const u = mode === "gas" ? "m³" : mode === "cost" ? "€" : "kWh";
    const seg = [["elec", "Stroom"], ["gas", "Gas"], ["cost", "Kosten"]]
      .map(([k, l]) => `<button data-mode="${k}" aria-pressed="${k === mode}">${l}</button>`).join("");
    const head = `<div class="chead"><h3>${what} <small>${u} ${unitWord}</small></h3><div class="seg" role="group" aria-label="Grafiek">${seg}</div></div>`;
    const legendItems = [...S.pos, ...S.neg];
    const strip = w.unit === "month" ? this._priceStrip(data, mode) : null;
    const keys = legendItems.length > 1
      ? legendItems.map(([, c, l], i) => `<span><i class="${c}"></i>${l}${i >= S.pos.length ? " (onder de lijn)" : ""}</span>`).join("") : "";
    const stripKey = strip ? `<span style="--pc:${strip.color}"><i class="lk"></i>${strip.label} (onderaan)</span>` : "";
    const legend = `<div class="legend">${keys}${stripKey}${this._priceNow(mode)}</div>`;
    if (maxPos + maxNeg < 0.001) {
      return `${head}${legend}<div class="empty">${mode === "gas" ? "Geen gas verbruikt in deze periode." : "Nog niets gemeten in deze periode."}</div>`;
    }
    const step = niceStep(Math.max(maxPos, maxNeg));
    const top = Math.max(step, Math.ceil(maxPos / step) * step);
    /* below the line only as deep as needed: a full tick step for a sliver of export wastes the plot */
    const bottom = maxNeg >= step * 0.75 ? Math.ceil(maxNeg / step) * step : maxNeg * 1.15;
    const range = top + bottom;
    const zero = (bottom / range) * 100;
    const tickFmt = (v) => (mode === "cost" ? euro(h, v, step < 1 ? 2 : 0) : fmt(h, v, step < 1 ? 1 : 0));
    let grid = "";
    let ylab = "";
    for (let v = -Math.floor(bottom / step + 1e-9) * step; v <= top + 1e-9; v += step) {
      const y = ((v + bottom) / range) * 100;
      grid += `<div class="gl ${Math.abs(v) < 1e-9 ? "zero" : ""}" style="bottom:${y}%"></div>`;
      ylab += `<span style="bottom:${y}%">${tickFmt(Math.abs(v))}</span>`;
    }
    const n = cur.length;
    const nowMs = now.getTime();
    const cols = cur.map((p, i) => {
      const future = p.t > nowMs;
      const stack = (list, cls) => {
        const total = sumOf(p, list);
        if (total <= range * 0.002) return "";
        const parts = list.filter(([k]) => p[k] > range * 0.002).map(([k, c]) => `<i class="${c}" style="flex-grow:${p[k]}"></i>`).join("");
        return `<span class="stk ${cls}" style="height:calc(${(total / range) * 100}% - 1px)">${parts}</span>`;
      };
      return `<button class="col ${future ? "future" : ""} ${this._sel === i ? "sel" : ""}" data-i="${i}" tabindex="${future ? -1 : 0}"
        aria-label="${esc(this._detailText(data, i, true))}">${stack(S.pos, "up")}${stack(S.neg, "dn")}</button>`;
    }).join("");
    const labels = cur.map((p, i) => {
      const d = new Date(p.t);
      let txt = "";
      if (w.unit === "hour") txt = d.getHours() % 3 === 0 ? `${String(d.getHours()).padStart(2, "0")}:00` : "";
      else if (w.unit === "day") txt = n <= 7 ? dateText(h, d, { weekday: "short" }) : (n - 1 - i) % 5 === 0 ? dateText(h, d, { day: "numeric", month: "short" }) : "";
      else txt = dateText(h, d, { month: "short" });
      /* hours and months thin out to every other label on a phone; days are already spaced */
      return `<span class="${w.unit !== "day" && i % 2 ? "odd" : ""}">${esc(txt)}</span>`;
    }).join("");
    const tpl = `grid-template-columns:repeat(${n}, minmax(0, 1fr))`;
    return `${head}${legend}
      <div class="chart">
        <div class="yax">${ylab}</div>
        <div class="plot" style="--zero:${zero}%">${grid}<div class="cols" style="${tpl}">${cols}</div></div>
        ${strip ? strip.html : ""}
        <div class="xax" style="${tpl}">${labels}</div>
        ${strip?.note ? `<div class="pnote">${strip.note}</div>` : ""}
      </div>
      <div class="detail" aria-live="polite">${this._sel !== null && cur[this._sel] ? this._detailText(data, this._sel) : this._defaultDetail(data)}</div>`;
  }

  _defaultDetail(data) {
    const which = data.w.unit === "hour" ? "dat uur" : data.w.unit === "day" ? "die dag" : "die maand";
    return `Tik op een staaf of wijs ze aan voor de cijfers van ${which}.`;
  }

  _detailText(data, i, plain = false) {
    const h = this._hass;
    const p = data.cur[i];
    if (!p) return "";
    const when = this._bucketLabel(p.t, data.w.unit, true);
    if (p.t > data.now.getTime()) return plain ? `${when}: nog te komen` : `<span class="when">${esc(when)}</span>nog te komen`;
    const b = (s) => (plain ? s : `<b>${s}</b>`);
    const parts = [];
    if (this._mode === "gas") {
      parts.push(`gas ${b(m3(h, p.gas))}`, `${eur(h, p.cGas)}`);
      if (Number.isFinite(p.temp)) parts.push(`${fmt(h, p.temp, 1)} °C buiten`);
    } else if (this._mode === "cost") {
      parts.push(`stroom gekocht ${b(eur(h, p.cImp))}`, `gas ${b(eur(h, p.cGas))}`);
      if (p.cExp > 0.005) parts.push(`teruglevering ${b(eur(h, p.cExp))}`);
      parts.push(`netto ${b(eur(h, p.cImp + p.cGas - p.cExp))} (zonder vaste kosten)`);
    } else {
      parts.push(`verbruikt ${b(kwh(h, p.use))}: ${kwh(h, p.self)} eigen zon, ${kwh(h, p.imp)} gekocht`);
      if (p.exp >= 0.05) parts.push(`teruggeleverd ${b(kwh(h, p.exp))}`);
      const car = this._devices.find((d) => d.car);
      if (car && p.dev[car.stat] >= 0.1) parts.push(`auto ${kwh(h, p.dev[car.stat])}`);
    }
    if (data.w.unit === "month") {
      const price = this._paidPrice(p, this._mode);
      if (Number.isFinite(price)) {
        const est = p.t < LIVE_PRICES_SINCE ? " (geschat tarief)" : "";
        parts.push(this._mode === "gas" ? `gemiddeld ${euro(h, price, 2)}/m³${est}` : `gemiddeld ${euro(h, price, 3)}/kWh${est}`);
      }
    }
    return plain ? `${when}: ${parts.join(", ")}` : `<span class="when">${esc(when)}</span>${parts.join(" · ")}`;
  }

  /* average price paid in a bucket: bought electricity per kWh, or gas per m³ */
  _paidPrice(p, mode) {
    /* small volumes and missing cost rows give nonsense averages: keep only plausible prices */
    const v = mode === "gas" ? (p.gas >= 2 ? p.cGas / p.gas : NaN) : (p.imp >= 1 ? p.cImp / p.imp : NaN);
    const [lo, hi] = mode === "gas" ? [0.2, 5] : [0.05, 1.5];
    return v >= lo && v <= hi ? v : NaN;
  }

  /* today's prices, as text next to the legend: they are the same every hour of the month on this contract */
  _priceNow(mode) {
    const h = this._hass;
    const buy = stateNum(h, DEFAULTS.price);
    const sell = stateNum(h, DEFAULTS.price_injection);
    const gas = stateNum(h, DEFAULTS.price_gas);
    const parts = [];
    if (mode !== "gas" && Number.isFinite(buy)) parts.push(`kopen <b>${euro(h, buy, 3)}</b>`);
    if (mode !== "gas" && Number.isFinite(sell)) parts.push(`terugleveren <b>${euro(h, sell, 3)}</b>`);
    let txt = parts.length ? `${parts.join(" · ")} per kWh` : "";
    if (mode !== "elec" && Number.isFinite(gas)) txt += `${txt ? " · " : ""}gas <b>${euro(h, gas, 2)}</b>/m³`;
    return txt ? `<span class="pnow">Prijs nu: ${txt}</span>` : "";
  }

  /* dotted line of the average price paid per month, in its own strip under the bars (one scale per plot) */
  _priceStrip(data, mode) {
    const h = this._hass;
    const { cur } = data;
    const n = cur.length;
    const vals = cur.map((p) => this._paidPrice(p, mode));
    const ok = vals.filter(Number.isFinite);
    if (ok.length < 2) return null;
    const color = mode === "gas" ? "var(--eh-gas)" : "var(--eh-buy)";
    const dec = mode === "gas" ? 1 : 2;
    const f = 10 ** dec;
    let lo = Math.floor(Math.min(...ok) * f) / f;
    let hi = Math.ceil(Math.max(...ok) * f) / f;
    if (hi - lo < 1 / f) { lo -= 1 / f; hi += 1 / f; }
    const x = (i) => ((i + 0.5) / n) * 100;
    const y = (v) => (1 - (v - lo) / (hi - lo)) * 100;
    const runs = [];
    let run = [];
    vals.forEach((v, i) => {
      if (Number.isFinite(v)) run.push(`${x(i).toFixed(2)},${y(v).toFixed(2)}`);
      else if (run.length) { runs.push(run); run = []; }
    });
    if (run.length) runs.push(run);
    const lines = runs.filter((r) => r.length > 1)
      .map((r) => `<polyline points="${r.join(" ")}" vector-effect="non-scaling-stroke"/>`).join("");
    let estimated = false;
    const dots = vals.map((v, i) => {
      if (!Number.isFinite(v)) return "";
      const est = cur[i].t < LIVE_PRICES_SINCE;
      estimated ||= est;
      return `<i class="pdot ${est ? "est" : ""}" style="left:${x(i)}%;top:${y(v)}%"></i>`;
    }).join("");
    const label = mode === "gas" ? "Betaalde gasprijs per m³" : "Betaalde stroomprijs per kWh";
    return {
      color, label,
      html: `<div class="pyax"><span class="hi">${euro(h, hi, dec)}</span><span class="lo">${euro(h, lo, dec)}</span></div>
        <div class="pstrip" style="--pc:${color}" role="img" aria-label="${esc(label)}">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${dots}</div>`,
      note: `${label}: maandgemiddelde.${estimated
        ? " Open bolletjes: tot 27 november 2026 rekende het dashboard met tarieven die met de hand waren ingegeven (ongeveer 18 % te laag)."
        : ""}`,
    };
  }

  _select(i) {
    const data = this._cache[this._period];
    if (!data || !data.cur[i] || data.cur[i].t > data.now.getTime()) return;
    this._sel = i;
    const root = this.shadowRoot;
    root.querySelectorAll(".col.sel").forEach((el) => el.classList.remove("sel"));
    root.querySelector(`.col[data-i="${i}"]`)?.classList.add("sel");
    const det = root.querySelector(".detail");
    if (det) det.innerHTML = this._detailText(data, i);
  }

  /* ---------- where it went ---------- */

  _where(sm) {
    const h = this._hass;
    const { T } = sm;
    const list = this._devices.map((d) => ({ ...d, v: fin(T.dev[d.stat]) })).filter((d) => d.v >= 0.05);
    const known = list.reduce((a, d) => a + d.v, 0);
    const rest = T.use - known;
    if (rest > 0.05) list.push({ name: "Rest van het huis", icon: "mdi:home-outline", v: rest });
    list.sort((a, b) => b.v - a.v);
    const max = Math.max(...list.map((d) => d.v), 0.001);
    const rows = list.map((d) => `<div class="wrow">
        <ha-icon icon="${esc(d.icon || "mdi:power-plug-outline")}"></ha-icon><span class="n">${esc(d.name)}</span>
        <span class="v">${kwh(h, d.v)}<small>${T.use > 0 && d.v <= T.use ? (d.v / T.use < 0.005 ? "<1 %" : pct(d.v / T.use)) : ""}</small></span>
        <span class="b"><i style="width:${clamp((d.v / max) * 100, 0, 100)}%"></i></span></div>`).join("");
    return `<div class="where"><h3>Waar de stroom naartoe ging</h3>${rows || `<div class="foot">Nog niets gemeten.</div>`}
      <div class="foot">Gemeten met slimme stekkers en de auto. "Rest van het huis" is al de rest: verlichting, koelkast, koken, stand-by.</div></div>`;
  }

  _how() {
    return `<details class="how"><summary><ha-icon icon="mdi:chevron-right"></ha-icon>Hoe lees je deze cijfers?</summary><dl>
      <dt>Stroomverbruik</dt><dd>Gekocht van het net plus de zonnestroom die het huis meteen gebruikte. De auto telt mee als hij thuis laadt.</dd>
      <dt>Eigen zon</dt><dd>Het deel van je stroomverbruik dat van je eigen zonnepanelen kwam.</dd>
      <dt>Teruggeleverd</dt><dd>Zonnestroom die het huis op dat moment niet nodig had. Het net betaalt daar veel minder voor dan wat gekochte stroom kost, dus zelf verbruiken is meer waard.</dd>
      <dt>Totale kosten</dt><dd>Stroom en gas aan de prijs van dat moment, min wat teruglevering opbracht, plus de vaste kosten (abonnementen en capaciteitstarief) aan de tarieven van vandaag. De prijzen komen sinds 27 november 2026 live van de tariefkaart van de leverancier; daarvoor waren het schattingen.</dd>
      <dt>Periodes</dt><dd>"Vandaag" loopt tot nu en wordt vergeleken met gisteren tot hetzelfde uur. "7 dagen" en "30 dagen" zijn volle dagen tot en met gisteren, "12 maanden" volle maanden tot en met vorige maand. Elke periode wordt vergeleken met een even lange periode net ervoor.</dd>
      <dt>Auto</dt><dd>Telt elke laadbeurt die de auto meldt, ook aan publieke laadpalen.</dd>
    </dl></details>`;
  }

  /* ---------- render ---------- */

  _render() {
    if (!this._hass) return;
    const per = PERIODS.find((p) => p.key === this._period);
    const data = this._cache[this._period] || this._shown;
    const tabs = PERIODS.map((p) => `<button role="tab" data-period="${p.key}" aria-selected="${p.key === this._period}">${p.tab}</button>`).join("");
    let body;
    if (this._error && !this._cache[this._period]) {
      body = `<div class="err">Kon de statistieken niet laden: ${esc(this._error)}</div>`;
    } else if (!data) {
      body = `<div class="lead" style="color:var(--ep-muted)">Laden…</div>`;
    } else {
      const shownPer = PERIODS.find((p) => p.key === data.key);
      const sm = this._summary(data);
      const ins = this._insights(shownPer, data, sm).map((x) => `<li><span class="ic"><ha-icon icon="${x.icon}"></ha-icon></span><span>${x.html}</span></li>`).join("");
      body = `<p class="lead">${this._lead(shownPer, sm)}</p>
        ${this._kpis(shownPer, sm)}
        <div class="chartbox">${this._chart(data)}</div>
        <div class="cols2">
          <div><h3>Wat opvalt</h3><ul class="ins">${ins}</ul></div>
          ${this._where(sm)}
        </div>
        ${this._how()}`;
      if (this._cache[this._period]) this._shown = data;
    }
    const loading = this._loading === this._period && !this._cache[this._period];
    const range = data && data.key === this._period ? this._rangeText(data) : "";
    const open = this.shadowRoot.querySelector("details.how")?.open;
    this.shadowRoot.innerHTML = `<style>${BASE_STYLE}${HISTORY_STYLE}</style>
      <section class="card">
        <div class="hhead">
          <div><h2>${esc(per.title)}</h2><span class="range">${esc(range) || "&nbsp;"}</span></div>
          <div class="tabs" role="tablist" aria-label="Periode">${tabs}</div>
        </div>
        <div class="body ${loading ? "loading" : ""}">${body}</div>
      </section>`;
    if (open) this.shadowRoot.querySelector("details.how")?.setAttribute("open", "");
  }
}

const TAGS = { panel: "energy-panel-card", history: "energy-history-card" };
if (!customElements.get(TAGS.panel)) customElements.define(TAGS.panel, EnergyPanelCard);
if (!customElements.get(TAGS.history)) customElements.define(TAGS.history, EnergyHistoryCard);
window.customCards = window.customCards || [];
for (const [type, name, description] of [
  [TAGS.panel, "Energiepaneel", "Live energiestroom, capaciteitspiek, factuur deze maand en toestellen"],
  [TAGS.history, "Energiehistoriek", "Vaste periodes met totalen, een grafiek en uitleg in gewone taal"],
]) {
  if (!window.customCards.some((c) => c.type === type)) window.customCards.push({ type, name, description });
}

console.info(`%c energy-panel ${VERSION} `, "background:#5fb88a;color:#1c1c1c;border-radius:3px");

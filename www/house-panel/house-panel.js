/*
 * house-panel: bespoke cards for the Overview dashboard.
 *
 *   custom:house-rooms-card    rooms with temperature, light zones and a warm glow when lit
 *   custom:house-actions-card  home actions, sleep mode, heating schemes, mode toggles. A button with
 *                              `confirm: <text>` needs two taps: the first shows the text for 3 s, the
 *                              second runs it (the garage door, so a stray tap moves nothing). A button
 *                              with `entity` follows that entity: `states: { <state>: { name, icon,
 *                              color } }` overrides the button per state (garage door: open / closed)
 *   custom:house-status-card   quiet label/value rows (security, energy, devices, schedule)
 *   custom:house-humidity-card ventilation advice, humidity per room against outside, history chart
 *
 * Text is Dutch with nl-BE number and date formats, whatever language HA itself uses.
 *
 * No dependencies. Colours follow the active HA theme; one accent ("lamplight")
 * marks lights that are on.
 *
 * Served as /local/house-panel/house-panel.js through the shared panel-loader resource
 * (one &src= on /local/panel-loader/panel-loader.js, see that file), which keys the
 * browser cache on this file's ETag: a deployed edit reaches clients on their next reload, no
 * ?v= bump needed. VERSION is only logged to the console.
 */

const VERSION = "1.10.0";

const STYLE = `
  :host {
    --hp-lamp: #f0b453;
    --hp-heat: #e8795a;
    --hp-alert: var(--error-color, #db4437);
    --hp-surface: var(--ha-card-background, var(--card-background-color, #1c1c1c));
    --hp-text: var(--primary-text-color);
    --hp-muted: var(--secondary-text-color);
    --hp-line: var(--divider-color, rgba(127, 127, 127, 0.2));
    --hp-radius: var(--ha-card-border-radius, 12px);
    --hp-quiet: color-mix(in srgb, var(--hp-text) 6%, transparent);
    --hp-quiet-hover: color-mix(in srgb, var(--hp-text) 10%, transparent);
    display: block;
    /* fill the height the dashboard gives the card, so cards in one row line up */
    height: 100%;
    font-family: var(--ha-font-family-body, inherit);
    color: var(--hp-text);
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

  .card {
    height: 100%;
    background: var(--hp-surface);
    border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--hp-line));
    border-radius: var(--hp-radius);
  }

  /* pills: light zones, scenes, toggles, segments */
  .pills { display: flex; flex-wrap: wrap; gap: 6px; }
  .pill {
    display: inline-flex; align-items: center; gap: 6px;
    height: 32px; padding: 0 12px 0 9px; border-radius: 16px;
    background: var(--hp-quiet); color: var(--hp-muted);
    font-size: 13px; font-weight: 500; white-space: nowrap;
    transition: background-color 160ms ease, color 160ms ease;
  }
  .pill ha-icon { --mdc-icon-size: 17px; }
  .pill:hover { background: var(--hp-quiet-hover); }
  .pill.on {
    background: color-mix(in srgb, var(--hp-lamp) 22%, var(--hp-surface));
    color: color-mix(in srgb, var(--hp-lamp) 50%, var(--hp-text));
  }
  .pill.on ha-icon { color: var(--hp-lamp); }
  .pill.scene { background: transparent; box-shadow: inset 0 0 0 1px var(--hp-line); }
  .pill.scene:hover { background: var(--hp-quiet); }
  .unavailable { opacity: 0.45; }
`;

/* ---------- helpers ---------- */

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]));

const isOn = (st) => !!st && ["on", "open", "unlocked", "heat", "home"].includes(st.state);
const bad = (st) => !st || ["unavailable", "unknown"].includes(st.state);

/* ---------- Dutch ---------- */

/* the cards speak Dutch with Belgian number and date formats, whatever language Home Assistant itself uses */
const LOCALE = "nl-BE";
function lang() { return LOCALE; }

const cap = (s) => String(s ?? "").replace(/^./, (c) => c.toUpperCase());

/* Home Assistant's state words in Dutch; HA's own formatter would answer in its UI language (en) */
const STATES = {
  on: "aan", off: "uit", home: "thuis", not_home: "weg",
  open: "open", closed: "dicht", opening: "gaat open", closing: "gaat dicht", stopped: "gestopt",
  locked: "op slot", unlocked: "niet op slot", locking: "gaat op slot", unlocking: "gaat van slot", jammed: "geblokkeerd",
  playing: "speelt", paused: "gepauzeerd", idle: "inactief", standby: "stand-by", buffering: "laadt",
  cleaning: "stofzuigt", docked: "in het dock", returning: "keert terug", error: "fout",
  heat: "verwarmen", cool: "koelen", heat_cool: "auto", auto: "auto",
};
const ALARM_STATES = {
  disarmed: "uitgeschakeld", armed_home: "aan (thuis)", armed_away: "aan (weg)", armed_night: "aan (nacht)",
  armed_vacation: "aan (vakantie)", arming: "schakelt in", pending: "wacht op code", triggered: "alarm!",
};
/* binary sensors by device class: [on, off] */
const BINARY = {
  door: ["open", "dicht"], window: ["open", "dicht"], opening: ["open", "dicht"], garage_door: ["open", "dicht"],
  motion: ["beweging", "geen beweging"], occupancy: ["bezet", "vrij"], presence: ["thuis", "weg"],
  problem: ["probleem", "ok"], battery: ["laag", "normaal"], plug: ["ingeplugd", "uitgetrokken"],
  running: ["draait", "staat stil"], connectivity: ["verbonden", "niet verbonden"], moisture: ["nat", "droog"],
  lock: ["niet op slot", "op slot"],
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

function fmtNumber(hass, value, decimals) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return new Intl.NumberFormat(lang(hass), {
    minimumFractionDigits: decimals ?? 0, maximumFractionDigits: decimals ?? 0,
  }).format(n);
}

/* an entity state in Dutch: numbers in nl-BE with their unit, known words translated, else HA's own text */
function stateText(hass, st) {
  if (!st) return "—";
  const s = st.state;
  if (s === "unavailable") return "Niet beschikbaar";
  if (s === "unknown") return "Onbekend";
  const domain = st.entity_id.split(".")[0];
  const a = st.attributes;
  if (domain === "binary_sensor") {
    const pair = BINARY[a.device_class];
    return cap(pair ? pair[s === "on" ? 0 : 1] : STATES[s] || s);
  }
  if (domain === "alarm_control_panel" && ALARM_STATES[s]) return cap(ALARM_STATES[s]);
  if (a.device_class === "timestamp") {
    const t = new Date(s);
    if (Number.isFinite(t.getTime())) {
      return new Intl.DateTimeFormat(lang(hass), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(t);
    }
  }
  if (s !== "" && Number.isFinite(Number(s)) && !["input_select", "select"].includes(domain)) {
    const prec = hass.entities?.[st.entity_id]?.display_precision;
    const decimals = Number.isInteger(prec) ? prec : Math.min((s.split(".")[1] || "").length, 2);
    const unit = a.unit_of_measurement || "";
    return `${fmtNumber(hass, s, decimals)}${unit ? (unit === "%" ? "" : " ") + unit : ""}`;
  }
  if (STATES[s]) return cap(STATES[s]);
  return hass.formatEntityState ? hass.formatEntityState(st) : s;
}

function fmtState(hass, entityId, opts = {}) {
  const st = hass.states[entityId];
  if (!st) return "—";
  const raw = opts.attribute ? st.attributes[opts.attribute] : st.state;
  if (raw === undefined || raw === null || raw === "unknown" || raw === "unavailable") return "—";
  if (opts.decimals !== undefined && Number.isFinite(Number(raw))) {
    const unit = opts.unit ?? (opts.attribute ? "" : st.attributes.unit_of_measurement || "");
    return `${fmtNumber(hass, raw, opts.decimals)}${unit ? (unit === "%" ? "" : " ") + unit : ""}`;
  }
  if (!opts.attribute) return stateText(hass, st);
  if (opts.attribute === "status" && VAC_STATUS[raw]) return cap(VAC_STATUS[raw]);
  if (hass.formatEntityAttributeValue) return hass.formatEntityAttributeValue(st, opts.attribute);
  return String(raw);
}

function relTime(hass, iso) {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "";
  const secs = Math.round((then - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(lang(hass), { numeric: "auto" });
  const abs = Math.abs(secs);
  if (abs < 60) return rtf.format(secs, "second");
  if (abs < 3600) return rtf.format(Math.round(secs / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(secs / 3600), "hour");
  return rtf.format(Math.round(secs / 86400), "day");
}

function dayLabel(date, hass) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const d = new Date(date); d.setHours(0, 0, 0, 0);
  const diff = Math.round((d - today) / 86400000);
  if (diff === 0) return "Vandaag";
  if (diff === 1) return "Morgen";
  return new Intl.DateTimeFormat(lang(hass), { weekday: "short", day: "numeric", month: "short" }).format(date);
}

/*
 * Patch `parent` in place until its children match `next` (a parsed template's content): nodes of
 * the same kind are kept and only their text and attributes change; others are swapped. A card
 * that replaced its whole shadow DOM on every update (the status card does so every few seconds
 * as the grid power changes) made iOS jump back up the page while scrolling the Overview.
 */
function morph(parent, next) {
  const old = [...parent.childNodes];
  const fresh = [...next.childNodes];
  fresh.forEach((nb, i) => {
    const na = old[i];
    if (!na) { parent.appendChild(nb); return; }
    if (na.nodeType !== nb.nodeType || na.nodeName !== nb.nodeName) { parent.replaceChild(nb, na); return; }
    if (na.nodeType === Node.ELEMENT_NODE) {
      for (const { name } of [...na.attributes]) if (!nb.hasAttribute(name)) na.removeAttribute(name);
      for (const { name, value } of nb.attributes) if (na.getAttribute(name) !== value) na.setAttribute(name, value);
      morph(na, nb);
    } else if (na.nodeValue !== nb.nodeValue) {
      na.nodeValue = nb.nodeValue;
    }
  });
  for (let i = old.length - 1; i >= fresh.length; i -= 1) old[i].remove();
}

/* Base: watched-entity diffing, actions, long-press, in-place rendering. */
class HousePanelBase extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hold = null;
    this._held = false;
    this.shadowRoot.addEventListener("click", (ev) => this._onClick(ev));
    this.shadowRoot.addEventListener("pointerdown", (ev) => this._onDown(ev));
    ["pointerup", "pointercancel", "pointerleave"].forEach((t) =>
      this.shadowRoot.addEventListener(t, () => clearTimeout(this._hold)));
    this.shadowRoot.addEventListener("contextmenu", (ev) => {
      const el = ev.composedPath().find((n) => n.dataset?.hold);
      if (el) { ev.preventDefault(); this._moreInfo(el.dataset.hold); }
    });
  }

  set hass(hass) {
    const prev = this._hass;
    this._hass = hass;
    if (!this._config) return;
    if (!prev || this._watched().some((id) => prev.states[id] !== hass.states[id])) this._render();
  }

  get hass() { return this._hass; }

  /* render: patch the shadow DOM to this markup instead of rebuilding it (see morph) */
  set _markup(html) {
    if (html === this._lastMarkup) return;
    this._lastMarkup = html;
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    morph(this.shadowRoot, tpl.content);
  }

  _watched() { return []; }

  getCardSize() { return 4; }

  _onDown(ev) {
    const el = ev.composedPath().find((n) => n.dataset?.hold);
    this._held = false;
    clearTimeout(this._hold);
    if (!el) return;
    this._hold = setTimeout(() => {
      this._held = true;
      this._moreInfo(el.dataset.hold);
    }, 500);
  }

  _onClick(ev) {
    if (this._held) { this._held = false; return; }
    const el = ev.composedPath().find((n) => n.dataset?.act);
    if (!el) return;
    const d = el.dataset;
    if (d.confirm) {
      const armed = this._armed === d.confirm;
      clearTimeout(this._armTimer);
      this._armed = armed ? null : d.confirm;
      if (!armed) this._armTimer = setTimeout(() => { this._armed = null; this._render(); }, 3000);
      this._render();
      if (!armed) return;
    }
    switch (d.act) {
      case "toggle": this._hass.callService("homeassistant", "toggle", { entity_id: d.entity }); break;
      case "all": {
        const ids = d.entities.split(",");
        const anyOn = ids.some((id) => isOn(this._hass.states[id]));
        this._hass.callService("homeassistant", anyOn ? "turn_off" : "turn_on", { entity_id: ids });
        break;
      }
      case "more-info": this._moreInfo(d.entity); break;
      case "navigate": this._navigate(d.path); break;
      case "run": {
        const [domain, service] = d.service.split(".");
        const data = d.data ? JSON.parse(d.data) : {};
        this._hass.callService(domain, service, data);
        break;
      }
      case "select":
        this._hass.callService("input_select", "select_option", { entity_id: d.entity, option: d.option });
        break;
      default: break;
    }
  }

  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", {
      detail: { entityId }, bubbles: true, composed: true,
    }));
  }

  _navigate(path) {
    if (path.startsWith("/energy") || path.startsWith("/lovelace") || path.startsWith("/")) {
      history.pushState(null, "", path);
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
    }
  }
}

/* ---------- rooms ---------- */

const ROOMS_STYLE = `
  /* the house at night: everything is grey, only light gets colour */
  .floors {
    display: grid; column-gap: 48px; row-gap: 6px; align-items: start; align-content: start; padding: 14px 20px 16px;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  }
  .fname { padding: 2px 0 8px; font-size: 12.5px; color: var(--hp-muted); }
  .room {
    display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center;
    column-gap: 12px; padding: 6px 0;
  }
  .head {
    display: flex; align-items: center; gap: 12px; min-width: 0; min-height: 32px;
    margin-left: -8px; padding: 0 8px; border-radius: 8px;
  }
  button.head:hover { background: var(--hp-quiet); }
  .lamp {
    flex: none; width: 8px; height: 8px; border-radius: 50%;
    box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--hp-text) 28%, transparent);
    transition: background-color 200ms ease, box-shadow 200ms ease;
  }
  .lamp.none { box-shadow: none; }
  .name { font-size: 15px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .note { font-size: 12.5px; color: var(--hp-muted); white-space: nowrap; }
  .note.alert { color: var(--hp-alert); font-weight: 500; }
  .lit .lamp {
    background: var(--hp-lamp);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--hp-lamp) 22%, transparent),
      0 0 16px 3px color-mix(in srgb, var(--hp-lamp) 45%, transparent);
  }
  .lit .name { color: color-mix(in srgb, var(--hp-lamp) 72%, var(--hp-text)); }
  .temp {
    font-size: 15px; color: var(--hp-muted); padding: 4px 6px; margin-right: -6px; border-radius: 6px;
  }
  .temp:hover { background: var(--hp-quiet); }
  .temp.heat { color: var(--hp-heat); }
  .zones { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 0 2px; margin: 0 0 0 12px; }
  .zone {
    padding: 4px 8px; border-radius: 6px; font-size: 13px; color: var(--hp-muted);
    transition: background-color 160ms ease, color 160ms ease;
  }
  .zone:hover { background: var(--hp-quiet); color: var(--hp-text); }
  .zone.on { color: color-mix(in srgb, var(--hp-lamp) 72%, var(--hp-text)); }
  .zone.scene { color: color-mix(in srgb, var(--hp-muted) 75%, transparent); }
  .zone.scene:hover { color: var(--hp-text); }
  .zone.scene.on { color: color-mix(in srgb, var(--hp-lamp) 72%, var(--hp-text)); }
  .zones .gap { width: 14px; }
`;

class HouseRoomsCard extends HousePanelBase {
  setConfig(config) {
    if (!Array.isArray(config?.floors)) throw new Error("house-rooms-card: `floors` list is required");
    this._config = config;
    if (this._hass) this._render();
  }

  getGridOptions() { return { columns: "full", rows: "auto" }; }

  getCardSize() { return 8; }

  _watched() {
    const ids = [];
    for (const f of this._config.floors) {
      for (const r of f.rooms || []) {
        if (r.climate) ids.push(r.climate);
        if (r.lights) ids.push(r.lights);
        [].concat(r.door || []).forEach((d) => ids.push(d));
        (r.zones || []).forEach((z) => ids.push(z.entity));
        (r.scenes || []).forEach((s) => ids.push(s.script));
      }
    }
    return ids;
  }

  _room(r) {
    const h = this._hass;
    const zones = r.zones || [];
    const lightZones = zones.filter((z) => z.kind !== "device");
    const groupOn = r.lights ? isOn(h.states[r.lights]) : false;
    const zonesOn = lightZones.filter((z) => isOn(h.states[z.entity])).length;
    const lit = groupOn || zonesOn > 0;
    const doors = [].concat(r.door || []).filter((d) => isOn(h.states[d]));

    // only exceptions get words: an open door, a configured note
    const notes = [];
    if (doors.length) notes.push(`<span class="note alert">${doors.length > 1 ? "Deuren" : "Deur"} open</span>`);
    (r.notes || []).forEach((n) => { if (isOn(h.states[n.entity])) notes.push(`<span class="note">${esc(n.text)}</span>`); });

    // the name toggles the room: its light group, or all its light zones
    const inner = `<span class="lamp ${r.lights || lightZones.length ? "" : "none"}"></span>
      <span class="name">${esc(r.name)}</span>${notes.join("")}`;
    let head;
    if (r.lights) {
      head = `<button class="head" data-act="toggle" data-entity="${esc(r.lights)}" data-hold="${esc(r.lights)}"
        aria-pressed="${lit}" aria-label="Verlichting ${esc(r.name)}">${inner}</button>`;
    } else if (lightZones.length) {
      head = `<button class="head" data-act="all" data-entities="${esc(lightZones.map((z) => z.entity).join(","))}"
        aria-pressed="${lit}" aria-label="Verlichting ${esc(r.name)}">${inner}</button>`;
    } else {
      head = `<div class="head">${inner}</div>`;
    }

    // temperature: one size everywhere; the heat colour means "heating now"
    let temp = "<span></span>";
    const cl = r.climate && h.states[r.climate];
    if (cl && !bad(cl)) {
      const cur = Number(cl.attributes.current_temperature);
      const goal = Number(cl.attributes.temperature);
      const heating = cl.state === "heat" && Number.isFinite(goal) && goal - cur >= 0.3;
      const goalTxt = Number.isFinite(goal) ? fmtNumber(h, goal, goal % 1 ? 1 : 0) : "";
      temp = `<button class="temp num ${heating ? "heat" : ""}" data-act="more-info" data-entity="${esc(r.climate)}"
          title="${heating ? `Verwarmt naar ${goalTxt}°` : esc(r.name)}"
          aria-label="${heating ? `${esc(r.name)} verwarmt naar ${goalTxt}°` : `Thermostaat ${esc(r.name)}`}">${
            Number.isFinite(cur) ? fmtNumber(h, cur, 1) : "—"}°</button>`;
    } else if (r.temperature) {
      const st = h.states[r.temperature.entity];
      const v = st && (r.temperature.attribute ? st.attributes[r.temperature.attribute] : st.state);
      temp = `<button class="temp num" data-act="more-info" data-entity="${esc(r.temperature.entity)}">${
        v !== undefined && v !== null ? fmtNumber(h, v, 0) : "—"}°</button>`;
    }

    // zones and scenes as plain words; lit zones take the lamp colour
    const words = zones.map((z) => {
      const st = h.states[z.entity];
      const on = isOn(st);
      return `<button class="zone ${on ? "on" : ""} ${bad(st) ? "unavailable" : ""}" data-act="toggle"
          data-entity="${esc(z.entity)}" data-hold="${esc(z.entity)}" aria-pressed="${on}">${esc(z.name)}</button>`;
    });
    // script.toggle: a tap starts the scene; a tap while its script still runs (a colour loop) stops it
    const scenes = (r.scenes || []).map((s) => {
      const on = isOn(h.states[s.script]);
      return `<button class="zone scene ${on ? "on" : ""}" data-act="run"
        data-service="script.toggle" data-data='${esc(JSON.stringify({ entity_id: s.script }))}'
        aria-pressed="${on}" title="Sfeer ${esc(s.name)}">${esc(s.name)}</button>`;
    });
    const row = words.length || scenes.length
      ? `<div class="zones">${words.join("")}${words.length && scenes.length ? '<span class="gap"></span>' : ""}${scenes.join("")}</div>`
      : "";

    return `<div class="room ${lit ? "lit" : ""}">${head}${temp}${row}</div>`;
  }

  _render() {
    if (!this._hass) return;
    const body = this._config.floors.map((f) => `<section class="floor">
      ${f.name ? `<div class="fname">${esc(f.name)}</div>` : ""}${(f.rooms || []).map((r) => this._room(r)).join("")}</section>`).join("");
    this._markup = `<style>${STYLE}${ROOMS_STYLE}</style><div class="card floors">${body}</div>`;
  }
}

/* ---------- actions ---------- */

const ACTIONS_STYLE = `
  .card { padding: 14px; display: flex; flex-direction: column; gap: 14px; }
  .title { display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 500; }
  .title ha-icon { color: var(--hp-muted); --mdc-icon-size: 18px; }
  .buttons { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .btn {
    display: flex; align-items: center; gap: 10px; height: 44px; padding: 0 12px;
    border-radius: 10px; background: var(--hp-quiet); font-size: 13.5px; font-weight: 500;
  }
  .btn:hover { background: var(--hp-quiet-hover); }
  .btn.wide { grid-column: 1 / -1; }
  .btn span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .btn.armed { background: var(--hp-alert); color: #fff; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .label { font-size: 13px; font-weight: 500; color: var(--hp-muted); flex: none; }
  .stack { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
  .seg { display: inline-flex; padding: 3px; gap: 2px; border-radius: 18px; background: var(--hp-quiet); }
  .seg button { height: 28px; padding: 0 12px; border-radius: 14px; font-size: 13px; color: var(--hp-muted); }
  .seg button:hover { color: var(--hp-text); }
  .seg button.sel { background: var(--hp-surface); color: var(--hp-text); font-weight: 500;
    box-shadow: 0 0 0 1px var(--hp-line); }
  .notice { font-size: 12.5px; color: var(--hp-muted); display: flex; gap: 8px; align-items: baseline; }
  .notice b { color: var(--hp-text); font-weight: 500; }
  .link { color: var(--primary-color); font-size: 12.5px; font-weight: 500; flex: none; }
`;

class HouseActionsCard extends HousePanelBase {
  setConfig(config) {
    this._config = config || {};
    if (this._hass) this._render();
  }

  getGridOptions() { return { columns: 12, rows: "auto" }; }

  _watched() {
    const c = this._config;
    return [
      ...(c.selects || []).map((s) => s.entity),
      ...(c.toggles || []).map((t) => t.entity),
      ...[...(c.buttons || []), ...(c.wide || [])].map((b) => b.entity).filter(Boolean),
      ...((c.manual && c.manual.switches) || []),
    ];
  }

  _button(b, wide) {
    const data = { ...(b.data || {}) };
    if (b.target) data.entity_id = b.target;
    // the arm key stays b.name, so a state change between the two taps keeps the button armed
    const armed = !!b.confirm && this._armed === b.name;
    const look = { ...b, ...((b.entity && b.states?.[this._hass.states[b.entity]?.state]) || {}) };
    return `<button class="btn ${wide ? "wide" : ""} ${armed ? "armed" : ""}" data-act="run" data-service="${esc(b.service)}"
        data-data='${esc(JSON.stringify(data))}' ${b.confirm ? `data-confirm="${esc(b.name)}"` : ""}>
      <ha-icon icon="${esc(look.icon)}" style="color:${armed ? "inherit" : esc(look.color || "var(--hp-muted)")}"></ha-icon>
      <span>${esc(armed ? b.confirm : look.name)}</span></button>`;
  }

  _render() {
    if (!this._hass) return;
    const h = this._hass;
    const c = this._config;
    const parts = [];
    if (c.title) parts.push(`<div class="title"><ha-icon icon="${esc(c.icon || "mdi:home-outline")}"></ha-icon>${esc(c.title)}</div>`);
    const btns = (c.buttons || []).map((b) => this._button(b, false)).join("")
      + (c.wide || []).map((b) => this._button(b, true)).join("");
    if (btns) parts.push(`<div class="buttons">${btns}</div>`);

    for (const s of c.selects || []) {
      const st = h.states[s.entity];
      const opts = (s.options || (st?.attributes.options || []).map((o) => ({ option: o, name: o })));
      parts.push(`<div class="stack"><span class="label">${esc(s.name)}</span><div class="seg" role="radiogroup">${opts.map((o) =>
        `<button role="radio" aria-checked="${st?.state === o.option}" class="${st?.state === o.option ? "sel" : ""}"
          data-act="select" data-entity="${esc(s.entity)}" data-option="${esc(o.option)}">${esc(o.name)}</button>`).join("")}</div></div>`);
    }

    for (const g of c.groups || []) {
      parts.push(`<div class="stack"><span class="label">${esc(g.name)}</span><div class="pills">${(g.items || []).map((i) =>
        `<button class="pill scene" data-act="run" data-service="${esc(i.service)}"
          data-data='${esc(JSON.stringify(i.data || {}))}'>${i.icon ? `<ha-icon icon="${esc(i.icon)}"></ha-icon>` : ""}${esc(i.name)}</button>`).join("")}</div></div>`);
    }

    if ((c.toggles || []).length) {
      parts.push(`<div class="stack"><span class="label">${esc(c.toggles_name || "Modi")}</span><div class="pills">${c.toggles.map((t) => {
        const on = isOn(h.states[t.entity]);
        return `<button class="pill ${on ? "on" : ""}" data-act="toggle" data-entity="${esc(t.entity)}"
          data-hold="${esc(t.entity)}" aria-pressed="${on}"><ha-icon icon="${esc(t.icon)}"></ha-icon>${esc(t.name)}</button>`;
      }).join("")}</div></div>`);
    }

    const m = c.manual;
    if (m) {
      const names = (m.switches || []).flatMap((id) => h.states[id]?.attributes.manual_control || []);
      if (names.length) {
        const pretty = names.map((id) => h.states[id]?.attributes.friendly_name || id);
        parts.push(`<div class="row"><span class="notice"><span>Manueel:</span><b>${esc(pretty.join(", "))}</b></span>
          <button class="link" data-act="run" data-service="script.turn_on"
            data-data='${esc(JSON.stringify({ entity_id: m.reset }))}'>Herstel</button></div>`);
      }
    }

    this._markup = `<style>${STYLE}${ACTIONS_STYLE}</style><div class="card">${parts.join("")}</div>`;
  }
}

/* ---------- status ---------- */

const STATUS_STYLE = `
  .card { padding: 12px 14px 8px; }
  .title { display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 500; margin-bottom: 4px; width: 100%; }
  .title ha-icon { color: var(--hp-muted); --mdc-icon-size: 18px; }
  .title .chev { margin-left: auto; color: var(--hp-muted); --mdc-icon-size: 18px; }
  .rows { display: flex; flex-direction: column; }
  .r {
    display: flex; align-items: baseline; justify-content: space-between; gap: 12px; width: 100%;
    padding: 8px 0; border-top: 1px solid var(--hp-line); font-size: 13.5px;
  }
  .r:first-child { border-top: 0; }
  .r .k { color: var(--hp-muted); flex: none; }
  .r .v { text-align: right; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .r .v small { color: var(--hp-muted); font-size: 12.5px; }
  .r.alert .v { color: var(--hp-alert); font-weight: 500; }
  .r.good .v { color: var(--hp-muted); }
  button.r:hover .v { color: var(--primary-color); }
  /* groups: 2 across, 4 on a wide card, 1 on a narrow one (container on a wrapper, see rooms) */
  /* 2 across flows as newspaper columns so short groups stack instead of leaving a hole */
  .gwrap { container-type: inline-size; }
  .groups { columns: 2; column-gap: 32px; }
  .groups > section { break-inside: avoid; padding-bottom: 12px; }
  @container (min-width: 900px) { .groups { columns: 4; } }
  @container (max-width: 439px) { .groups { columns: 1; } }
  .gname { display: flex; align-items: center; gap: 4px; width: 100%; padding: 2px 0 4px;
    font-size: 13px; font-weight: 500; color: var(--hp-muted); }
  .gname .chev { margin-left: auto; --mdc-icon-size: 16px; }
  button.gname:hover { color: var(--primary-color); }
  .card.grouped { padding: 12px 16px 6px; }
`;

class HouseStatusCard extends HousePanelBase {
  setConfig(config) {
    if (!Array.isArray(config?.rows) && !Array.isArray(config?.groups)) {
      throw new Error("house-status-card: `rows` or `groups` list is required");
    }
    this._config = config;
    if (this._hass) this._render();
  }

  getGridOptions() { return { columns: this._config?.groups ? "full" : 12, rows: "auto" }; }

  _rows() { return this._config.groups ? this._config.groups.flatMap((g) => g.rows || []) : this._config.rows; }

  _watched() {
    const ids = [];
    for (const r of this._rows()) {
      ["entity", "secondary", "when_on", "alarm"].forEach((k) => r[k] && ids.push(r[k]));
      (r.entities || []).forEach((e) => ids.push(Array.isArray(e) ? e[0] : e));
      (r.bins || []).forEach((b) => ids.push(b[1]));
    }
    return ids;
  }

  _row(r) {
    const h = this._hass;
    let value = "";
    let cls = "";
    switch (r.type || "entity") {
      case "doors": {
        const open = (r.entities || []).filter(([id]) => isOn(h.states[id])).map(([, n]) => n);
        value = open.length ? `${esc(open.join(", "))} open` : "Alles dicht";
        cls = open.length ? "alert" : "good";
        break;
      }
      case "power": {
        const w = Number(h.states[r.entity]?.state);
        if (!Number.isFinite(w)) { value = "—"; break; }
        const kw = Math.abs(w) >= 1000;
        const amount = kw ? `${fmtNumber(h, Math.abs(w) / 1000, 1)} kW` : `${fmtNumber(h, Math.abs(w), 0)} W`;
        value = w < 0 ? `teruglevering <span class="num">${amount}</span>` : `afname <span class="num">${amount}</span>`;
        break;
      }
      case "sum": {
        const vals = (r.entities || []).map((id) => Number(h.states[id]?.state));
        value = vals.every(Number.isFinite)
          ? `<span class="num">${esc(r.prefix || "")}${fmtNumber(h, vals.reduce((a, b) => a + b, 0), r.decimals ?? 2)}</span>`
          : "—";
        break;
      }
      case "schedule": return this._schedule(r);
      default: {
        const st = h.states[r.entity];
        if (r.only_when_on && !isOn(st)) return "";
        value =`<span class="num">${esc(fmtState(h, r.entity, r))}</span>`;
        if (r.secondary) {
          value += ` <small>· ${esc(fmtState(h, r.secondary, { decimals: r.secondary_decimals }))}${esc(r.secondary_suffix || "")}</small>`;
        }
        if (r.since && st) value += ` <small>· ${esc(relTime(h, st.last_changed))}</small>`;
        if (r.when_on && isOn(st)) value += ` <small>· nog ${esc(fmtState(h, r.when_on))}</small>`;
        if (r.alert_when_on && isOn(st)) cls = "alert";
      }
    }
    const tag = r.navigate || r.entity ? "button" : "div";
    const act = r.navigate
      ? `data-act="navigate" data-path="${esc(r.navigate)}"`
      : r.entity ? `data-act="more-info" data-entity="${esc(r.entity)}"` : "";
    return `<${tag} class="r ${cls}" ${act}><span class="k">${esc(r.name)}</span><span class="v">${value}</span></${tag}>`;
  }

  _schedule(r) {
    const h = this._hass;
    const items = [];
    if (r.alarm) {
      const st = h.states[r.alarm];
      const next = st?.attributes.next_event;
      if (st?.state === "on") items.push({ sort: 0, k: "Nu", v: r.alarm_name || "Wekker" });
      else if (next) {
        const t = new Date(next);
        const time = new Intl.DateTimeFormat(lang(h), { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(t);
        items.push({ sort: t.getTime(), k: `${dayLabel(t, h)} ${time}`, v: r.alarm_name || "Wekker" });
      }
    }
    const byDay = new Map();
    for (const [name, id] of r.bins || []) {
      const sd = String(h.states[id]?.attributes.Sort_date || "");
      if (sd.length !== 8) continue;
      const t = new Date(+sd.slice(0, 4), +sd.slice(4, 6) - 1, +sd.slice(6, 8));
      if (!byDay.has(sd)) byDay.set(sd, { t, names: [] });
      byDay.get(sd).names.push(name);
    }
    for (const { t, names } of byDay.values()) {
      items.push({ sort: t.getTime(), k: dayLabel(t, h), v: names.join(", ") });
    }
    items.sort((a, b) => a.sort - b.sort);
    return items.slice(0, r.limit || 5).map((i) =>
      `<div class="r"><span class="k num">${esc(i.k)}</span><span class="v">${esc(i.v)}</span></div>`).join("");
  }

  _render() {
    if (!this._hass) return;
    const c = this._config;
    const titleInner = `<ha-icon icon="${esc(c.icon || "mdi:information-outline")}"></ha-icon>${esc(c.title || "")}${
      c.navigate ? '<ha-icon class="chev" icon="mdi:chevron-right"></ha-icon>' : ""}`;
    const title = c.title
      ? (c.navigate
        ? `<button class="title" data-act="navigate" data-path="${esc(c.navigate)}">${titleInner}</button>`
        : `<div class="title">${titleInner}</div>`)
      : "";
    if (c.groups) {
      const groups = c.groups.map((g) => {
        const name = g.navigate
          ? `<button class="gname" data-act="navigate" data-path="${esc(g.navigate)}">${esc(g.title)}<ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button>`
          : `<div class="gname">${esc(g.title)}</div>`;
        return `<section>${name}<div class="rows">${(g.rows || []).map((r) => this._row(r)).join("")}</div></section>`;
      }).join("");
      this._markup = `<style>${STYLE}${STATUS_STYLE}</style>
        <div class="card grouped">${title}<div class="gwrap"><div class="groups">${groups}</div></div></div>`;
      return;
    }
    this._markup = `<style>${STYLE}${STATUS_STYLE}</style>
      <div class="card">${title}<div class="rows">${c.rows.map((r) => this._row(r)).join("")}</div></div>`;
  }
}

/* ---------- humidity ---------- */

const HUM_COLORS = ["#6ea8e0", "#a98be0", "#5fb88a", "#e8975a", "#e0c46e", "#e06e9b"];
const HUM_RANGES = {
  day: { label: "24 u", ms: 86400000, period: "5minute", step: 300000 },
  week: { label: "7 d", ms: 7 * 86400000, period: "hour", step: 3600000 },
  month: { label: "30 d", ms: 30 * 86400000, period: "day", step: 86400000 },
};

const HUMIDITY_STYLE = `
  .card.hum { padding: 14px 18px 10px; display: flex; flex-direction: column; gap: 10px; }
  .hhead { display: flex; align-items: flex-start; gap: 12px; }
  .hhead .ic {
    flex: none; width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center;
    background: var(--hp-quiet); color: var(--hp-muted);
  }
  .hhead.go .ic { background: color-mix(in srgb, var(--hp-good) 20%, transparent); color: var(--hp-good); }
  .hhead.wait .ic { background: color-mix(in srgb, var(--hp-warn) 18%, transparent); color: var(--hp-warn); }
  .hhead .t { min-width: 0; flex: 1; }
  .hhead .t b { display: block; font-size: 15px; font-weight: 500; }
  .hhead .t small { display: block; margin-top: 2px; font-size: 12.5px; color: var(--hp-muted); line-height: 1.4; }
  /* one row per room: name, a small trend line against outside, the value now */
  .hwrap { container-type: inline-size; }
  /* one column, so every trend line gets the full card width */
  .hrows { display: grid; grid-template-columns: 1fr; }
  .hrow, .haxis {
    display: grid; grid-template-columns: minmax(88px, 8.5em) minmax(60px, 1fr) 6.6em; align-items: center;
    column-gap: 14px; width: 100%; padding: 7px 6px; border-top: 1px solid var(--hp-line); border-radius: 0;
  }
  .haxis { padding-top: 2px; padding-bottom: 0; border-top: 0; }
  .haxis .ax { position: relative; height: 14px; font-size: 11px; color: var(--hp-muted); }
  .haxis .ax span { position: absolute; top: 0; transform: translateX(-50%); white-space: nowrap; }
  .haxis .ax span:first-child { transform: none; }
  .hrow:hover { background: var(--hp-quiet); }
  .hrow .n { min-width: 0; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hrow .n small { display: block; font-size: 12px; color: var(--hp-muted); }
  .hrow.helps .n small { color: var(--hp-good); }
  .hrow svg { display: block; width: 100%; height: 64px; overflow: visible; }
  /* RH zones: 40-60 % healthy, 60-70 % dust mites thrive, above 70 % mould risk, below 30 % too dry */
  .hrow .z-good { fill: color-mix(in srgb, var(--hp-good) 17%, transparent); }
  .hrow .z-mites { fill: color-mix(in srgb, var(--hp-warn) 20%, transparent); }
  .hrow .z-mould { fill: color-mix(in srgb, var(--hp-bad) 22%, transparent); }
  .hrow .z-dry { fill: color-mix(in srgb, var(--hp-warn) 9%, transparent); }
  .hrow .grid { stroke: var(--hp-line); stroke-width: 1; }
  .hrow .v.mites, .hrow .v small.mites { color: var(--hp-warn); }
  .hrow .v.mould, .hrow .v small.mould { color: var(--hp-bad); }
  .hrow .v small.good { color: var(--hp-good); }
  .hfoot .key b { display: inline-block; width: 9px; height: 9px; margin: 0 4px 0 0; border-radius: 2px; }
  /* window open (tap "Raam staat open") until the "Raam mag dicht" push */
  .hrow .win { fill: var(--hp-win); fill-opacity: .22; }
  .hrow .win-edge { stroke: var(--hp-win); stroke-opacity: .8; stroke-width: 1; }
  .hfoot .key i { display: inline-block; width: 9px; height: 11px; margin: 0 4px -1px 0; border-radius: 2px;
    background: color-mix(in srgb, var(--hp-win) 30%, transparent); box-shadow: inset 1px 0 0 var(--hp-win), inset -1px 0 0 var(--hp-win); }
  .hrow .out { stroke: var(--hp-muted); stroke-opacity: .55; stroke-dasharray: 3 3; }
  .hrow .out-own { stroke: var(--hp-muted); }
  .hrow .v { text-align: right; font-size: 17px; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .hrow .v small { display: block; font-size: 11.5px; color: var(--hp-muted); }
  .hrow.outside .n { color: var(--hp-muted); }
  .hfoot { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;
    font-size: 12px; color: var(--hp-muted); }
  .seg { display: inline-flex; padding: 2px; border-radius: 9px; background: var(--hp-quiet); }
  .seg button { padding: 3px 9px; border-radius: 7px; font-size: 12px; color: var(--hp-muted); text-align: center; }
  .seg button.sel { background: var(--hp-surface); color: var(--hp-text); box-shadow: 0 1px 2px rgba(0,0,0,.25); }
`;

/*
 * custom:house-humidity-card: humidity per room against the air outside, with the ventilation advice.
 *   entity:       the advice sensor (default sensor.ventilation_advice, a trigger template in
 *                 includes/template.yaml); its `rooms` attribute gives the rooms and their sensors
 *   outdoor_humidity / outdoor_temperature: outdoor sensors for the chart (weather station)
 *   timer:        the "window is open" timer of the ventilation reminder; its active periods (tap on
 *                 "Raam staat open" until the "Raam mag dicht" push) are marked on the trend lines
 *   rooms:        optional [{ name, humidity, temperature }] to override the rooms from the sensor
 *   range:        day | week | month (initial range of the trend lines)
 * Each room gets one row: its RH now with g/m³, and a small trend line of its RH against outside
 * (dashed) over the chosen range, on the RH zones (40-60 % healthy, 60-70 % dust mites, above 70 % mould
 * risk, below 30 % too dry) with a shared time axis; the right column gives the time spent in the worst zone. The lines read long-term statistics
 * (5-minute, hourly or daily means), with state history as fallback.
 */
class HouseHumidityCard extends HousePanelBase {
  setConfig(config) {
    this._config = {
      entity: "sensor.ventilation_advice",
      outdoor_humidity: "sensor.bunderhome_weerstation_ws_2902c_humidity",
      outdoor_temperature: "sensor.bunderhome_weerstation_ws_2902c_temp",
      timer: "timer.ventilation_window",
      ...config,
    };
    this._range = HUM_RANGES[this._config.range] ? this._config.range : "day";
    this._data = null;
    this._dataKey = "";
    this.shadowRoot.addEventListener("click", (ev) => {
      const el = ev.composedPath().find((n) => n.dataset?.hum);
      if (!el) return;
      const [kind, value] = el.dataset.hum.split(":");
      if (kind === "range" && value !== this._range) { this._range = value; this._data = null; this._render(); this._load(); }
    });
    if (this._hass) this._render();
  }

  getGridOptions() { return { columns: "full", rows: "auto" }; }

  getCardSize() { return 5; }

  connectedCallback() {
    clearInterval(this._tick);
    this._tick = setInterval(() => this._load(), 10 * 60000);
    /* a host that re-renders (mobile panel) moves this card around: only refetch stale data */
    if (this._hass && Date.now() - (this._loadedAt || 0) > 10 * 60000) this._load();
  }

  disconnectedCallback() { clearInterval(this._tick); }

  _watched() {
    const c = this._config;
    return [c.entity, c.timer, c.outdoor_humidity, c.outdoor_temperature];
  }

  set hass(hass) {
    const first = !this._hass;
    const timer = this._config && this._hass?.states[this._config.timer]?.state;
    super.hass = hass;
    if (!this._config) return;
    /* reload on start, and when the window timer starts or ends so its mark appears at once */
    if (first || (timer !== undefined && hass.states[this._config.timer]?.state !== timer)) this._load();
  }

  get hass() { return this._hass; }

  /* rooms with their sensors: from the card config, else from the advice sensor */
  _rooms() {
    const c = this._config;
    const advice = this._hass?.states[c.entity]?.attributes.rooms || [];
    const list = c.rooms
      ? c.rooms.map((r) => ({ name: r.name, rh_entity: r.humidity, t_entity: r.temperature }))
      : advice.map((r) => ({ name: r.name, rh_entity: r.rh_entity, t_entity: r.t_entity, key: r.key }));
    return list.map((r, i) => ({
      ...r, color: HUM_COLORS[i % HUM_COLORS.length],
      live: advice.find((a) => a.rh_entity === r.rh_entity),
    }));
  }

  _series() {
    const c = this._config;
    return [
      ...this._rooms().map((r) => ({ name: r.name, rh: r.rh_entity, t: r.t_entity, color: r.color })),
      { name: "Buiten", rh: c.outdoor_humidity, t: c.outdoor_temperature, color: "var(--hp-muted)", outside: true },
    ];
  }

  async _load() {
    const h = this._hass;
    if (!h || !this._config || this._loading) return;
    const series = this._series();
    if (series.length < 2) return;
    const range = HUM_RANGES[this._range];
    const key = `${this._range}|${series.map((s) => s.rh).join(",")}`;
    this._loading = true;
    try {
      const end = new Date();
      const start = new Date(end.getTime() - range.ms);
      const ids = [...new Set(series.flatMap((s) => [s.rh, s.t]).filter(Boolean))];
      const stats = await h.callWS({
        type: "recorder/statistics_during_period",
        start_time: start.toISOString(), end_time: end.toISOString(),
        statistic_ids: ids, period: range.period, types: ["mean"],
      });
      /* sensors without statistics: bucket their state history into the same periods */
      const missing = ids.filter((id) => !(stats[id] || []).length);
      if (missing.length) {
        const hist = await h.callWS({
          type: "history/history_during_period",
          start_time: start.toISOString(), end_time: end.toISOString(), entity_ids: missing,
          minimal_response: true, no_attributes: true, significant_changes_only: false,
        });
        for (const id of missing) {
          const buckets = new Map();
          for (const p of hist[id] || []) {
            const v = Number(p.s);
            if (!Number.isFinite(v)) continue;
            const t = Math.floor(((p.lu ?? p.lc) * 1000) / range.step) * range.step;
            const b = buckets.get(t) || { sum: 0, n: 0 };
            b.sum += v; b.n += 1;
            buckets.set(t, b);
          }
          stats[id] = [...buckets.entries()].map(([t, b]) => ({ start: t, mean: b.sum / b.n }));
        }
      }
      const byId = {};
      for (const id of ids) {
        byId[id] = new Map((stats[id] || []).map((p) => [Math.floor(new Date(p.start).getTime() / range.step) * range.step, p.mean]));
      }
      const times = [...new Set(ids.flatMap((id) => [...byId[id].keys()]))].sort((a, b) => a - b);
      /* window periods: "Raam staat open" tapped (timer starts) until the "Raam mag dicht" push (timer ends) */
      const windows = [];
      if (this._config.timer) {
        try {
          const th = await h.callWS({
            type: "history/history_during_period",
            start_time: start.toISOString(), end_time: end.toISOString(), entity_ids: [this._config.timer],
            minimal_response: true, no_attributes: true, significant_changes_only: false,
          });
          let open = null;
          for (const p of th[this._config.timer] || []) {
            const t = Math.max(start.getTime(), (p.lc ?? p.lu) * 1000);
            const running = p.s === "active" || p.s === "paused";
            if (running && open === null) open = t;
            else if (!running && open !== null) { windows.push([open, t]); open = null; }
          }
          if (open !== null) windows.push([open, null]);
        } catch (err) {
          console.warn("house-humidity-card: window history failed", err);
        }
      }
      this._data = { start: start.getTime(), end: end.getTime(), times, byId, windows };
      this._dataKey = key;
      this._loadedAt = Date.now();
    } catch (err) {
      console.warn("house-humidity-card: history failed", err);
      if (this._dataKey !== key) this._data = null;
      this._loadedAt = Date.now() - 9 * 60000; // retry in a minute
    }
    this._loading = false;
    this._render();
  }

  /* values per series for the current unit, aligned on the shared bucket times */
  /* RH per series on the shared bucket times */
  _points() {
    const d = this._data;
    if (!d) return null;
    return this._series().map((s) => {
      const rh = d.byId[s.rh] || new Map();
      return { ...s, vals: d.times.map((ts) => { const v = rh.get(ts); return Number.isFinite(v) ? v : null; }) };
    });
  }

  /* time ticks for the shared axis: every 6 h (24 u), each midnight (7 d), every 7th midnight (30 d) */
  _ticks() {
    const d = this._data;
    if (!d) return [];
    const out = [];
    const t = new Date(d.start);
    t.setMinutes(0, 0, 0);
    const fmt = (o) => new Intl.DateTimeFormat(lang(), o);
    if (this._range === "day") {
      t.setHours(Math.ceil((t.getHours() + (d.start > t.getTime() ? 1 : 0)) / 6) * 6);
      for (; t.getTime() < d.end; t.setHours(t.getHours() + 6)) {
        out.push({ ts: t.getTime(), label: fmt({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(t) });
      }
    } else {
      t.setHours(24, 0, 0, 0);
      const every = this._range === "week" ? 1 : 7;
      for (let i = 0; t.getTime() < d.end; t.setDate(t.getDate() + 1), i++) {
        if (i % every) continue;
        out.push({ ts: t.getTime(), label: this._range === "week"
          ? fmt({ weekday: "short" }).format(t) : fmt({ day: "numeric", month: "short" }).format(t) });
      }
    }
    return out;
  }

  /* how long a room spent in the unhealthy zones over the range, from its bucketed means */
  _zoneTime(p) {
    const step = HUM_RANGES[this._range].step;
    const v = (p?.vals || []).filter(Number.isFinite);
    if (!v.length || p.outside) return { text: "", cls: "" };
    const dur = (n) => {
      const ms = n * step;
      if (ms < 3600e3) return `${Math.max(5, Math.round(ms / 60000 / 5) * 5)} min`;
      if (ms < 48 * 3600e3) return `${Math.round(ms / 3600e3)} u`;
      return `${fmtNumber(this._hass, ms / 86400e3, 1)} d`;
    };
    const mould = v.filter((x) => x > 70).length;
    const mites = v.filter((x) => x > 60).length;
    const dry = v.filter((x) => x < 30).length;
    if (mould) return { text: `${dur(mould)} schimmelrisico`, cls: "mould" };
    if (mites) return { text: `${dur(mites)} te vochtig`, cls: "mites" };
    if (dry) return { text: `${dur(dry)} te droog`, cls: "mites" };
    return { text: "altijd gezond", cls: "good" };
  }

  /* a trend line: the room (solid), outside (dashed), the RH zones and time grid; one y-scale for all rows */
  _spark(p, outside, lo, hi, ticks) {
    const d = this._data;
    if (!d || !d.times.length) return "<svg></svg>";
    const W = 100; const H = 64;
    const x = (ts) => (W * (ts - d.start)) / (d.end - d.start);
    const y = (v) => H - (H * (v - lo)) / (hi - lo);
    const gaps = HUM_RANGES[this._range].step * 3;
    const path = (vals) => {
      let out = ""; let prev = null;
      vals.forEach((v, i) => {
        if (!Number.isFinite(v)) return;
        const ts = d.times[i];
        out += `${prev === null || ts - prev > gaps ? "M" : "L"}${x(ts).toFixed(2)},${y(v).toFixed(2)}`;
        prev = ts;
      });
      return out;
    };
    const line = (vals, attrs) => `<path d="${path(vals)}" fill="none" vector-effect="non-scaling-stroke" stroke-linejoin="round" ${attrs}/>`;
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
      ${p.outside ? "" : [["z-mould", 70, hi], ["z-mites", 60, 70], ["z-good", 40, 60], ["z-dry", lo, 30]]
        .filter(([, a, b]) => b > a)
        .map(([cls, a, b]) => `<rect class="${cls}" x="0" width="${W}" y="${y(b).toFixed(2)}" height="${(y(a) - y(b)).toFixed(2)}"/>`).join("")}
      ${(ticks || []).map((t) => `<line class="grid" x1="${x(t.ts).toFixed(2)}" x2="${x(t.ts).toFixed(2)}" y1="0" y2="${H}" vector-effect="non-scaling-stroke"/>`).join("")}
      ${(d.windows || []).map(([a, b]) => {
        const x0 = x(a); const x1 = x(b ?? d.end);
        return `<rect class="win" x="${x0.toFixed(2)}" width="${Math.max(0.2, x1 - x0).toFixed(2)}" y="0" height="${H}"/>
          <line class="win-edge" x1="${x0.toFixed(2)}" x2="${x0.toFixed(2)}" y1="0" y2="${H}" vector-effect="non-scaling-stroke"/>
          ${b ? `<line class="win-edge" x1="${x1.toFixed(2)}" x2="${x1.toFixed(2)}" y1="0" y2="${H}" vector-effect="non-scaling-stroke"/>` : ""}`;
      }).join("")}
      ${outside && !p.outside ? line(outside.vals, 'class="out" stroke-width="1.2"') : ""}
      ${p.outside ? line(p.vals, 'class="out-own" stroke-width="1.8"') : line(p.vals, `stroke="${p.color}" stroke-width="1.8"`)}</svg>`;
  }


  _advice() {
    const h = this._hass;
    const c = this._config;
    const st = h.states[c.entity];
    const a = st?.attributes || {};
    const rooms = a.rooms || [];
    const names = (list) => {
      const n = list.map((r) => r.name.replace(/^./, (ch) => ch.toLowerCase()));
      return n.length > 1 ? `${n.slice(0, -1).join(", ")} en ${n[n.length - 1]}` : n.join("");
    };
    const out = `${fmtNumber(h, a.ah_out, 1)} g/m³`;
    const timer = h.states[c.timer];
    if (timer?.state === "active" && timer.attributes.finishes_at) {
      const at = new Intl.DateTimeFormat(lang(h), { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
        .format(new Date(timer.attributes.finishes_at));
      return { cls: "go", icon: "mdi:window-open-variant", text: "Het raam staat open",
        sub: `Je krijgt een seintje zodra de vochtigheid niet meer daalt, uiterlijk om ${at}.` };
    }
    switch (st?.state) {
      case "verluchten": {
        const helps = rooms.filter((r) => r.helps);
        const up = helps.filter((r) => r.floor !== 0);
        // Same estimate as the morning push of automation.climate_ventilation_advice: the excess
        // over outside decays at ~0.09/min (fitted 18 Dec 2026), capped at the close-reminder maximum.
        const excess = Math.max(0.31, ...helps.map((r) => r.ah - a.ah_out));
        const tOut = Number(a.t_out);
        const max = tOut < 5 ? 20 : tOut < 12 ? 30 : 45;
        const min = Math.min(max, Math.max(10, Math.ceil(Math.log(excess / 0.3) / 0.09 / 5) * 5));
        const how = up.length
          ? `Zet de ramen ongeveer ${min} minuten tegen elkaar open, met de slaapkamerdeuren open.`
          : `Zet daar ongeveer ${min} minuten een raam of deur open.`;
        return { cls: "go", icon: "mdi:window-open-variant", text: `Verluchten helpt: ${names(helps)}`,
          sub: `Buiten is de lucht droger (${out}), dus verluchten haalt het vocht naar buiten. ${how}` };
      }
      case "helpt_niet": {
        // Humid by RH, but the air indoors holds no more water than outside (g/m³). After airing
        // that is the normal end state: the RH stays high only because the rooms are cool.
        const humid = rooms.filter((r) => r.humid);
        const es = (t) => 6.112 * Math.exp((17.67 * t) / (t + 243.5));
        const warm = 18;
        const cool = humid.filter((r) => r.t < warm);
        const ended = timer?.state === "idle" && Date.now() - new Date(timer.last_changed).getTime() < 3 * 3600e3;
        const text = ended ? "Verlucht, meer verluchten helpt nu niet" : "Vochtig, maar verluchten helpt nu niet";
        const ts = cool.map((r) => r.t);
        const at = (r) => Math.round((r.rh1 ?? r.rh) * es(r.t) / es(warm));
        const sub = cool.length
          ? `${cap(names(humid))} ${humid.length > 1 ? "zitten" : "zit"} boven ${a.room_limit ?? 55} %, maar binnen zit al even weinig vocht in de lucht als buiten (${out}). `
            + `Het percentage blijft hoog omdat het er koel is (${fmtNumber(h, Math.min(...ts), 0)}${ts.length > 1 && Math.round(Math.min(...ts)) !== Math.round(Math.max(...ts)) ? `–${fmtNumber(h, Math.max(...ts), 0)}` : ""} °C): `
            + `bij ${warm} °C zou dat ${Math.max(...cool.map(at))} % zijn. Opwarmen helpt dus, verluchten niet.`
          : `${cap(names(humid))} boven ${a.room_limit ?? 55} %, maar buiten is de lucht even vochtig (${out}). Wacht op drogere lucht.`;
        return { cls: "wait", icon: "mdi:window-closed-variant", text, sub };
      }
      case "ok":
        return { cls: "", icon: "mdi:check", text: "Geen verluchting nodig",
          sub: `Geen kamer zit boven ${a.room_limit ?? 55} % (ideaal is rond 50 %).` };
      default:
        return { cls: "", icon: "mdi:help-circle-outline", text: "Verluchtingsadvies onbekend", sub: "De vochtigheidssensoren geven nu geen waarde." };
    }
  }

  _render() {
    const h = this._hass;
    if (!h || !this._config) return;
    const c = this._config;
    const ad = this._advice();
    const advice = h.states[c.entity]?.attributes || {};
    const pts = this._points();
    const outsidePts = pts?.find((p) => p.outside);
    /* fixed scale from 25 to 100 % so the zones keep their place and outside (often 85-100 %) fits */
    const all = (pts || []).flatMap((p) => p.vals).filter(Number.isFinite);
    const lo = Math.min(25, ...all); const hi = 100;
    const ticks = this._ticks();
    const zone = (rh) => (rh > 70 ? "mould" : rh > 60 ? "mites" : "");
    const row = ({ cls, entity, name, sub, rh, p }) => {
      const zt = this._zoneTime(p);
      return `<button class="hrow ${cls}" data-act="more-info" data-entity="${esc(entity)}">
        <span class="n">${esc(name)}<small>${sub}</small></span>
        ${p ? this._spark(p, outsidePts, lo, hi, ticks) : "<svg></svg>"}
        <span class="v ${cls === "outside" ? "" : zone(rh)}">${fmtNumber(h, rh, 0)} %<small class="${zt.cls}">${esc(zt.text)}</small></span></button>`;
    };
    const d = this._data;
    const axis = d && ticks.length ? `<div class="haxis"><span></span><div class="ax">${ticks
      .map((t) => `<span style="left:${((100 * (t.ts - d.start)) / (d.end - d.start)).toFixed(2)}%">${esc(t.label)}</span>`).join("")}</div><span></span></div>` : "";
    const rows = this._rooms().map((r, i) => {
      const live = r.live;
      const sub = live?.helps ? "verluchten helpt"
        : live ? `${fmtNumber(h, live.ah, 1)} g/m³` : "";
      return row({ cls: live?.helps ? "helps" : "", entity: r.rh_entity, name: r.name, sub,
        rh: live ? live.rh : Number(h.states[r.rh_entity]?.state), p: pts?.[i] });
    });
    const outRh = Number(h.states[c.outdoor_humidity]?.state);
    rows.push(row({ cls: "outside", entity: c.outdoor_humidity, name: "Buiten",
      sub: advice.ah_out !== undefined ? `${fmtNumber(h, advice.ah_out, 1)} g/m³${advice.outdoor_source === "forecast" ? " · voorspelling" : ""}` : "",
      rh: Number.isFinite(outRh) ? outRh : advice.rh_out, p: outsidePts }));
    const seg = Object.entries(HUM_RANGES).map(([k, r]) =>
      `<button class="${k === this._range ? "sel" : ""}" data-hum="range:${k}">${esc(r.label)}</button>`).join("");
    this._markup = `<style>${STYLE}${HUMIDITY_STYLE}:host{--hp-good:#5fb88a;--hp-warn:#e8975a;--hp-bad:#e06e6e;--hp-win:#e0d36e;}</style>
      <div class="card hum">
        <button class="hhead ${ad.cls}" data-act="more-info" data-entity="${esc(c.entity)}">
          <span class="ic"><ha-icon icon="${ad.icon}"></ha-icon></span>
          <span class="t"><b>${esc(ad.text)}</b><small>${esc(ad.sub)}</small></span></button>
        <div class="hwrap"><div class="hrows">${rows.join("")}${axis}</div></div>
        <div class="hfoot"><span class="key"><b style="background:color-mix(in srgb,var(--hp-good) 45%,transparent)"></b>40–60 % gezond ·
          <b style="background:color-mix(in srgb,var(--hp-warn) 45%,transparent)"></b>60–70 % te vochtig (huisstofmijt) ·
          <b style="background:color-mix(in srgb,var(--hp-bad) 45%,transparent)"></b>&gt; 70 % schimmelrisico · rechts: hoe lang in de slechtste zone ·
          stippellijn = buiten${this._data?.windows?.length ? " · <i></i>raam open tot ‘mag dicht’" : ""}</span><div class="seg">${seg}</div></div>
      </div>`;
  }
}

const define = (tag, cls, name, description) => {
  if (!customElements.get(tag)) customElements.define(tag, cls);
  window.customCards = window.customCards || [];
  if (!window.customCards.some((c) => c.type === tag)) {
    window.customCards.push({ type: tag, name, description });
  }
};

define("house-rooms-card", HouseRoomsCard, "Huis: kamers", "Kamers met temperatuur en lichtzones");
define("house-actions-card", HouseActionsCard, "Huis: bediening", "Huisacties, slaapstand, verwarming, modi");
define("house-status-card", HouseStatusCard, "Huis: status", "Rustige rijen met label en waarde");
define("house-humidity-card", HouseHumidityCard, "Huis: luchtvochtigheid", "Verluchtingsadvies en vochtigheid per kamer tegenover buiten");

console.info(`%c house-panel ${VERSION} `, "background:#f0b453;color:#1c1c1c;border-radius:3px");

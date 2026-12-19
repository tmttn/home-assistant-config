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
 *   custom:house-humidity-card ventilation advice, judgement of the last airings, 7-day health per room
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

/* absolute humidity (g/m³) from temperature (°C) and relative humidity (%), as in the advice sensor */
const humEs = (t) => 6.112 * Math.exp((17.67 * t) / (t + 243.5));
const humAh = (t, rh) => (humEs(t) * rh * 2.1674) / (273.15 + t);

const HUMIDITY_STYLE = `
  .card.hum { padding: 14px 18px 12px; display: flex; flex-direction: column; gap: 14px; }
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
  .hsec { display: flex; flex-direction: column; gap: 8px; }
  .hsec > h4 { margin: 0; font-size: 12px; font-weight: 500; letter-spacing: .04em; text-transform: uppercase; color: var(--hp-muted); }
  .hsec > h4 small { text-transform: none; letter-spacing: 0; font-weight: 400; }
  /* the last airing: a small before/after chart and three verdicts */
  .air { display: grid; grid-template-columns: minmax(0, 300px) minmax(0, 1fr); gap: 18px; align-items: center; }
  .hwrap { container-type: inline-size; }
  @container (max-width: 560px) { .air { grid-template-columns: 1fr; } }
  .air .chart { position: relative; }
  .air svg { display: block; width: calc(100% - 44px); height: 110px; overflow: visible; }
  .air .win { fill: var(--hp-win); fill-opacity: .18; }
  .air .out { stroke: var(--hp-muted); stroke-dasharray: 3 3; }
  .air .axis { width: calc(100% - 44px); display: flex; justify-content: space-between; font-size: 11px; color: var(--hp-muted); margin-top: 3px; }
  .air .lbl { position: absolute; font-size: 11px; color: var(--hp-muted); transform: translateY(-50%); right: 0; }
  .air .key { display: flex; flex-wrap: wrap; gap: 4px 10px; font-size: 11.5px; color: var(--hp-muted); margin-top: 6px; }
  .air .key i { display: inline-block; width: 10px; height: 2px; margin: 0 4px 3px 0; vertical-align: middle; }
  .verd { display: flex; flex-direction: column; gap: 10px; }
  .verd > div:not(.when) { display: grid; grid-template-columns: 22px 1fr; gap: 8px; align-items: start; }
  .verd ha-icon { --mdc-icon-size: 20px; color: var(--hp-muted); }
  .verd .good ha-icon { color: var(--hp-good); }
  .verd .warn ha-icon { color: var(--hp-warn); }
  .verd b { display: block; font-size: 14px; font-weight: 500; }
  .verd small { display: block; font-size: 12.5px; color: var(--hp-muted); line-height: 1.4; }
  .when { font-size: 12.5px; color: var(--hp-muted); }
  .older { display: flex; flex-direction: column; }
  .older div { display: flex; justify-content: space-between; gap: 10px; padding: 6px 2px; border-top: 1px solid var(--hp-line);
    font-size: 13px; }
  .older span:last-child { color: var(--hp-muted); text-align: right; }
  /* health per room: a block per day (daily mean, so a shower does not count), the verdict and the value now */
  .hrow {
    display: grid; grid-template-columns: minmax(88px, 8.5em) auto minmax(0, 1fr) auto; align-items: center;
    column-gap: 14px; width: 100%; padding: 8px 4px; border-top: 1px solid var(--hp-line); border-radius: 0;
  }
  .hrow:hover { background: var(--hp-quiet); }
  .hrow .n { min-width: 0; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  /* 30–80 % scale: healthy band 40–60, ideal 50, dot = week mean, ring = same air at 18 °C */
  .rbar { position: relative; display: block; width: 170px; height: 30px; }
  .rbar .lab { top: 18px; transform: translateX(-50%); font-size: 10.5px; font-style: normal; color: var(--hp-muted); font-variant-numeric: tabular-nums; }
  .rbar i { position: absolute; display: block; }
  .rbar::before { content: ""; position: absolute; left: 0; right: 0; top: 7px; height: 2px; border-radius: 1px; background: var(--hp-line); }
  .rbar .band { left: 20%; width: 40%; top: 5px; height: 6px; border-radius: 3px; background: color-mix(in srgb, var(--hp-good) 35%, transparent); }
  .rbar .ideal { left: 40%; top: 2px; width: 2px; height: 12px; margin-left: -1px; border-radius: 1px; background: var(--hp-good); }
  .rbar .span { top: 7px; height: 2px; background: repeating-linear-gradient(90deg, var(--hp-muted) 0 3px, transparent 3px 5px); }
  .rbar .ring { top: 3px; width: 10px; height: 10px; margin-left: -5px; border-radius: 50%; box-sizing: border-box; border: 2px solid var(--hp-muted); }
  .rbar .dot { top: 2px; width: 12px; height: 12px; margin-left: -6px; border-radius: 50%; background: var(--hp-warn); box-shadow: 0 0 0 2px var(--hp-surface); }
  .rbar .dot.good { background: var(--hp-good); }
  .rbar .dot.cool { background: var(--hp-cool); }
  .rbar .dot.mould { background: var(--hp-bad); }
  .hrow .s { font-size: 12.5px; color: var(--hp-muted); min-width: 0; }
  .hrow .s.mites { color: var(--hp-warn); }
  .hrow .s.mould { color: var(--hp-bad); }
  .hrow .s.good { color: var(--hp-good); }
  .hrow .s.cool { color: var(--hp-cool); }
  .hrow .v { text-align: right; font-size: 15px; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .hrow .v small { display: block; font-size: 11.5px; color: var(--hp-muted); }
  .hfoot { font-size: 11.5px; color: var(--hp-muted); line-height: 1.5; }
  .hfoot b { display: inline-block; width: 9px; height: 9px; margin: 0 4px 0 0; border-radius: 2px; vertical-align: baseline; }
  @container (max-width: 520px) {
    .hrow { grid-template-columns: 1fr auto; row-gap: 4px; }
    .hrow .rbar { grid-column: 1 / -1; width: 100%; }
    .hrow .s { grid-column: 1 / -1; }
    .hrow .v { grid-row: 1; grid-column: 2; }
  }
`;

/*
 * custom:house-humidity-card: is the house healthy, and does airing work? Three parts:
 *   1. the ventilation advice (sensor.ventilation_advice), with the best hour to air today from the
 *      hourly forecast when a room needs it;
 *   2. the last airing: every "Raam staat open" tap until "Raam is dicht" is confirmed (timer active,
 *      then paused from the "Raam mag dicht" push until the confirmation cancels it) is judged from 5-minute statistics in absolute humidity (g/m³), which unlike RH does not move
 *      with temperature: did it work (share of the indoor excess over outside that went), was it long
 *      enough (still drying when it ended) or too long (no more drying for 10+ minutes, the house only
 *      cooled), and was it a good moment (outside air that day was not clearly drier at another hour);
 *   3. health per room over 7 days, from DAILY MEANS so a shower or a short peak never counts: the
 *      mean RH against the 40-60 % band and the 50 % ideal, the RH the same air would have at 18 °C,
 *      and the cause: water from inside (more g/m³ than outside, airing helps) or only a cool room
 *      (warming helps); mould risk when a day was above 70 % or the estimated wall RH reached 80 %
 *      (EN ISO 13788).
 * Config: entity (advice sensor), outdoor_humidity / outdoor_temperature (weather station), timer
 * (window timer), weather (hourly forecast for the best hour), rooms (optional override).
 */
class HouseHumidityCard extends HousePanelBase {
  setConfig(config) {
    this._config = {
      entity: "sensor.ventilation_advice",
      outdoor_humidity: "sensor.bunderhome_weerstation_ws_2902c_humidity",
      outdoor_temperature: "sensor.bunderhome_weerstation_ws_2902c_temp",
      timer: "timer.ventilation_window",
      weather: "weather.home",
      ...config,
    };
    this._data = null;
    if (this._hass) this._render();
  }

  getGridOptions() { return { columns: "full", rows: "auto" }; }

  getCardSize() { return 6; }

  connectedCallback() {
    clearInterval(this._tick);
    this._tick = setInterval(() => this._load(), 10 * 60000);
    /* a host that re-renders (mobile panel) moves this card around: only refetch stale data */
    if (this._hass && Date.now() - (this._loadedAt || 0) > 10 * 60000) this._load();
    this._subscribe();
  }

  disconnectedCallback() {
    clearInterval(this._tick);
    this._unsub?.then((u) => u?.()).catch(() => {});
    this._unsub = null;
  }

  _watched() {
    const c = this._config;
    return [c.entity, c.timer];
  }

  set hass(hass) {
    const first = !this._hass;
    const timer = this._config && this._hass?.states[this._config.timer]?.state;
    super.hass = hass;
    if (!this._config) return;
    if (first) this._subscribe();
    /* reload on start, and when the window timer starts or ends so the airing is judged at once */
    if (first || (timer !== undefined && hass.states[this._config.timer]?.state !== timer)) this._load();
  }

  get hass() { return this._hass; }

  /* hourly forecast, for the best hour to air today */
  _subscribe() {
    const h = this._hass;
    if (!h?.connection || this._unsub || !this._config?.weather || !h.states[this._config.weather]) return;
    this._unsub = h.connection.subscribeMessage((ev) => { this._forecast = ev.forecast || []; this._render(); },
      { type: "weather/subscribe_forecast", entity_id: this._config.weather, forecast_type: "hourly" })
      .catch((err) => { console.warn("house-humidity-card: forecast failed", err); return null; });
  }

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

  async _stats(ids, start, end, period) {
    const res = await this._hass.callWS({
      type: "recorder/statistics_during_period",
      start_time: new Date(start).toISOString(), end_time: new Date(end).toISOString(),
      statistic_ids: ids, period, types: ["mean"],
    });
    const out = {};
    for (const id of ids) out[id] = (res[id] || []).map((p) => [new Date(p.start).getTime(), p.mean]).filter(([, v]) => Number.isFinite(v));
    return out;
  }

  async _load() {
    const h = this._hass;
    const c = this._config;
    if (!h || !c || this._loading) return;
    const rooms = this._rooms();
    if (!rooms.length) return;
    this._loading = true;
    try {
      const now = Date.now();
      const ids = [...new Set([...rooms.flatMap((r) => [r.rh_entity, r.t_entity]), c.outdoor_humidity, c.outdoor_temperature].filter(Boolean))];
      /* airings: timer runs over the last 30 days */
      const sessions = [];
      const th = await h.callWS({
        type: "history/history_during_period",
        start_time: new Date(now - 30 * 86400e3).toISOString(), end_time: new Date(now).toISOString(),
        entity_ids: [c.timer], minimal_response: true, no_attributes: true, significant_changes_only: false,
      });
      let open = null;
      for (const p of th[c.timer] || []) {
        const t = (p.lc ?? p.lu) * 1000;
        const running = p.s === "active" || p.s === "paused";
        if (running && open === null) open = t;
        else if (!running && open !== null) { sessions.push({ start: open, end: t }); open = null; }
      }
      if (open !== null) sessions.push({ start: open, end: null });
      const recent = sessions.slice(-5).reverse();
      /* 5-minute statistics around each airing (kept ~10 days), hourly ones after that */
      for (const s of recent) {
        const a = s.start - 20 * 60000; const b = Math.min(now, (s.end ?? now) + 30 * 60000);
        let st = await this._stats(ids, a, b, "5minute");
        if (!(st[c.outdoor_humidity] || []).length && !rooms.some((r) => (st[r.rh_entity] || []).length)) {
          st = await this._stats(ids, a - 3600e3, b + 3600e3, "hour");
          s.coarse = true;
        }
        s.series = st;
        /* outside air over that day, 07-22 h, to judge the moment */
        const day = new Date(s.start); day.setHours(7, 0, 0, 0);
        const dEnd = Math.min(now, day.getTime() + 15 * 3600e3);
        s.day = await this._stats([c.outdoor_humidity, c.outdoor_temperature], day.getTime(), dEnd, "hour");
      }
      /* daily means of the last 7 days for the health rows */
      const d0 = new Date(now); d0.setHours(0, 0, 0, 0);
      const daily = await this._stats(ids, d0.getTime() - 6 * 86400e3, now, "day");
      this._data = { sessions: recent, daily, day0: d0.getTime() - 6 * 86400e3 };
      this._loadedAt = Date.now();
    } catch (err) {
      console.warn("house-humidity-card: history failed", err);
      this._loadedAt = Date.now() - 9 * 60000; // retry in a minute
    }
    this._loading = false;
    this._render();
  }

  /* absolute humidity over time from an RH and a temperature series */
  _ahSeries(st, rh, t) {
    const T = new Map(st[t] || []);
    const temps = st[t] || [];
    return (st[rh] || []).map(([ts, v]) => {
      let tv = T.get(ts);
      if (!Number.isFinite(tv)) tv = temps.filter(([x]) => x <= ts).pop()?.[1] ?? temps[0]?.[1];
      return Number.isFinite(tv) ? [ts, humAh(tv, v)] : null;
    }).filter(Boolean);
  }

  /* value at a time: the last bucket that started at or before it */
  _at(series, ts) {
    let v = null;
    for (const [x, y] of series) { if (x <= ts) v = y; else break; }
    return v ?? series[0]?.[1] ?? null;
  }

  /* judge one airing: effect, duration and moment (see the class comment) */
  _judge(s) {
    const c = this._config;
    const st = s.series || {};
    const step = s.coarse ? 3600e3 : 300e3;
    const end = s.end ?? Date.now();
    const out = this._ahSeries(st, c.outdoor_humidity, c.outdoor_temperature);
    const outAt = (ts) => this._at(out, ts);
    const o0 = outAt(s.start);
    const rooms = this._rooms().map((r) => {
      const ah = this._ahSeries(st, r.rh_entity, r.t_entity);
      if (!ah.length || o0 === null) return null;
      const before = this._at(ah, s.start - step);
      /* sensors report late (Aqara on change), so read the end one bucket later */
      const after = this._at(ah, end + step);
      const during = ah.filter(([x]) => x >= s.start && x <= end + step).map(([, v]) => v);
      const peak = Math.max(before, ...during);
      const low = Math.min(before, ...during);
      const excess = before - o0;
      const tSeries = (st[r.t_entity] || []);
      const t0 = this._at(tSeries, s.start - step);
      const tLow = Math.min(t0, ...tSeries.filter(([x]) => x >= s.start && x <= end + 15 * 60000).map(([, v]) => v));
      /* when 90 % of the drop was reached */
      const goal = before - 0.9 * (before - low);
      const t90 = ah.find(([x, v]) => x >= s.start && v <= goal)?.[0] ?? end;
      const late = this._at(ah, end + step) - this._at(ah, end + step - 10 * 60000);
      return {
        name: r.name, color: r.color, ah, before, after, excess, cool: t0 - tLow,
        shower: peak - before >= 0.5, // a shower during the airing: its rise says nothing about airing
        removed: excess > 0 ? (before - after) / excess : 0,
        left: after - outAt(end), stillDropping: late <= -0.2, stalledFor: (end - t90) / 60000,
      };
    }).filter(Boolean);
    const needed = rooms.filter((r) => r.excess >= 0.5 && !r.shower);
    const mins = Math.round((end - s.start) / 60000);
    const res = { mins, rooms, needed, out, o0, cool: Math.max(0, ...rooms.map((r) => r.cool)) };
    if (!needed.length) {
      res.effect = { cls: "", icon: "mdi:information-outline", text: "Verluchten was niet nodig",
        sub: "Binnen zat al ongeveer even weinig vocht in de lucht als buiten." };
    } else {
      const share = needed.reduce((a, r) => a + Math.max(0, Math.min(1, r.removed)), 0) / needed.length;
      const pct = Math.round(share * 100);
      const list = needed.map((r) => `${r.name.replace(/^./, (ch) => ch.toLowerCase())} ${fmtNumber(this._hass, r.before, 1)} → ${fmtNumber(this._hass, r.after, 1)}`).join(", ");
      res.effect = share >= 0.6
        ? { cls: "good", icon: "mdi:check-circle", text: `Werkte: ${pct} % van het teveel aan vocht is weg`, sub: `g/m³ in de lucht: ${list} (buiten ${fmtNumber(this._hass, o0, 1)}).` }
        : share >= 0.3
          ? { cls: "warn", icon: "mdi:progress-check", text: `Werkte deels: ${pct} % van het teveel is weg`, sub: `g/m³ in de lucht: ${list} (buiten ${fmtNumber(this._hass, o0, 1)}).` }
          : { cls: "warn", icon: "mdi:close-circle-outline", text: `Werkte nauwelijks: ${pct} % van het teveel is weg`, sub: `g/m³ in de lucht: ${list} (buiten ${fmtNumber(this._hass, o0, 1)}). Zet ramen tegenover elkaar open voor doorstroming.` };
    }
    const shower = rooms.filter((r) => r.shower).map((r) => r.name.toLowerCase());
    if (shower.length) res.effect.sub += ` ${cap(shower.join(" en "))} niet meegeteld: daar werd tijdens het verluchten gedoucht.`;
    /* duration */
    const cool = res.cool >= 0.3 ? ` De kamers koelden ${fmtNumber(this._hass, res.cool, 1)} °C af.` : "";
    if (s.end === null) {
      const paused = this._hass.states[c.timer]?.state === "paused";
      res.duration = { cls: paused ? "warn" : "", icon: "mdi:timer-sand", text: `Raam staat ${mins} min open`,
        sub: paused ? "Het mag dicht. Bevestig met ‘Raam is dicht’ (melding of bovenaan deze kaart), dan telt de duur tot dan."
          : "Je krijgt een seintje zodra het vocht niet meer zakt." };
    } else if (needed.some((r) => r.stillDropping && r.left >= 0.4)) {
      const r = needed.find((x) => x.stillDropping && x.left >= 0.4);
      res.duration = { cls: "warn", icon: "mdi:timer-alert-outline", text: `Te kort (${mins} min)`,
        sub: `${cap(r.name.toLowerCase())} droogde nog toen het raam dichtging (nog ${fmtNumber(this._hass, r.left, 1)} g/m³ boven buiten).${cool}` };
    } else if (needed.length && Math.min(...needed.map((r) => r.stalledFor)) >= 10) {
      const extra = Math.round(Math.min(...needed.map((r) => r.stalledFor)) / 5) * 5;
      res.duration = { cls: "warn", icon: "mdi:timer-alert-outline", text: `Te lang (${mins} min)`,
        sub: `De laatste ${extra} min zakte het vocht niet meer, het huis koelde alleen af.${cool}` };
    } else {
      res.duration = { cls: needed.length ? "good" : "", icon: "mdi:timer-check-outline", text: `${needed.length ? "Goede duur" : "Duur"}: ${mins} min`,
        sub: `${needed.length ? "Het raam ging dicht toen het vocht uitgezakt was." : ""}${cool}`.trim() };
    }
    /* moment: was the outside air clearly drier at another hour that day (07-22 h)? */
    const dayOut = this._ahSeries(s.day || {}, c.outdoor_humidity, c.outdoor_temperature);
    const best = dayOut.reduce((m, p) => (!m || p[1] < m[1] ? p : m), null);
    if (needed.length && best && o0 !== null && o0 - best[1] >= 0.5) {
      const hh = new Intl.DateTimeFormat(lang(), { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(best[0]));
      const gainNow = needed.reduce((a, r) => a + r.excess, 0) / needed.length;
      const faster = Math.round(((gainNow + (o0 - best[1])) / gainNow - 1) * 100);
      res.moment = { cls: "warn", icon: "mdi:clock-alert-outline", text: `Rond ${hh} was een beter moment`,
        sub: `Buiten was de lucht toen droger (${fmtNumber(this._hass, best[1], 1)} tegen ${fmtNumber(this._hass, o0, 1)} g/m³): verluchten trekt dan ongeveer ${faster} % meer vocht weg.` };
    } else if (needed.length && o0 !== null) {
      res.moment = { cls: "good", icon: "mdi:clock-check-outline", text: "Goed moment",
        sub: `Buiten was de lucht toen ${best ? "(bijna) op zijn droogst van de dag" : "droger dan binnen"} (${fmtNumber(this._hass, o0, 1)} g/m³).` };
    }
    return res;
  }

  /* a small before/after chart of the airing: g/m³ per room, outside dashed, the window shaded */
  _airChart(s, j) {
    const end = s.end ?? Date.now();
    const a = s.start - 20 * 60000; const b = Math.max(end + 30 * 60000, a + 3600e3);
    const lines = (j.needed.length ? j.needed : j.rooms).map((r) => ({ color: r.color, pts: r.ah.filter(([x]) => x >= a && x <= b) }));
    const outPts = j.out.filter(([x]) => x >= a && x <= b);
    const vals = [...lines.flatMap((l) => l.pts.map((p) => p[1])), ...outPts.map((p) => p[1])];
    if (!vals.length) return "";
    const lo = Math.floor(Math.min(...vals) * 2) / 2 - 0.25; const hi = Math.ceil(Math.max(...vals) * 2) / 2 + 0.25;
    const W = 100; const H = 100;
    const x = (ts) => (W * (ts - a)) / (b - a);
    const y = (v) => H - (H * (v - lo)) / (hi - lo);
    const path = (pts) => pts.map(([ts, v], i) => `${i ? "L" : "M"}${x(ts).toFixed(2)},${y(v).toFixed(2)}`).join("");
    const fmtT = (ts) => new Intl.DateTimeFormat(lang(), { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ts));
    const key = (j.needed.length ? j.needed : j.rooms).map((r) => `<span><i style="background:${r.color}"></i>${esc(r.name)}</span>`).join("");
    return `<div class="chart">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
        <rect class="win" x="${x(s.start).toFixed(2)}" width="${(x(end) - x(s.start)).toFixed(2)}" y="0" height="${H}"/>
        ${outPts.length ? `<path class="out" d="${path(outPts)}" fill="none" stroke-width="1.4" vector-effect="non-scaling-stroke"/>` : ""}
        ${lines.map((l) => `<path d="${path(l.pts)}" fill="none" stroke="${l.color}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`).join("")}
      </svg>
      <span class="lbl" style="top:2px">${fmtNumber(this._hass, hi, 1)}</span>
      <span class="lbl" style="top:108px">${fmtNumber(this._hass, lo, 1)}</span><span class="lbl" style="top:55px">g/m³</span>
      <div class="axis"><span>${fmtT(a)}</span><span>raam ${fmtT(s.start)}–${s.end ? fmtT(end) : "nu"}</span><span>${fmtT(b)}</span></div>
      <div class="key">${key}<span><i style="background:var(--hp-muted)"></i>buiten</span></div></div>`;
  }

  /* health per room over 7 days, from daily means: where the room sits, where it would sit at 18 °C
     with the same water in the air, and so whether airing (water from inside) or warming (only cool)
     brings it to the ideal */
  _health(r) {
    const d = this._data;
    const c = this._config;
    const limit = Number(this._hass.states[c.entity]?.attributes.room_limit ?? 55);
    const warm = 18;
    const rh = new Map(d?.daily[r.rh_entity] || []);
    const t = new Map(d?.daily[r.t_entity] || []);
    const rhOut = new Map(d?.daily[c.outdoor_humidity] || []);
    const tOut = new Map(d?.daily[c.outdoor_temperature] || []);
    const days = [];
    for (let i = 0; i < 7; i++) {
      const day = new Date(d.day0); day.setDate(day.getDate() + i);
      const ts = day.getTime();
      const v = rh.get(ts); const tr = t.get(ts);
      if (!Number.isFinite(v) || !Number.isFinite(tr)) continue;
      const ro = rhOut.get(ts); const to = tOut.get(ts);
      const out = Number.isFinite(ro) && Number.isFinite(to);
      days.push({
        v, t: tr,
        /* same water in the air, warmed to 18 °C (a room above 18 °C stays as it is) */
        v18: tr < warm ? (v * humEs(tr)) / humEs(warm) : v,
        excess: out ? humAh(tr, v) - humAh(to, ro) : null,
        /* estimated RH at the coldest wall, as in the advice sensor (f_rsi 0.7) */
        wall: Number.isFinite(to) ? (v * humEs(tr)) / humEs(to + 0.7 * (tr - to)) : null,
      });
    }
    if (!days.length) return { bar: "", verdict: { cls: "", text: "" } };
    const avg = (k) => { const x = days.map((y) => y[k]).filter(Number.isFinite); return x.length ? x.reduce((p, q) => p + q, 0) / x.length : null; };
    const mean = avg("v"); const mT = avg("t"); const m18 = avg("v18"); const ex = avg("excess");
    const mould = days.filter((y) => y.v > 70 || (y.wall !== null && y.wall >= 80)).length;
    const f0 = (x) => fmtNumber(this._hass, x, 0);
    const moist = ex !== null && ex > 1;
    const cool = mT < warm - 0.5 && m18 < mean - 2;
    let cls; let text;
    if (mean <= limit) {
      cls = "good"; text = `Goed: gemiddeld ${f0(mean)} %`;
    } else if (moist && cool) {
      cls = "mites"; text = `Gem. ${f0(mean)} %: vocht van binnen (${fmtNumber(this._hass, ex, 1)} g/m³ meer dan buiten) en koel (${f0(mT)} °C). Verluchten én verwarmen`;
    } else if (moist) {
      cls = "mites"; text = `Gem. ${f0(mean)} %: vocht van binnen (${fmtNumber(this._hass, ex, 1)} g/m³ meer dan buiten). Verluchten helpt`;
    } else if (cool && m18 <= limit) {
      cls = "cool"; text = `Gem. ${f0(mean)} % omdat het koel is (${f0(mT)} °C): bij ${warm} °C ${f0(m18)} %. Verwarmen helpt, verluchten niet`;
    } else if (cool) {
      cls = "mites"; text = `Koel (${f0(mT)} °C) en vochtig: ook bij ${warm} °C nog ${f0(m18)} %`;
    } else {
      cls = "mites"; text = `Te vochtig: gemiddeld ${f0(mean)} %`;
    }
    if (mould) { cls = "mould"; text = `${mould} van ${days.length} dagen schimmelrisico. ${text}`; }
    /* bar from 30 to 80 %: healthy band, ideal tick, the week mean and where it would be at 18 °C */
    const x = (v) => Math.max(0, Math.min(100, ((v - 30) / 50) * 100)).toFixed(1);
    const showWarm = cool && Math.abs(m18 - mean) >= 1;
    const bar = `<span class="rbar" title="Gemiddeld ${f0(mean)} % bij ${f0(mT)} °C${showWarm ? ` · bij ${warm} °C ${f0(m18)} %` : ""}">
        <i class="band"></i><i class="ideal"></i><i class="lab" style="left:20%">40</i><i class="lab" style="left:40%">50 %</i><i class="lab" style="left:60%">60</i>
        ${showWarm ? `<i class="span" style="left:${x(m18)}%;width:${(x(mean) - x(m18)).toFixed(1)}%"></i><i class="ring" style="left:${x(m18)}%"></i>` : ""}
        <i class="dot ${cls}" style="left:${x(mean)}%"></i></span>`;
    return { bar, verdict: { cls, text } };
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
    if (timer?.state === "paused") {
      // automation.climate_remind_to_close_the_window_after_ventilating pauses the timer when it sends
      // "Raam mag dicht"; only "Raam is dicht" cancels it, so the airing ends when the window really shut.
      const at = new Intl.DateTimeFormat(lang(h), { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
        .format(new Date(timer.last_changed));
      return { cls: "wait", icon: "mdi:window-open-variant", text: "Raam mag dicht", close: true,
        sub: `Sinds ${at} helpt verluchten niet meer. Tik hier als het raam dicht is.` };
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

  /* the driest outside hour still to come today (07-22 h), from the hourly forecast */
  _bestHour() {
    const a = this._hass.states[this._config.entity]?.attributes || {};
    const now = Date.now();
    const lim = new Date(); lim.setHours(22, 0, 0, 0);
    const pts = (this._forecast || []).map((f) => {
      const ts = new Date(f.datetime).getTime();
      const hr = new Date(ts).getHours();
      return ts > now && ts <= lim.getTime() && hr >= 7 && Number.isFinite(f.temperature) && Number.isFinite(f.humidity)
        ? [ts, humAh(f.temperature, f.humidity)] : null;
    }).filter(Boolean);
    const best = pts.reduce((m, p) => (!m || p[1] < m[1] ? p : m), null);
    if (!best || !Number.isFinite(a.ah_out) || a.ah_out - best[1] < 0.4) return "";
    const hh = new Intl.DateTimeFormat(lang(), { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(best[0]));
    return `Beste moment vandaag: rond ${hh}, dan is de lucht buiten droger (${fmtNumber(this._hass, best[1], 1)} tegen nu ${fmtNumber(this._hass, a.ah_out, 1)} g/m³).`;
  }

  _render() {
    const h = this._hass;
    if (!h || !this._config) return;
    const c = this._config;
    const ad = this._advice();
    const st = h.states[c.entity]?.state;
    const best = !ad.close && (st === "verluchten" || st === "helpt_niet") ? this._bestHour() : "";
    const d = this._data;
    const fmtWhen = (ts) => {
      const day = new Date(ts); const today = new Date();
      const y = new Date(today); y.setDate(y.getDate() - 1);
      const dd = day.toDateString() === today.toDateString() ? "Vandaag"
        : day.toDateString() === y.toDateString() ? "Gisteren"
          : new Intl.DateTimeFormat(lang(), { weekday: "short", day: "numeric", month: "short" }).format(day);
      return `${dd} ${new Intl.DateTimeFormat(lang(), { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(day)}`;
    };
    const verdict = (v) => (v ? `<div class="${v.cls}"><ha-icon icon="${v.icon}"></ha-icon><span><b>${esc(v.text)}</b>${v.sub ? `<small>${esc(v.sub)}</small>` : ""}</span></div>` : "");
    let air = "";
    if (d) {
      const [last, ...older] = d.sessions;
      if (!last) {
        air = `<div class="when">Nog geen verluchtbeurt in de laatste 30 dagen. Tik op ‘Raam staat open’ in de melding: dan beoordeelt deze kaart elke beurt (werkte het, lang genoeg, juist moment).</div>`;
      } else {
        const j = this._judge(last);
        air = `<div class="air">${this._airChart(last, j)}
            <div class="verd"><div class="when">${esc(fmtWhen(last.start))} · ${j.mins} min${last.coarse ? " · uurwaarden" : ""}</div>
              ${verdict(j.effect)}${verdict(j.duration)}${verdict(j.moment)}</div></div>
          ${older.length ? `<div class="older">${older.map((s) => {
            const o = this._judge(s);
            const bits = [o.effect?.text.split(":")[0], o.duration?.text.replace(/ \(.*\)$/, "").replace(/:.*$/, ""), o.moment?.text].filter(Boolean);
            return `<div><span>${esc(fmtWhen(s.start))} · ${o.mins} min</span><span>${esc(bits.join(" · "))}</span></div>`;
          }).join("")}</div>` : ""}`;
      }
    }
    const rows = this._rooms().map((r) => {
      const live = r.live;
      const hl = d ? this._health(r) : { bar: "", verdict: { cls: "", text: "" } };
      const rh = live ? live.rh : Number(h.states[r.rh_entity]?.state);
      const t = live ? live.t : Number(h.states[r.t_entity]?.state);
      return `<button class="hrow" data-act="more-info" data-entity="${esc(r.rh_entity)}">
        <span class="n">${esc(r.name)}</span>
        ${hl.bar || "<span></span>"}
        <span class="s ${hl.verdict.cls}">${esc(hl.verdict.text)}</span>
        <span class="v">${fmtNumber(h, rh, 0)} %<small>${Number.isFinite(t) ? `${fmtNumber(h, t, 1)} °C` : ""}</small></span></button>`;
    }).join("");
    this.shadowRoot.innerHTML = `<style>${STYLE}${HUMIDITY_STYLE}:host{--hp-good:#5fb88a;--hp-warn:#e8975a;--hp-bad:#e06e6e;--hp-win:#e0d36e;--hp-cool:#6ea8e0;}</style>
      <div class="card hum">
        <button class="hhead ${ad.cls}" ${ad.close
          ? `data-act="run" data-confirm="hum-close" data-service="timer.cancel" data-data='${esc(JSON.stringify({ entity_id: c.timer }))}'`
          : `data-act="more-info" data-entity="${esc(c.entity)}"`}>
          <span class="ic"><ha-icon icon="${ad.icon}"></ha-icon></span>
          <span class="t"><b>${esc(ad.close && this._armed === "hum-close" ? "Tik nog eens: raam is dicht" : ad.text)}</b><small>${esc(ad.sub)}${best ? ` ${esc(best)}` : ""}</small></span></button>
        <div class="hwrap">
          <div class="hsec"><h4>Laatste keer verlucht</h4>${d ? air : `<div class="when">Laden…</div>`}</div>
        </div>
        <div class="hwrap"><div class="hsec"><h4>Gezondheid per kamer <small>· gemiddelde van de laatste 7 dagen</small></h4>
          <div>${rows}</div>
          <div class="hfoot"><b style="background:var(--hp-good);border-radius:50%"></b>gemiddelde ·
            <b style="border:2px solid var(--hp-muted);border-radius:50%;box-sizing:border-box"></b>zelfde lucht bij 18 °C ·
            groene zone 40–60 %, streep = ideaal 50 %. Daggemiddelden, dus een douche telt niet mee.
            Vocht van binnen (meer g/m³ dan buiten) los je op met verluchten, vocht door kou met verwarmen.</div></div></div>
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

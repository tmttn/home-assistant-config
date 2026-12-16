/*
 * mobile-panel: one bespoke card that is the whole phone dashboard.
 *
 *   custom:mobile-panel-card   five tabs behind a bottom tab bar:
 *     Home      greeting, people, what needs attention, live numbers, home actions, garage door, lights on, cameras
 *     Rooms     every room with light zones, scenes and a thermostat stepper; curtain, vacuum, washer
 *     Security  alarm modes, doors, motion, cameras, device batteries
 *     Energy    live use / solar / grid, a 12-hour chart, today and this month, prices
 *     Car       battery, range, charging, location and the quick controls
 *
 * Text is Dutch with nl-BE number and date formats, whatever language HA itself uses.
 *
 * Meant for a `panel: true` view on a dashboard whose header kiosk-mode hides on phones: the card
 * draws its own header (with a button that opens the HA sidebar) and a fixed bottom tab bar.
 * The open tab follows the URL hash (#rooms, #energy, …) so tabs can be deep-linked.
 *
 * Every entity has a default below; override any of them under `entities:` and the room list
 * under `floors:` (same shape as house-rooms-card in www/house-panel).
 *
 * Served as /local/mobile-panel/mobile-panel.js through the shared panel-loader resource
 * (one &src= on /local/panel-loader/panel-loader.js, see that file), which keys the
 * browser cache on this file's ETag: a deployed edit reaches clients on their next reload, no
 * ?v= bump needed. VERSION is only logged to the console.
 */

const VERSION = "1.4.0";

const E = {
  weather: "weather.home",
  outside: "sensor.bunderhome_weerstation_ws_2902c_temp",
  inside: "climate.living_room",
  people: ["person.tom", "person.tanja"],
  alarm: "alarm_control_panel.bunderhome_alarm",
  sleep: "input_select.sleep_mode",
  guest: "input_boolean.guest_mode",
  vacation: "input_boolean.vacation_mode",
  auto_temp: "input_boolean.automatic_temperature",
  alarm_clock: "schedule.alarm_clock_schedule",
  washer: "binary_sensor.washing_machine",
  washer_left: "sensor.washing_machine_remaining_time",
  vacuum: "vacuum.robot_vacuum",
  vacuum_water: "binary_sensor.robot_vacuum_water_shortage",
  ventilation: "sensor.ventilation_advice", // trigger template, see includes/template.yaml
  curtain: "cover.curtain_controller_curtain",
  espresso: "switch.espresso_machine",
  garage: "script.garage_door_pulse", // one pulse on the opener: open, stop, close, stop in turn
  garage_door: "cover.garage_door", // open / closed from the door's contact; the button above still pulses
  // energy
  grid: "sensor.p1_meter_active_power", // W, + import / − export
  solar: "sensor.sb3_0_1av_41_570_grid_power", // W, inverter AC output (power_production_now is a forecast)
  solar_today: "sensor.sb3_0_1av_41_570_daily_yield", // Wh
  forecast_left: "sensor.energy_production_today_remaining",
  forecast_tomorrow: "sensor.energy_production_tomorrow",
  demand: "sensor.p1_meter_active_average_demand",
  peak: "sensor.p1_meter_peak_demand_current_month",
  import_today: "sensor.daily_power",
  export_today: "sensor.daily_power_export",
  gas_today: "sensor.daily_gas",
  self_rate_today: "sensor.daily_solar_self_consumption_rate",
  cost_today: ["sensor.daily_power_cost", "sensor.daily_gas_cost", "sensor.daily_energy_fixed_cost"],
  cost_month: ["sensor.monthly_power_cost", "sensor.monthly_gas_cost", "sensor.monthly_energy_fixed_cost"],
  price: "sensor.electricity_price_peak",
  price_injection: "sensor.electricity_price_injection",
  price_gas: "sensor.gas_price",
  // car
  car_battery: "sensor.bizzylectric_battery_level",
  car_range: "sensor.bizzylectric_ideal_battery_range",
  car_charging: "sensor.bizzylectric_charging",
  car_power: "sensor.bizzylectric_charger_power", // kW
  car_amps: "sensor.bizzylectric_charger_current",
  car_limit: "number.bizzylectric_charge_limit",
  car_full_at: "sensor.bizzylectric_time_to_full_charge",
  car_added: "sensor.bizzylectric_energy_added",
  car_session: "input_select.ev_charging_session",
  car_location: "device_tracker.bizzylectric_location",
  car_lock: "lock.bizzylectric_lock",
  car_climate: "climate.bizzylectric_climate",
  car_inside: "sensor.bizzylectric_inside_temperature",
  car_sentry: "switch.bizzylectric_sentry_mode",
  car_defrost: "switch.bizzylectric_defrost",
  car_trunk: "cover.bizzylectric_trunk",
  car_frunk: "cover.bizzylectric_frunk",
  car_port: "cover.bizzylectric_charge_port_door",
};

const BINS = [
  ["Papier", "sensor.limburg_net_papier"],
  ["GFT", "sensor.limburg_net_gft"],
  ["PMD", "sensor.limburg_net_pmd"],
  ["Restafval", "sensor.limburg_net_restafval"],
];

/* [contact, name, optional [open icon, closed icon]] */
const DOORS = [
  ["binary_sensor.openclose_front_door", "Voordeur"],
  ["binary_sensor.openclose_back_door", "Achterdeur"],
  ["binary_sensor.openclose_living_room_door", "Woonkamerdeur"],
  ["binary_sensor.openclose_storage_door", "Bergingsdeur"],
  ["binary_sensor.garagepoort_contact", "Garagepoort", ["mdi:garage-open-variant", "mdi:garage-variant"]],
];

const MOTION = [
  ["binary_sensor.front_door_motion", "Voordeur"],
  ["binary_sensor.front_garden_motion_2", "Voortuin"],
  ["binary_sensor.porch_motion_2", "Portiek"],
  ["binary_sensor.motion_sensor_living_room", "Woonkamer"],
  ["binary_sensor.motion_sensor_toilet", "Toilet"],
];

const CAMERAS = [
  { name: "Deur", snapshot: "camera.front_door_snapshot", live: "camera.front_door_live_view" },
  { name: "Tuin", snapshot: "camera.front_garden_snapshot", live: "camera.front_garden_live_view" },
  { name: "Portiek", snapshot: "camera.porch_snapshot", live: "camera.porch_live_view" },
];

const BATTERIES = [
  ["sensor.keypad_back_door_battery_level", "Toetsenpaneel"],
  ["sensor.front_door_battery_level_2", "Deurcamera"],
  ["sensor.front_garden_battery", "Tuincamera"],
  ["sensor.porch_battery", "Portiekcamera"],
  ["sensor.garagepoort_contact_battery", "Garagepoort"],
];

const ACTIONS = [
  { name: "Opstaan", icon: "mdi:weather-sunset-up", color: "#f0b453",
    service: "input_select.select_option", data: { entity_id: "input_select.sleep_mode", option: "off" } },
  { name: "Slapen", icon: "mdi:weather-night", color: "#8f94f2",
    service: "script.turn_on", data: { entity_id: "script.going_to_sleep" } },
  { name: "Thuiskomen", icon: "mdi:home-import-outline", color: "#5fb97c",
    service: "script.turn_on", data: { entity_id: "script.arriving" } },
  { name: "Vertrekken", icon: "mdi:home-export-outline", color: "#e8975a",
    service: "script.turn_on", data: { entity_id: "script.leaving" } },
];

const HEATING = [
  ["Laag", "script.set_low_temperature"],
  ["Midden", "script.set_moderate_temperature"],
  ["Hoog", "script.set_high_temperature"],
];

/* the same rooms as the Overview's house-rooms-card */
const FLOORS = [
  { name: "Gelijkvloers", rooms: [
    { name: "Woonkamer", icon: "mdi:sofa-outline", climate: "climate.living_room", lights: "light.living_room_lights",
      door: "binary_sensor.openclose_living_room_door",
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
      ] },
    { name: "Keuken", icon: "mdi:countertop-outline", climate: "climate.kitchen", lights: "light.kitchen_lights",
      door: "binary_sensor.openclose_back_door",
      zones: [{ entity: "switch.espresso_machine", name: "Espresso", icon: "mdi:coffee-maker-outline", kind: "device" }] },
    { name: "Hal", icon: "mdi:stairs", climate: "climate.hall", lights: "light.upper_hall_lights",
      door: "binary_sensor.openclose_front_door" },
    { name: "Berging", icon: "mdi:archive-outline", climate: "climate.storage", door: "binary_sensor.openclose_storage_door" },
    { name: "Toilet", icon: "mdi:toilet", lights: "light.toilet" },
    { name: "Buiten", icon: "mdi:tree-outline", temperature: { entity: "sensor.outside_temperature" },
      zones: [
        { entity: "light.outside_lights", name: "Terras", icon: "mdi:outdoor-lamp" },
        { entity: "light.porch_light", name: "Portiek", icon: "mdi:coach-lamp" },
        { entity: "light.front_garden_light", name: "Tuin", icon: "mdi:post-lamp" },
      ] },
  ] },
  { name: "Verdieping", rooms: [
    { name: "Slaapkamer", icon: "mdi:bed-outline", climate: "climate.bedroom", lights: "light.bedroom_lights",
      zones: [
        { entity: "light.bedroom_ceiling_lights", name: "Plafond", icon: "mdi:ceiling-light-outline" },
        { entity: "light.bedroom_bedside_tom", name: "Bedlamp", icon: "mdi:lamp-outline" },
      ] },
    { name: "Badkamer", icon: "mdi:shower-head", climate: "climate.bathroom", lights: "light.bathroom_lights",
      zones: [{ entity: "switch.shelly_bathroom", name: "Radiatorboost", icon: "mdi:radiator", kind: "device" }],
      scenes: [{ name: "Lichttherapie", icon: "mdi:palette-outline", script: "script.color_loop_bathroom" }] },
    { name: "Logeerkamer", icon: "mdi:bed-single-outline", climate: "climate.guest_bedroom", lights: "light.guest_bedroom_lights",
      zones: [{ entity: "light.guest_bedroom_bed_reading", name: "Bedlamp", icon: "mdi:lamp-outline" }] },
    { name: "Marthe", icon: "mdi:teddy-bear", climate: "climate.bedroom_marthe", lights: "light.marthe_bedroom" },
  ] },
];

const TABS = [
  { id: "home", name: "Thuis", icon: "mdi:home-variant-outline" },
  { id: "rooms", name: "Kamers", icon: "mdi:floor-plan" },
  { id: "security", name: "Beveiliging", icon: "mdi:shield-home-outline" },
  { id: "energy", name: "Energie", icon: "mdi:lightning-bolt-outline" },
  { id: "car", name: "Auto", icon: "mdi:car-electric-outline" },
];

const WEATHER = {
  "clear-night": "Helder", cloudy: "Bewolkt", exceptional: "Uitzonderlijk", fog: "Mist", hail: "Hagel",
  lightning: "Onweer", "lightning-rainy": "Onweersbui", partlycloudy: "Half bewolkt", pouring: "Stortregen",
  rainy: "Regen", snowy: "Sneeuw", "snowy-rainy": "Natte sneeuw", sunny: "Zonnig", windy: "Winderig", "windy-variant": "Winderig",
};

const WEATHER_ICON = {
  "clear-night": "mdi:weather-night", cloudy: "mdi:weather-cloudy", fog: "mdi:weather-fog", hail: "mdi:weather-hail",
  lightning: "mdi:weather-lightning", "lightning-rainy": "mdi:weather-lightning-rainy",
  partlycloudy: "mdi:weather-partly-cloudy", pouring: "mdi:weather-pouring", rainy: "mdi:weather-rainy",
  snowy: "mdi:weather-snowy", "snowy-rainy": "mdi:weather-snowy-rainy", sunny: "mdi:weather-sunny",
  windy: "mdi:weather-windy", "windy-variant": "mdi:weather-windy-variant",
};

const ALARM = {
  disarmed: { name: "Uitgeschakeld", icon: "mdi:shield-off-outline", tone: "muted" },
  armed_home: { name: "Aan (thuis)", icon: "mdi:shield-home", tone: "good" },
  armed_away: { name: "Aan (weg)", icon: "mdi:shield-lock", tone: "good" },
  armed_night: { name: "Aan (nacht)", icon: "mdi:shield-moon", tone: "good" },
  arming: { name: "Schakelt in…", icon: "mdi:shield-sync-outline", tone: "warn" },
  pending: { name: "Wacht op code…", icon: "mdi:shield-alert-outline", tone: "warn" },
  triggered: { name: "Alarm!", icon: "mdi:shield-alert", tone: "alert" },
};

/* ---------- style ---------- */

const STYLE = `
  :host {
    --mp-lamp: #f0b453;
    --mp-heat: #e8795a;
    --mp-sun: #f0b453;
    --mp-grid: #6ea8e0;
    --mp-home: #5fb88a;
    --mp-car: #a98be0;
    --mp-good: #5fb88a;
    --mp-warn: #e8975a;
    --mp-alert: var(--error-color, #db4437);
    --mp-surface: var(--ha-card-background, var(--card-background-color, #1c1c1c));
    --mp-bg: var(--primary-background-color, #111);
    --mp-text: var(--primary-text-color);
    --mp-muted: var(--secondary-text-color);
    --mp-line: var(--divider-color, rgba(127, 127, 127, 0.2));
    --mp-radius: var(--ha-card-border-radius, 16px);
    --mp-quiet: color-mix(in srgb, var(--mp-text) 6%, transparent);
    --mp-quiet-hover: color-mix(in srgb, var(--mp-text) 10%, transparent);
    --mp-nav-h: 64px;
    display: block;
    font-family: var(--ha-font-family-body, inherit);
    color: var(--mp-text);
    -webkit-tap-highlight-color: transparent;
  }
  * { box-sizing: border-box; }
  button {
    font: inherit; color: inherit; border: 0; background: none; padding: 0; margin: 0;
    cursor: pointer; text-align: left; touch-action: manipulation;
  }
  button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  ha-icon { --mdc-icon-size: 20px; display: inline-flex; flex: none; }
  .num { font-variant-numeric: tabular-nums; }
  .muted { color: var(--mp-muted); }

  .wrap {
    max-width: 560px; margin: 0 auto;
    padding: calc(env(safe-area-inset-top, 0px) + 10px) 14px calc(var(--mp-nav-h) + env(safe-area-inset-bottom, 0px) + 20px);
    display: flex; flex-direction: column; gap: 14px;
  }

  /* header */
  .top { display: flex; align-items: center; gap: 10px; min-height: 44px; }
  .top h1 { margin: 0; font-size: 24px; font-weight: 600; letter-spacing: -0.3px; flex: 1; min-width: 0; }
  .top .sub { font-size: 13px; color: var(--mp-muted); margin-top: 2px; font-weight: 400; letter-spacing: 0; }
  .iconbtn {
    width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; flex: none;
    background: var(--mp-quiet); color: var(--mp-muted);
  }
  .iconbtn:active { background: var(--mp-quiet-hover); }

  .card {
    background: var(--mp-surface);
    border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--mp-line));
    border-radius: var(--mp-radius);
    padding: 14px;
  }
  .sect { display: flex; align-items: center; gap: 8px; margin: 6px 4px -4px; font-size: 13px; font-weight: 500;
    color: var(--mp-muted); text-transform: uppercase; letter-spacing: 0.6px; }
  .sect .link { margin-left: auto; text-transform: none; letter-spacing: 0; color: var(--primary-color); font-size: 13px; }

  /* pills */
  .pills { display: flex; flex-wrap: wrap; gap: 6px; }
  .pill {
    display: inline-flex; align-items: center; gap: 6px;
    height: 34px; padding: 0 13px 0 10px; border-radius: 17px;
    background: var(--mp-quiet); color: var(--mp-muted);
    font-size: 13.5px; font-weight: 500; white-space: nowrap;
    transition: background-color 160ms ease, color 160ms ease;
  }
  .pill ha-icon { --mdc-icon-size: 18px; }
  .pill:active { background: var(--mp-quiet-hover); }
  .pill.on { background: color-mix(in srgb, var(--mp-lamp) 22%, var(--mp-surface));
    color: color-mix(in srgb, var(--mp-lamp) 50%, var(--mp-text)); }
  .pill.on ha-icon { color: var(--mp-lamp); }
  .pill.scene { background: transparent; box-shadow: inset 0 0 0 1px var(--mp-line); }
  .pill.scene.on { background: color-mix(in srgb, var(--mp-lamp) 22%, var(--mp-surface)); box-shadow: none; }
  .pill.sel { background: var(--mp-text); color: var(--mp-bg); }
  .unavailable { opacity: 0.45; }

  /* segmented control */
  .seg { display: flex; padding: 3px; gap: 2px; border-radius: 12px; background: var(--mp-quiet); }
  .seg button { flex: 1; height: 34px; border-radius: 9px; font-size: 13.5px; color: var(--mp-muted); text-align: center; font-weight: 500; }
  .seg button.sel { background: var(--mp-surface); color: var(--mp-text); box-shadow: 0 1px 3px rgba(0,0,0,.18), 0 0 0 1px var(--mp-line); }

  /* rows */
  .rows { display: flex; flex-direction: column; }
  .r { display: flex; align-items: center; gap: 12px; width: 100%; padding: 11px 0; border-top: 1px solid var(--mp-line); font-size: 14.5px; }
  .r:first-child { border-top: 0; padding-top: 2px; }
  .r:last-child { padding-bottom: 2px; }
  .r > ha-icon { color: var(--mp-muted); }
  .r .k { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .r .v { text-align: right; color: var(--mp-muted); white-space: nowrap; }
  .r .v b { color: var(--mp-text); font-weight: 500; }
  .r.alert > ha-icon, .r.alert .v { color: var(--mp-alert); }
  .r.alert .v b { color: var(--mp-alert); }
  .r.warn > ha-icon { color: var(--mp-warn); }

  /* tab bar */
  nav {
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 5;
    padding: 6px 8px calc(env(safe-area-inset-bottom, 0px) + 6px);
    background: color-mix(in srgb, var(--mp-surface) 86%, transparent);
    -webkit-backdrop-filter: saturate(1.6) blur(18px); backdrop-filter: saturate(1.6) blur(18px);
    border-top: 1px solid var(--mp-line);
  }
  nav .in { max-width: 560px; margin: 0 auto; display: grid; grid-template-columns: repeat(5, 1fr); }
  nav button {
    height: 52px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;
    color: var(--mp-muted); font-size: 11px; font-weight: 500; text-align: center; position: relative; border-radius: 12px;
  }
  nav button ha-icon { --mdc-icon-size: 24px; }
  nav button.sel { color: var(--primary-color); }
  nav .dot { position: absolute; top: 6px; left: calc(50% + 8px); width: 9px; height: 9px; border-radius: 50%;
    background: var(--mp-alert); box-shadow: 0 0 0 2px var(--mp-surface); }

  /* home */
  .people { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; margin: 0 -14px; padding: 0 14px; }
  .people::-webkit-scrollbar { display: none; }
  .person { display: flex; align-items: center; gap: 8px; padding: 5px 12px 5px 5px; border-radius: 22px; background: var(--mp-quiet);
    font-size: 13.5px; white-space: nowrap; }
  .person img, .person .ph { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; flex: none; }
  .person .ph { display: grid; place-items: center; background: var(--mp-quiet-hover); color: var(--mp-muted); }
  .person.away img { filter: grayscale(1); opacity: 0.6; }
  .person .st { color: var(--mp-muted); }
  .person.home .st { color: var(--mp-good); }

  .alerts { display: flex; flex-direction: column; gap: 8px; }
  .alertrow { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 14px; width: 100%;
    background: color-mix(in srgb, var(--tone) 14%, var(--mp-surface)); border: 1px solid color-mix(in srgb, var(--tone) 30%, transparent);
    font-size: 14px; }
  .alertrow ha-icon { color: var(--tone); }
  .alertrow .t { flex: 1; min-width: 0; }
  .alertrow .t small { display: block; color: var(--mp-muted); font-size: 12.5px; margin-top: 1px; }
  .alertrow .go { color: var(--mp-muted); --mdc-icon-size: 18px; }

  .tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .tile { display: flex; flex-direction: column; gap: 8px; padding: 13px 14px; min-height: 96px; width: 100%; }
  .tile .h { display: flex; align-items: center; gap: 7px; font-size: 13px; color: var(--mp-muted); }
  .tile .h ha-icon { --mdc-icon-size: 18px; color: var(--accent); }
  .tile .big { font-size: 26px; font-weight: 300; letter-spacing: -0.5px; line-height: 1; }
  .tile .big small { font-size: 14px; color: var(--mp-muted); margin-left: 2px; font-weight: 400; letter-spacing: 0; }
  .tile .foot { font-size: 12.5px; color: var(--mp-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .bar { height: 5px; border-radius: 3px; background: var(--mp-quiet-hover); overflow: hidden; }
  .bar i { display: block; height: 100%; border-radius: 3px; background: var(--accent); }

  .actions { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
  .act { display: flex; flex-direction: column; align-items: center; gap: 7px; padding: 12px 4px 10px; border-radius: 14px;
    background: var(--mp-quiet); font-size: 12.5px; font-weight: 500; text-align: center; }
  .act .ic { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center;
    background: color-mix(in srgb, var(--c) 20%, transparent); color: var(--c); }
  .act:active { background: var(--mp-quiet-hover); }
  .stack { display: flex; flex-direction: column; gap: 12px; }
  .lbl { font-size: 12.5px; color: var(--mp-muted); margin-bottom: -4px; }
  .wide { display: flex; align-items: center; justify-content: center; gap: 8px; height: 44px; border-radius: 12px; width: 100%;
    background: var(--mp-quiet); font-size: 14px; font-weight: 500; color: var(--mp-alert); text-align: center; }
  .wide.armed { background: var(--mp-alert); color: #fff; }
  .manual { display: flex; align-items: center; gap: 10px; font-size: 12.5px; color: var(--mp-muted); }
  .manual b { color: var(--mp-text); font-weight: 500; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .manual button { color: var(--primary-color); font-weight: 500; }

  .empty { font-size: 13.5px; color: var(--mp-muted); }

  .cams { display: flex; gap: 10px; overflow-x: auto; scroll-snap-type: x mandatory; margin: 0 -14px; padding: 0 14px; scrollbar-width: none; }
  .cams::-webkit-scrollbar { display: none; }
  .cam { position: relative; flex: none; width: 78%; aspect-ratio: 16 / 9; border-radius: 14px; overflow: hidden; scroll-snap-align: center;
    background: var(--mp-quiet); }
  .cam img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .cam span { position: absolute; left: 10px; bottom: 8px; font-size: 12.5px; font-weight: 500; color: #fff;
    text-shadow: 0 1px 3px rgba(0,0,0,.6); display: flex; align-items: center; gap: 5px; }
  .cam span i { width: 7px; height: 7px; border-radius: 50%; background: var(--mp-alert); }
  .cams.full { flex-direction: column; overflow: visible; margin: 0; padding: 0; }
  .cams.full .cam { width: 100%; }

  /* rooms */
  .floor { margin: 4px 4px -4px; font-size: 13px; font-weight: 500; color: var(--mp-muted); text-transform: uppercase; letter-spacing: 0.6px; }
  .room { display: flex; flex-direction: column; gap: 12px; transition: background-color 200ms ease, border-color 200ms ease; }
  .room.lit { background: color-mix(in srgb, var(--mp-lamp) 9%, var(--mp-surface));
    border-color: color-mix(in srgb, var(--mp-lamp) 38%, transparent); }
  .rhead { display: flex; align-items: center; gap: 12px; }
  .main { flex: none; width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center;
    background: var(--mp-quiet); color: var(--mp-muted); transition: background-color 160ms ease, color 160ms ease; }
  .main.static { cursor: default; background: transparent; box-shadow: inset 0 0 0 1px var(--mp-line); }
  .main.on { background: color-mix(in srgb, var(--mp-lamp) 26%, var(--mp-surface)); color: var(--mp-lamp); }
  .who { flex: 1; min-width: 0; }
  .name { font-size: 16px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .meta { font-size: 12.5px; color: var(--mp-muted); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .meta .alert { color: var(--mp-alert); font-weight: 500; }
  .temp { flex: none; text-align: right; line-height: 1; }
  .temp .now { font-size: 26px; font-weight: 300; letter-spacing: -0.5px; }
  .temp .now small { font-size: 14px; color: var(--mp-muted); vertical-align: top; margin-left: 1px; }
  .stepper { display: flex; align-items: center; gap: 10px; padding-top: 10px; border-top: 1px solid var(--mp-line); }
  .stepper .lab { flex: 1; font-size: 13px; color: var(--mp-muted); display: flex; align-items: center; gap: 6px; }
  .stepper .lab.heating { color: var(--mp-heat); }
  .stepper .set { font-size: 17px; font-weight: 500; min-width: 52px; text-align: center; }
  .stepper button { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; background: var(--mp-quiet); }
  .stepper button:active { background: var(--mp-quiet-hover); }
  .stepper button ha-icon { --mdc-icon-size: 18px; }
  .sep { width: 1px; height: 22px; background: var(--mp-line); align-self: center; margin: 0 2px; }

  .dev { display: flex; align-items: center; gap: 12px; }
  .dev .who .name { font-size: 15px; }
  .dev .ctl { display: flex; gap: 6px; }
  .dev .ctl button { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; background: var(--mp-quiet); }
  .dev .ctl button:active { background: var(--mp-quiet-hover); }
  .dev .ctl button ha-icon { --mdc-icon-size: 19px; }

  /* security */
  .hero { display: flex; align-items: center; gap: 14px; }
  .hero .badge { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; flex: none;
    background: color-mix(in srgb, var(--tone) 18%, transparent); color: var(--tone); }
  .hero .badge ha-icon { --mdc-icon-size: 30px; }
  .hero .t { flex: 1; min-width: 0; }
  .hero .t b { display: block; font-size: 20px; font-weight: 500; }
  .hero .t small { color: var(--mp-muted); font-size: 13px; }
  .modes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .modes button { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 4px; border-radius: 14px;
    background: var(--mp-quiet); font-size: 12.5px; font-weight: 500; color: var(--mp-muted); }
  .modes button.sel { background: color-mix(in srgb, var(--primary-color) 18%, transparent); color: var(--primary-color); }
  .note { font-size: 12px; color: var(--mp-muted); }

  /* energy */
  .flow { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; text-align: center; }
  .flow .n { display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .flow .n .ic { width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center;
    background: color-mix(in srgb, var(--c) 18%, transparent); color: var(--c); }
  .flow .n .ic ha-icon { --mdc-icon-size: 24px; }
  .flow .n b { font-size: 19px; font-weight: 500; }
  .flow .n small { font-size: 12px; color: var(--mp-muted); }
  .story { font-size: 13.5px; color: var(--mp-muted); text-align: center; margin-top: 12px; }
  .chart { width: 100%; height: 130px; display: block; }
  .chart .ax { font-size: 10px; fill: var(--mp-muted); }
  .legend { display: flex; gap: 14px; font-size: 12px; color: var(--mp-muted); margin-top: 6px; }
  .legend i { display: inline-block; width: 10px; height: 3px; border-radius: 2px; margin-right: 5px; vertical-align: middle; }
  .kv { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px 8px; }
  .kv div { display: flex; flex-direction: column; gap: 3px; }
  .kv small { font-size: 12px; color: var(--mp-muted); }
  .kv b { font-size: 17px; font-weight: 500; }

  /* car */
  .ring { display: flex; align-items: center; gap: 18px; }
  .ring svg { width: 112px; height: 112px; flex: none; }
  .ring .info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
  .ring .info b { font-size: 22px; font-weight: 500; }
  .ring .info span { font-size: 13.5px; color: var(--mp-muted); }
  .ring .info .chg { color: var(--mp-good); font-weight: 500; }
  .ctls { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .ctl2 { display: flex; align-items: center; gap: 10px; padding: 12px; border-radius: 14px; background: var(--mp-quiet); width: 100%; }
  .ctl2 ha-icon { color: var(--mp-muted); }
  .ctl2 .t { flex: 1; min-width: 0; font-size: 14px; font-weight: 500; }
  .ctl2 .t small { display: block; font-weight: 400; font-size: 12.5px; color: var(--mp-muted); }
  .ctl2.on { background: color-mix(in srgb, var(--primary-color) 16%, transparent); }
  .ctl2.on ha-icon { color: var(--primary-color); }
  .ctl2.warn ha-icon { color: var(--mp-warn); }
  .confirm { background: var(--mp-alert) !important; color: #fff !important; }
  .confirm ha-icon, .confirm small { color: #fff !important; }
`;

/* ---------- helpers ---------- */

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]));

const isOn = (st) => !!st && ["on", "open", "opening", "unlocked", "heat", "heat_cool", "home", "cleaning"].includes(st.state);
const bad = (st) => !st || ["unavailable", "unknown"].includes(st.state);
const num = (hass, id) => {
  const st = hass.states[id];
  const n = st ? Number(st.state) : NaN;
  return Number.isFinite(n) ? n : null;
};
/* the cards speak Dutch with Belgian number and date formats, whatever language Home Assistant itself uses */
const LOCALE = "nl-BE";
const lang = () => LOCALE;

function fmt(hass, value, decimals = 0) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  return new Intl.NumberFormat(lang(hass), {
    minimumFractionDigits: decimals, maximumFractionDigits: decimals,
  }).format(Number(value));
}

function watts(hass, w) {
  if (w === null) return { v: "—", u: "" };
  const a = Math.abs(w);
  return a >= 1000 ? { v: fmt(hass, a / 1000, 1), u: "kW" } : { v: fmt(hass, a, 0), u: "W" };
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

function dayDiff(t) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const d = new Date(t); d.setHours(0, 0, 0, 0);
  return Math.round((d - today) / 86400000);
}

function binDate(st) {
  const sd = String(st?.attributes?.Sort_date || "");
  if (sd.length !== 8) return null;
  return new Date(+sd.slice(0, 4), +sd.slice(4, 6) - 1, +sd.slice(6, 8));
}

const pretty = (s) => String(s || "").replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

/* state words in Dutch; HA's own formatter would answer in its UI language (en) */
const COVER = { open: "open", closed: "dicht", opening: "gaat open", closing: "gaat dicht", stopped: "gestopt" };
const VACUUM = { cleaning: "stofzuigt", docked: "in het dock", returning: "keert terug", paused: "gepauzeerd", idle: "inactief", error: "fout" };
/* the Roborock's own status text (xiaomi_miio `status` attribute) */
const VAC_STATUS = {
  Starting: "start", "Charger disconnected": "laadstation los", Idle: "inactief", "Remote control active": "afstandsbediening",
  Cleaning: "stofzuigt", "Returning home": "keert terug", "Manual mode": "manueel", Charging: "laadt",
  "Charging problem": "laadprobleem", Paused: "gepauzeerd", "Spot cleaning": "plek poetsen", Error: "fout",
  "Shutting down": "schakelt uit", Updating: "update", Docking: "naar het dock", "Going to target": "naar doel",
  "Zoned cleaning": "zone poetsen", "Segment cleaning": "kamer poetsen", "Charging complete": "opgeladen",
  "Device offline": "offline",
};
const CHARGING = { starting: "start", charging: "laadt", stopped: "gestopt", complete: "opgeladen", disconnected: "niet ingeplugd", no_power: "geen stroom" };
const SESSION = { idle: "rust", solar: "zon", grid: "net", boost: "boost" };
/* a state through one of the maps above, else the raw state made readable */
const word = (map, s) => (map[s] ? pretty(map[s]) : pretty(s));
/* a person or tracker: home/away in Dutch, a zone by its own name */
const where = (s) => (s === "home" ? "Thuis" : s === "not_home" ? "Weg" : pretty(s));

/* ---------- card ---------- */

class MobilePanelCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._tab = "home";
    this._hold = null;
    this._held = false;
    this._armed = null; // two-tap confirm: key of the button waiting for the second tap
    this._history = null;
    this._historyAt = 0;
    this._pending = false;
    this._lastRender = 0;
    this._onHash = () => this._fromHash();
    const root = this.shadowRoot;
    root.addEventListener("click", (ev) => this._onClick(ev));
    root.addEventListener("pointerdown", (ev) => this._onDown(ev));
    ["pointerup", "pointercancel", "pointerleave"].forEach((t) => root.addEventListener(t, () => clearTimeout(this._hold)));
    root.addEventListener("contextmenu", (ev) => {
      const el = ev.composedPath().find((n) => n.dataset?.hold);
      if (el) { ev.preventDefault(); this._moreInfo(el.dataset.hold); }
    });
  }

  connectedCallback() {
    window.addEventListener("hashchange", this._onHash);
    this._fromHash();
    this._clock = setInterval(() => this._schedule(), 60000); // greeting, "x min ago"
  }

  disconnectedCallback() {
    window.removeEventListener("hashchange", this._onHash);
    clearInterval(this._clock);
  }

  setConfig(config) {
    this._config = config || {};
    this._e = { ...E, ...(this._config.entities || {}) };
    this._floors = this._config.floors || FLOORS;
    this._built = false;
    if (this._hass) this._render();
  }

  getCardSize() { return 12; }

  getGridOptions() { return { columns: "full", rows: "auto" }; }

  set hass(hass) {
    const prev = this._hass;
    this._hass = hass;
    if (this._hum) this._hum.hass = hass;
    if (!this._config) return;
    if (!prev || !this._built) this._render();
    else if (this._watched().some((id) => prev.states[id] !== hass.states[id])) this._schedule();
  }

  get hass() { return this._hass; }

  /* the Overview's humidity card (house-panel, loaded by the same panel-loader) on the Rooms tab; one
     instance is kept and moved back into the fresh slot after each render, so its chart data survives */
  _mountHumidity() {
    const slot = this._wrap.querySelector(".humslot");
    if (!slot) return;
    if (!customElements.get("house-humidity-card")) {
      if (!this._humWait) {
        this._humWait = customElements.whenDefined("house-humidity-card").then(() => this._render());
      }
      return;
    }
    if (!this._hum) {
      this._hum = document.createElement("house-humidity-card");
      this._hum.setConfig({ entity: this._e.ventilation });
      this._hum.style.setProperty("--ha-card-border-radius", "var(--mp-radius)");
    }
    this._hum.hass = this._hass;
    slot.replaceWith(this._hum);
  }

  /* render at most once per second; the P1 meter reports every second */
  _schedule() {
    if (this._pending || !this._hass) return;
    const wait = Math.max(0, 1000 - (Date.now() - this._lastRender));
    this._pending = true;
    setTimeout(() => { this._pending = false; this._render(); }, wait);
  }

  _fromHash() {
    const id = (location.hash || "").replace("#", "");
    if (TABS.some((t) => t.id === id) && id !== this._tab) {
      this._tab = id;
      this._armed = null;
      if (this._hass) this._render(true);
    }
  }

  _setTab(id) {
    if (id === this._tab) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    this._tab = id;
    this._armed = null;
    history.replaceState(history.state, "", `${location.pathname}${location.search}#${id}`);
    this._render(true);
    window.scrollTo({ top: 0 });
  }

  /* ---------- watched entities per tab ---------- */

  _roomIds() {
    const ids = [];
    for (const f of this._floors) {
      for (const r of f.rooms || []) {
        ["climate", "lights"].forEach((k) => r[k] && ids.push(r[k]));
        [].concat(r.door || []).forEach((d) => ids.push(d));
        (r.zones || []).forEach((z) => ids.push(z.entity));
        (r.scenes || []).forEach((s) => ids.push(s.script));
        if (r.temperature) ids.push(r.temperature.entity);
      }
    }
    return ids;
  }

  _alertIds() {
    const e = this._e;
    return [e.alarm, e.washer, e.washer_left, e.vacuum_water, e.ventilation, e.car_battery, e.car_charging,
      ...DOORS.map(([id]) => id), ...BINS.map(([, id]) => id)];
  }

  _watched() {
    const e = this._e;
    const base = this._alertIds();
    switch (this._tab) {
      case "home":
        return [...base, e.weather, e.outside, e.inside, ...e.people, e.grid, e.solar, e.car_range, e.car_power,
          e.sleep, e.guest, e.vacation, e.auto_temp, e.garage_door, ...this._roomIds(), ...e.cost_today,
          "switch.adaptive_lighting_default", "switch.adaptive_lighting_half_and_full", "switch.adaptive_lighting_half_and_dim",
          ...CAMERAS.map((c) => c.snapshot)];
      case "rooms":
        return [...base, ...this._roomIds(), e.curtain, e.vacuum, e.espresso];
      case "security":
        return [...base, ...MOTION.map(([id]) => id), ...BATTERIES.map(([id]) => id), ...CAMERAS.map((c) => c.snapshot)];
      case "energy":
        return [...base, e.grid, e.solar, e.solar_today, e.forecast_left, e.forecast_tomorrow, e.demand, e.peak, e.car_power,
          e.import_today, e.export_today, e.gas_today, e.self_rate_today, ...e.cost_today, ...e.cost_month,
          e.price, e.price_injection, e.price_gas];
      case "car":
        return [...base, e.car_range, e.car_power, e.car_amps, e.car_limit, e.car_full_at, e.car_added, e.car_session,
          e.car_location, e.car_lock, e.car_climate, e.car_inside, e.car_sentry, e.car_defrost, e.car_trunk, e.car_frunk, e.car_port];
      default: return base;
    }
  }

  /* ---------- input ---------- */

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
    const h = this._hass;
    if (d.confirm) {
      if (this._armed !== d.confirm) {
        this._armed = d.confirm;
        clearTimeout(this._armTimer);
        this._armTimer = setTimeout(() => { this._armed = null; this._render(); }, 3000);
        this._render();
        return;
      }
      this._armed = null;
      clearTimeout(this._armTimer);
    }
    switch (d.act) {
      case "tab": this._setTab(d.tab); return;
      case "menu":
        this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true }));
        return;
      case "toggle": h.callService("homeassistant", "toggle", { entity_id: d.entity }); break;
      case "all": {
        const ids = d.entities.split(",");
        const anyOn = ids.some((id) => isOn(h.states[id]));
        h.callService("homeassistant", anyOn ? "turn_off" : "turn_on", { entity_id: ids });
        break;
      }
      case "off": h.callService("homeassistant", "turn_off", { entity_id: d.entities.split(",") }); break;
      case "more-info": this._moreInfo(d.entity); return;
      case "navigate": this._navigate(d.path); return;
      case "run": {
        const [domain, service] = d.service.split(".");
        h.callService(domain, service, d.data ? JSON.parse(d.data) : {});
        break;
      }
      case "select": h.callService("input_select", "select_option", { entity_id: d.entity, option: d.option }); break;
      case "temp": {
        const st = h.states[d.entity];
        const step = Number(st?.attributes.target_temp_step) || 0.5;
        const cur = Number(this._goal(d.entity));
        if (!Number.isFinite(cur)) return;
        const min = Number(st.attributes.min_temp ?? 5);
        const max = Number(st.attributes.max_temp ?? 30);
        const next = Math.min(max, Math.max(min, Math.round((cur + Number(d.dir) * step) / step) * step));
        this._setpoints = { ...(this._setpoints || {}), [d.entity]: next };
        clearTimeout(this._tempTimer);
        // collect taps, then send one call
        this._tempTimer = setTimeout(() => {
          const pend = this._setpoints || {};
          this._setpoints = null;
          Object.entries(pend).forEach(([entity_id, temperature]) => {
            // evohome reports a new setpoint late: show the sent value until it does (max 2 min)
            this._sent = { ...(this._sent || {}), [entity_id]: { temperature, at: Date.now() } };
            h.callService("climate", "set_temperature", { entity_id, temperature });
          });
        }, 900);
        this._render();
        return;
      }
      default: break;
    }
    if (el.animate) el.animate([{ transform: "scale(0.96)" }, { transform: "scale(1)" }], { duration: 160 });
  }

  /* the setpoint to show: being picked > sent but not yet reported > reported */
  _goal(entity) {
    if (this._setpoints?.[entity] !== undefined) return this._setpoints[entity];
    const reported = this._hass.states[entity]?.attributes.temperature;
    const sent = this._sent?.[entity];
    if (sent && Date.now() - sent.at < 120000 && Number(reported) !== sent.temperature) return sent.temperature;
    if (sent) delete this._sent[entity];
    return reported;
  }

  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }

  _navigate(path) {
    history.pushState(null, "", path);
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }

  _confirmAttrs(key) {
    return `data-confirm="${esc(key)}"`;
  }

  /* ---------- shared bits ---------- */

  /* lights that are on: the zones that are on, or the room group when it has no zone on */
  _lit() {
    const h = this._hass;
    const lit = [];
    for (const f of this._floors) {
      for (const r of f.rooms || []) {
        const zones = (r.zones || []).filter((z) => z.kind !== "device");
        const onZones = zones.filter((z) => isOn(h.states[z.entity]));
        if (onZones.length) {
          onZones.forEach((z) => lit.push({ entity: z.entity, icon: z.icon,
            name: zones.length > 1 || !r.lights ? `${r.name} · ${z.name}` : r.name }));
        } else if (r.lights && isOn(h.states[r.lights])) lit.push({ entity: r.lights, name: r.name, icon: r.icon });
      }
    }
    return lit;
  }

  _alerts() {
    const h = this._hass;
    const e = this._e;
    const out = [];
    const alarm = h.states[e.alarm]?.state;
    if (alarm === "triggered") out.push({ tone: "var(--mp-alert)", icon: "mdi:shield-alert", text: "Alarm gaat af", tab: "security", sec: true });
    const open = DOORS.filter(([id]) => isOn(h.states[id]))
      .map(([id, n, icons]) => ({ n, since: h.states[id].last_changed, icon: icons?.[0] || "mdi:door-open" }));
    if (open.length) {
      out.push({ tone: "var(--mp-alert)", icon: open.length === 1 ? open[0].icon : "mdi:door-open", sec: true, tab: "security",
        text: open.length === 1 ? `${open[0].n} open` : `${open.length} deuren open`,
        sub: open.length === 1 ? `Geopend ${relTime(h, open[0].since)}` : open.map((o) => o.n).join(", ") });
    }
    if (isOn(h.states[e.vacuum_water])) {
      out.push({ tone: "var(--mp-warn)", icon: "mdi:water-off-outline", text: "Waterreservoir stofzuiger leeg", entity: e.vacuum });
    }
    const vent = h.states[e.ventilation];
    if (vent?.state === "verluchten") {
      const rooms = (vent.attributes.rooms || []).filter((r) => r.helps).map((r) => r.name);
      out.push({ tone: "var(--mp-good)", icon: "mdi:window-open-variant", text: "Verluchten helpt",
        sub: `${rooms.join(", ")} · buiten is de lucht droger`, tab: "rooms" });
    }
    const w = h.states[e.washer];
    if (isOn(w)) {
      const left = num(h, e.washer_left);
      out.push({ tone: "var(--primary-color)", icon: "mdi:washing-machine", text: "Wasmachine draait",
        sub: left !== null ? `nog ${fmt(h, left)} min` : `gestart ${relTime(h, w.last_changed)}`, entity: e.washer });
    }
    const bins = new Map();
    for (const [name, id] of BINS) {
      const t = binDate(h.states[id]);
      if (!t) continue;
      const diff = dayDiff(t);
      if (diff === 0 || diff === 1) {
        if (!bins.has(diff)) bins.set(diff, []);
        bins.get(diff).push(name);
      }
    }
    for (const [diff, names] of [...bins.entries()].sort((a, b) => a[0] - b[0])) {
      out.push({ tone: "var(--mp-good)", icon: "mdi:trash-can-outline",
        text: `${names.join(", ")} ${diff === 0 ? "vandaag" : "morgen"}`, sub: diff === 1 ? "Vanavond buitenzetten" : "" });
    }
    const batt = num(h, e.car_battery);
    const plugged = !["disconnected", "unknown", "unavailable"].includes(h.states[e.car_charging]?.state || "disconnected");
    if (batt !== null && batt < 20 && !plugged) {
      out.push({ tone: "var(--mp-warn)", icon: "mdi:battery-low", text: `Auto op ${fmt(h, batt)}%`, sub: "Niet ingeplugd", tab: "car" });
    }
    return out;
  }

  _alertRow(a) {
    const act = a.tab ? `data-act="tab" data-tab="${a.tab}"` : a.entity ? `data-act="more-info" data-entity="${esc(a.entity)}"` : "";
    return `<button class="alertrow" style="--tone:${a.tone}" ${act}>
      <ha-icon icon="${a.icon}"></ha-icon><span class="t">${esc(a.text)}${a.sub ? `<small>${esc(a.sub)}</small>` : ""}</span>
      ${act ? '<ha-icon class="go" icon="mdi:chevron-right"></ha-icon>' : ""}</button>`;
  }

  _camImg(c) {
    const st = this._hass.states[c.snapshot];
    const pic = st?.attributes.entity_picture;
    const src = pic ? (this._hass.hassUrl ? this._hass.hassUrl(pic) : pic) : "";
    return `<button class="cam" data-act="more-info" data-entity="${esc(c.live || c.snapshot)}" aria-label="Camera ${esc(c.name)}">
      ${src ? `<img src="${esc(src)}" alt="" loading="lazy">` : ""}<span><i></i>${esc(c.name)}</span></button>`;
  }

  _top(title, sub, right = "") {
    return `<header class="top">
      <button class="iconbtn" data-act="menu" aria-label="Menu"><ha-icon icon="mdi:menu"></ha-icon></button>
      <h1>${title}${sub ? `<div class="sub">${sub}</div>` : ""}</h1>${right}</header>`;
  }

  /* ---------- Home ---------- */

  _home() {
    const h = this._hass;
    const e = this._e;
    const hour = new Date().getHours();
    const greet = hour < 6 ? "Goedenacht" : hour < 12 ? "Goedemorgen" : hour < 18 ? "Goedemiddag" : "Goedenavond";
    const date = new Intl.DateTimeFormat(lang(h), { weekday: "short", day: "numeric", month: "short" }).format(new Date());
    const wx = h.states[e.weather];
    const outside = num(h, e.outside) ?? (wx ? Number(wx.attributes.temperature) : null);
    const inside = Number(h.states[e.inside]?.attributes.current_temperature);
    const wxBtn = `<button class="iconbtn" data-act="more-info" data-entity="${esc(e.weather)}" aria-label="Weer"
      style="width:auto;padding:0 12px;border-radius:20px;gap:6px;display:flex;color:var(--mp-text)">
      <ha-icon icon="${WEATHER_ICON[wx?.state] || "mdi:weather-cloudy"}"></ha-icon>
      <span class="num" style="font-size:15px">${fmt(h, outside, 0)}°</span></button>`;
    const sub = `${esc(date)} · ${esc(WEATHER[wx?.state] || pretty(wx?.state))}${Number.isFinite(inside) ? ` · ${fmt(h, inside, 1)}° binnen` : ""}`;

    // people
    const people = e.people.map((id) => {
      const st = h.states[id];
      if (!st) return "";
      const home = st.state === "home";
      const pic = st.attributes.entity_picture;
      const place = where(st.state);
      const name = (st.attributes.friendly_name || id).split(" ")[0];
      return `<button class="person ${home ? "home" : "away"}" data-act="more-info" data-entity="${esc(id)}">
        ${pic ? `<img src="${esc(h.hassUrl ? h.hassUrl(pic) : pic)}" alt="">` : `<span class="ph"><ha-icon icon="mdi:account"></ha-icon></span>`}
        <span>${esc(name)} <span class="st">· ${esc(place)}</span></span></button>`;
    });
    if (isOn(h.states[e.guest])) people.push(`<button class="person home" data-act="toggle" data-entity="${esc(e.guest)}" data-hold="${esc(e.guest)}">
      <span class="ph"><ha-icon icon="mdi:account-multiple"></ha-icon></span><span>Gasten <span class="st">· aan</span></span></button>`);

    const alerts = this._alerts();

    // live tiles
    const grid = num(h, e.grid);
    const solar = num(h, e.solar) ?? 0;
    const use = grid !== null ? Math.max(0, grid + solar) : null;
    const uw = watts(h, use);
    const gw = watts(h, grid);
    const sw = watts(h, solar);
    const costToday = e.cost_today.map((id) => num(h, id));
    const cost = costToday.every((v) => v !== null) ? costToday.reduce((a, b) => a + b, 0) : null;
    const batt = num(h, e.car_battery);
    const range = num(h, e.car_range);
    const chg = h.states[e.car_charging]?.state;
    const carPow = num(h, e.car_power);
    const alarm = h.states[e.alarm]?.state;
    const al = ALARM[alarm] || { name: pretty(alarm) || "—", icon: "mdi:shield-outline", tone: "muted" };

    const tiles = `<div class="tiles">
      <button class="card tile" style="--accent:var(--mp-home)" data-act="tab" data-tab="energy">
        <span class="h"><ha-icon icon="mdi:home-lightning-bolt-outline"></ha-icon>Verbruik nu</span>
        <span class="big num">${uw.v}<small>${uw.u}</small></span>
        <span class="foot">€ ${fmt(h, cost, 2)}${grid !== null && grid < 0 ? ` · ${gw.v} ${gw.u} terug` : " vandaag"}</span>
      </button>
      <button class="card tile" style="--accent:var(--mp-sun)" data-act="tab" data-tab="energy">
        <span class="h"><ha-icon icon="mdi:solar-power-variant-outline"></ha-icon>Zon</span>
        <span class="big num">${sw.v}<small>${sw.u}</small></span>
        <span class="foot">${fmt(h, (num(h, e.solar_today) ?? 0) / 1000, 1)} kWh vandaag</span>
      </button>
      <button class="card tile" style="--accent:var(--mp-car)" data-act="tab" data-tab="car">
        <span class="h"><ha-icon icon="${chg === "charging" ? "mdi:battery-charging" : "mdi:car-electric-outline"}"></ha-icon>Auto</span>
        <span class="big num">${fmt(h, batt, 0)}<small>%</small></span>
        <div class="bar"><i style="width:${Math.max(0, Math.min(100, batt ?? 0))}%"></i></div>
        <span class="foot">${chg === "charging" ? `Laadt ${fmt(h, carPow, 1)} kW` : `${fmt(h, range, 0)} km`}</span>
      </button>
      <button class="card tile" style="--accent:var(--mp-${al.tone === "muted" ? "grid" : al.tone})" data-act="tab" data-tab="security">
        <span class="h"><ha-icon icon="${al.icon}"></ha-icon>Alarm</span>
        <span class="big" style="font-size:20px;font-weight:400">${esc(al.name)}</span>
        <span class="foot">${DOORS.some(([id]) => isOn(h.states[id])) ? "Er staat een deur open" : "Alle deuren dicht"}</span>
      </button></div>`;

    // home actions
    const acts = ACTIONS.map((a) => `<button class="act" data-act="run" data-service="${esc(a.service)}"
      data-data='${esc(JSON.stringify(a.data))}' style="--c:${a.color}">
      <span class="ic"><ha-icon icon="${a.icon}"></ha-icon></span>${esc(a.name)}</button>`).join("");
    const sleep = h.states[e.sleep]?.state;
    const sleepSeg = [["off", "Wakker"], ["half", "Half"], ["total", "Slaapt"]].map(([o, n]) =>
      `<button class="${sleep === o ? "sel" : ""}" data-act="select" data-entity="${esc(e.sleep)}" data-option="${o}">${n}</button>`).join("");
    const modes = [[e.vacation, "Vakantie", "mdi:palm-tree"], [e.guest, "Gasten", "mdi:account-multiple-outline"],
      [e.auto_temp, "Auto-temp", "mdi:thermostat-auto"]].map(([id, n, ic]) => {
      const on = isOn(h.states[id]);
      return `<button class="pill ${on ? "on" : ""}" data-act="toggle" data-entity="${esc(id)}" data-hold="${esc(id)}" aria-pressed="${on}">
        <ha-icon icon="${ic}"></ha-icon>${n}</button>`;
    }).join("");
    const heat = HEATING.map(([n, s]) => `<button class="pill scene" data-act="run" data-service="script.turn_on"
      data-data='${esc(JSON.stringify({ entity_id: s }))}'>${n}</button>`).join("");
    const manualIds = ["switch.adaptive_lighting_default", "switch.adaptive_lighting_half_and_full", "switch.adaptive_lighting_half_and_dim"]
      .flatMap((id) => h.states[id]?.attributes.manual_control || []);
    const manual = manualIds.length
      ? `<div class="manual"><span>Manueel:</span><b>${esc([...new Set(manualIds)].map((id) => h.states[id]?.attributes.friendly_name || id).join(", "))}</b>
        <button data-act="run" data-service="script.turn_on" data-data='${esc(JSON.stringify({ entity_id: "script.reset_adaptive_lighting" }))}'>Herstel</button></div>`
      : "";
    const offArmed = this._armed === "everything-off";
    const garageArmed = this._armed === "garage";
    const gd = h.states[e.garage_door];
    const gdOpen = gd?.state === "open";
    const gdLine = gdOpen || gd?.state === "closed"
      ? `${gdOpen ? "Open" : "Dicht"} · ${relTime(h, gd.last_changed)} · tik om te ${gdOpen ? "sluiten" : "openen"}`
      : "Openen of sluiten";
    const actionsCard = `<div class="card stack">
      <div class="actions">${acts}</div>
      <div class="lbl">Slaapstand</div><div class="seg">${sleepSeg}</div>
      <div class="lbl">Modi</div><div class="pills">${modes}</div>
      <div class="lbl">Verwarming</div><div class="pills">${heat}</div>
      ${manual}
      <button class="ctl2 ${garageArmed ? "confirm" : ""}" data-act="run" ${this._confirmAttrs("garage")} data-service="script.turn_on"
        data-data='${esc(JSON.stringify({ entity_id: e.garage }))}'>
        <ha-icon icon="${gdOpen ? "mdi:garage-open-variant" : "mdi:garage-variant"}"></ha-icon><span class="t">Garagepoort<small>${garageArmed
          ? "Tik opnieuw om de poort te bewegen" : esc(gdLine)}</small></span></button>
      <button class="wide ${offArmed ? "armed" : ""}" data-act="run" ${this._confirmAttrs("everything-off")} data-service="script.turn_on"
        data-data='${esc(JSON.stringify({ entity_id: "script.turn_off_everything_non_automatic" }))}'>
        <ha-icon icon="mdi:power"></ha-icon>${offArmed ? "Tik opnieuw om alles uit te zetten" : "Alles uit"}</button>
    </div>`;

    const lit = this._lit();
    const litCard = `<div class="card">${lit.length
      ? `<div class="pills">${lit.map((l) => `<button class="pill on" data-act="toggle" data-entity="${esc(l.entity)}" data-hold="${esc(l.entity)}">
          <ha-icon icon="${esc(l.icon || "mdi:lightbulb-outline")}"></ha-icon>${esc(l.name)}</button>`).join("")}</div>`
      : '<div class="empty">Alle lichten zijn uit.</div>'}</div>`;

    return `${this._top(greet, sub, wxBtn)}
      <div class="people">${people.join("")}</div>
      ${alerts.length ? `<div class="alerts">${alerts.map((a) => this._alertRow(a)).join("")}</div>` : ""}
      ${tiles}
      <div class="sect">Huis</div>${actionsCard}
      <div class="sect">Lichten aan${lit.length ? ` <span class="num">· ${lit.length}</span>` : ""}
        ${lit.length ? `<button class="link" data-act="off" data-entities="${esc(lit.map((l) => l.entity).join(","))}">Alles uit</button>` : ""}</div>
      ${litCard}
      <div class="sect">Camera's<button class="link" data-act="tab" data-tab="security">Beveiliging</button></div>
      <div class="cams">${CAMERAS.map((c) => this._camImg(c)).join("")}</div>`;
  }

  /* ---------- Rooms ---------- */

  _room(r) {
    const h = this._hass;
    const zones = r.zones || [];
    const lightZones = zones.filter((z) => z.kind !== "device");
    const groupOn = r.lights ? isOn(h.states[r.lights]) : false;
    const zonesOn = lightZones.filter((z) => isOn(h.states[z.entity])).length;
    const lit = groupOn || zonesOn > 0;
    const doors = [].concat(r.door || []).filter((d) => isOn(h.states[d]));
    const icon = `<ha-icon icon="${esc(r.icon || "mdi:lightbulb-outline")}"></ha-icon>`;
    let main;
    if (r.lights) {
      main = `<button class="main ${groupOn ? "on" : ""}" data-act="toggle" data-entity="${esc(r.lights)}" data-hold="${esc(r.lights)}"
        aria-label="Verlichting ${esc(r.name)}">${icon}</button>`;
    } else if (lightZones.length) {
      main = `<button class="main ${zonesOn ? "on" : ""}" data-act="all" data-entities="${esc(lightZones.map((z) => z.entity).join(","))}"
        aria-label="Verlichting ${esc(r.name)}">${icon}</button>`;
    } else main = `<span class="main static">${icon}</span>`;

    const bits = [];
    if (doors.length) bits.push(`<span class="alert">${doors.length > 1 ? "Deuren" : "Deur"} open</span>`);
    if (lightZones.length > 1) bits.push(zonesOn ? `${zonesOn} van ${lightZones.length} aan` : "Lichten uit");
    else if (r.lights || lightZones.length) bits.push(lit ? "Lichten aan" : "Lichten uit");

    const cl = r.climate && h.states[r.climate];
    let temp = "";
    let stepper = "";
    if (cl && !bad(cl)) {
      const cur = Number(cl.attributes.current_temperature);
      const goal = Number(this._goal(r.climate));
      const heating = cl.state !== "off" && Number.isFinite(goal) && goal - cur >= 0.3;
      temp = `<button class="temp" data-act="more-info" data-entity="${esc(r.climate)}">
        <span class="now num">${Number.isFinite(cur) ? fmt(h, cur, 1) : "—"}<small>°</small></span></button>`;
      stepper = cl.state === "off"
        ? `<div class="stepper"><span class="lab"><ha-icon icon="mdi:radiator-off"></ha-icon>Verwarming uit</span>
            <button data-act="more-info" data-entity="${esc(r.climate)}" aria-label="Thermostaat"><ha-icon icon="mdi:tune-variant"></ha-icon></button></div>`
        : `<div class="stepper"><span class="lab ${heating ? "heating" : ""}"><ha-icon icon="${heating ? "mdi:fire" : "mdi:thermostat"}"></ha-icon>${heating ? "Verwarmt naar" : "Ingesteld op"}</span>
            <button data-act="temp" data-entity="${esc(r.climate)}" data-dir="-1" aria-label="Lager"><ha-icon icon="mdi:minus"></ha-icon></button>
            <span class="set num">${Number.isFinite(goal) ? fmt(h, goal, goal % 1 ? 1 : 0) : "—"}°</span>
            <button data-act="temp" data-entity="${esc(r.climate)}" data-dir="1" aria-label="Hoger"><ha-icon icon="mdi:plus"></ha-icon></button></div>`;
    } else if (r.temperature) {
      const st = h.states[r.temperature.entity];
      const v = st && (r.temperature.attribute ? st.attributes[r.temperature.attribute] : st.state);
      temp = `<button class="temp" data-act="more-info" data-entity="${esc(r.temperature.entity)}">
        <span class="now num">${v !== undefined && v !== null ? fmt(h, v, 0) : "—"}<small>°</small></span></button>`;
    }

    const pills = zones.map((z) => {
      const st = h.states[z.entity];
      const on = isOn(st);
      return `<button class="pill ${on ? "on" : ""} ${bad(st) ? "unavailable" : ""}" data-act="toggle" data-entity="${esc(z.entity)}"
        data-hold="${esc(z.entity)}" aria-pressed="${on}"><ha-icon icon="${esc(z.icon || "mdi:lightbulb-outline")}"></ha-icon>${esc(z.name)}</button>`;
    });
    // script.toggle: a tap starts the scene; a tap while its script still runs (the bathroom colour loop) stops it
    const scenes = (r.scenes || []).map((s) => {
      const on = isOn(h.states[s.script]);
      return `<button class="pill scene ${on ? "on" : ""}" data-act="run" data-service="script.toggle"
        data-data='${esc(JSON.stringify({ entity_id: s.script }))}' aria-pressed="${on}"><ha-icon icon="${esc(s.icon || "mdi:palette-outline")}"></ha-icon>${esc(s.name)}</button>`;
    });
    const pillRow = pills.length || scenes.length
      ? `<div class="pills">${pills.join("")}${pills.length && scenes.length ? '<span class="sep"></span>' : ""}${scenes.join("")}</div>` : "";

    return `<section class="card room ${lit ? "lit" : ""}">
      <div class="rhead">${main}<div class="who"><div class="name">${esc(r.name)}</div><div class="meta">${bits.join(" · ")}</div></div>${temp}</div>
      ${pillRow}${stepper}</section>`;
  }

  _rooms() {
    const h = this._hass;
    const e = this._e;
    const lit = this._lit().map((l) => l.entity);
    const floors = this._floors.map((f) =>
      `${f.name ? `<div class="floor">${esc(f.name)}</div>` : ""}${(f.rooms || []).map((r) => this._room(r)).join("")}`).join("");

    // devices
    const cur = h.states[e.curtain];
    const curPos = cur?.attributes.current_position;
    const vac = h.states[e.vacuum];
    const vacBusy = vac && ["cleaning", "returning"].includes(vac.state);
    const washer = h.states[e.washer];
    const left = num(h, e.washer_left);
    const devices = `<div class="card stack">
      <div class="dev"><span class="main static"><ha-icon icon="mdi:curtains"></ha-icon></span>
        <button class="who" data-act="more-info" data-entity="${esc(e.curtain)}"><div class="name">Gordijn</div>
          <div class="meta">${bad(cur) ? "Niet bereikbaar" : `${word(COVER, cur.state)}${Number.isFinite(curPos) ? ` · ${curPos}%` : ""}`}</div></button>
        <div class="ctl">
          <button data-act="run" data-service="cover.open_cover" data-data='${esc(JSON.stringify({ entity_id: e.curtain }))}' aria-label="Openen"><ha-icon icon="mdi:arrow-expand-horizontal"></ha-icon></button>
          <button data-act="run" data-service="cover.stop_cover" data-data='${esc(JSON.stringify({ entity_id: e.curtain }))}' aria-label="Stop"><ha-icon icon="mdi:stop"></ha-icon></button>
          <button data-act="run" data-service="cover.close_cover" data-data='${esc(JSON.stringify({ entity_id: e.curtain }))}' aria-label="Sluiten"><ha-icon icon="mdi:arrow-collapse-horizontal"></ha-icon></button>
        </div></div>
      <div class="dev"><span class="main static"><ha-icon icon="mdi:robot-vacuum"></ha-icon></span>
        <button class="who" data-act="more-info" data-entity="${esc(e.vacuum)}"><div class="name">Brenda</div>
          <div class="meta">${esc(vac?.attributes.status ? word(VAC_STATUS, vac.attributes.status) : vac ? word(VACUUM, vac.state) : "—")}${isOn(h.states[e.vacuum_water]) ? ' · <span class="alert">waterreservoir leeg</span>' : ""}</div></button>
        <div class="ctl">
          <button data-act="run" data-service="${vacBusy ? "vacuum.pause" : "vacuum.start"}" data-data='${esc(JSON.stringify({ entity_id: e.vacuum }))}'
            aria-label="${vacBusy ? "Pauze" : "Starten"}"><ha-icon icon="${vacBusy ? "mdi:pause" : "mdi:play"}"></ha-icon></button>
          <button data-act="run" data-service="vacuum.return_to_base" data-data='${esc(JSON.stringify({ entity_id: e.vacuum }))}' aria-label="Naar dock"><ha-icon icon="mdi:home-import-outline"></ha-icon></button>
          <button data-act="navigate" data-path="/dashboard-floorplan/plan?mode=vacuum&amp;floor=gv" aria-label="Kamer stofzuigen"><ha-icon icon="mdi:floor-plan"></ha-icon></button>
        </div></div>
      <div class="dev"><span class="main static"><ha-icon icon="mdi:washing-machine"></ha-icon></span>
        <button class="who" data-act="more-info" data-entity="${esc(e.washer)}"><div class="name">Wasmachine</div>
          <div class="meta">${isOn(washer) ? `Draait${left !== null ? ` · nog ${fmt(h, left)} min` : ""}` : washer ? `Staat stil · ${relTime(h, washer.last_changed)}` : "—"}</div></button>
      </div></div>`;

    return `${this._top("Kamers", lit.length ? `${lit.length} ${lit.length === 1 ? "licht" : "lichten"} aan` : "Alle lichten uit",
      lit.length ? `<button class="iconbtn" data-act="off" data-entities="${esc(lit.join(","))}" aria-label="Alle lichten uit"><ha-icon icon="mdi:lightbulb-group-off-outline"></ha-icon></button>` : "")}
      <div class="humslot"></div>${floors}<div class="floor">Toestellen</div>${devices}`;
  }

  /* ---------- Security ---------- */

  _security() {
    const h = this._hass;
    const e = this._e;
    const st = h.states[e.alarm];
    const al = ALARM[st?.state] || { name: pretty(st?.state) || "—", icon: "mdi:shield-outline", tone: "muted" };
    const tone = al.tone === "muted" ? "var(--mp-muted)" : `var(--mp-${al.tone})`;
    const mode = (state, name, icon, service) => {
      const sel = st?.state === state;
      // disarming needs the code: hand that to HA's own keypad
      const act = service ? `data-act="run" data-service="${service}" data-data='${esc(JSON.stringify({ entity_id: e.alarm }))}'`
        : `data-act="more-info" data-entity="${esc(e.alarm)}"`;
      return `<button class="${sel ? "sel" : ""}" ${sel ? "" : act}><ha-icon icon="${icon}"></ha-icon>${name}</button>`;
    };
    const alarmCard = `<div class="card stack">
      <button class="hero" data-act="more-info" data-entity="${esc(e.alarm)}" style="--tone:${tone}">
        <span class="badge"><ha-icon icon="${al.icon}"></ha-icon></span>
        <span class="t"><b>${esc(al.name)}</b><small>${st ? `Gewijzigd ${esc(relTime(h, st.last_changed))}` : ""}</small></span></button>
      <div class="modes">
        ${mode("disarmed", "Uit", "mdi:shield-off-outline", null)}
        ${mode("armed_home", "Thuis", "mdi:shield-home", "alarm_control_panel.alarm_arm_home")}
        ${mode("armed_away", "Weg", "mdi:shield-lock", "alarm_control_panel.alarm_arm_away")}
      </div>
      <div class="note">Uitschakelen opent het klavier voor de code.</div></div>`;

    const doors = DOORS.map(([id, n, icons = ["mdi:door-open", "mdi:door-closed"]]) => {
      const s = h.states[id];
      const open = isOn(s);
      return `<button class="r ${open ? "alert" : ""}" data-act="more-info" data-entity="${esc(id)}">
        <ha-icon icon="${icons[open ? 0 : 1]}"></ha-icon><span class="k">${esc(n)}</span>
        <span class="v">${bad(s) ? "—" : `<b>${open ? "Open" : "Dicht"}</b> · ${esc(relTime(h, s.last_changed))}`}</span></button>`;
    }).join("");
    const motion = MOTION.map(([id, n]) => {
      const s = h.states[id];
      const on = isOn(s);
      return `<button class="r ${on ? "warn" : ""}" data-act="more-info" data-entity="${esc(id)}">
        <ha-icon icon="${on ? "mdi:motion-sensor" : "mdi:motion-sensor-off"}"></ha-icon><span class="k">${esc(n)}</span>
        <span class="v">${bad(s) ? "—" : `${on ? "<b>Beweging</b>" : "Rustig"} · ${esc(relTime(h, s.last_changed))}`}</span></button>`;
    }).join("");
    const batt = BATTERIES.map(([id, n]) => {
      const v = num(h, id);
      const low = v !== null && v < 20;
      const icon = v === null ? "mdi:battery-unknown" : `mdi:battery${v >= 95 ? "" : `-${Math.max(10, Math.round(v / 10) * 10)}`}`;
      return `<button class="r ${low ? "alert" : ""}" data-act="more-info" data-entity="${esc(id)}">
        <ha-icon icon="${icon}"></ha-icon><span class="k">${esc(n)}</span><span class="v"><b class="num">${v === null ? "—" : `${fmt(h, v)}%`}</b></span></button>`;
    }).join("");
    const open = DOORS.filter(([id]) => isOn(h.states[id])).length;
    return `${this._top("Beveiliging", open ? `${open} ${open === 1 ? "deur" : "deuren"} open` : "Alle deuren dicht")}
      ${alarmCard}
      <div class="sect">Deuren</div><div class="card rows">${doors}</div>
      <div class="sect">Camera's</div><div class="cams full">${CAMERAS.map((c) => this._camImg(c)).join("")}</div>
      <div class="sect">Beweging</div><div class="card rows">${motion}</div>
      <div class="sect">Batterijen</div><div class="card rows">${batt}</div>`;
  }

  /* ---------- Energy ---------- */

  async _loadHistory() {
    if (this._historyBusy || Date.now() - this._historyAt < 5 * 60000) return;
    this._historyBusy = true;
    const e = this._e;
    try {
      const end = new Date();
      const start = new Date(end.getTime() - 12 * 3600000);
      const res = await this._hass.callWS({
        type: "history/history_during_period", start_time: start.toISOString(), end_time: end.toISOString(),
        entity_ids: [e.grid, e.solar], minimal_response: true, no_attributes: true, significant_changes_only: false,
      });
      const bucket = (rows) => {
        const n = 72; // 10-minute buckets
        const sums = new Array(n).fill(0);
        const cnt = new Array(n).fill(0);
        let last = null;
        for (const p of rows || []) {
          const t = (p.lu ?? p.lc) * 1000;
          const v = Number(p.s);
          if (!Number.isFinite(v)) continue;
          const i = Math.floor((t - start.getTime()) / 600000);
          if (i >= 0 && i < n) { sums[i] += v; cnt[i] += 1; }
          last = v;
        }
        let carry = null;
        return sums.map((s, i) => { if (cnt[i]) carry = s / cnt[i]; return carry ?? last ?? 0; });
      };
      this._history = { start, grid: bucket(res[e.grid]), solar: bucket(res[e.solar]) };
      this._historyAt = Date.now();
    } catch (err) {
      this._history = this._history || null;
      this._historyAt = Date.now() - 4 * 60000; // retry in a minute
    }
    this._historyBusy = false;
    if (this._tab === "energy") this._render();
  }

  _chart() {
    const hist = this._history;
    if (!hist) return '<svg class="chart" viewBox="0 0 320 130"></svg>';
    const W = 320; const H = 130; const top = 8; const bot = 18;
    const n = hist.grid.length;
    const use = hist.grid.map((g, i) => Math.max(0, g + hist.solar[i]));
    const max = Math.max(500, ...use, ...hist.solar);
    const min = Math.min(0, ...hist.grid);
    const y = (v) => top + (H - top - bot) * (1 - (v - min) / (max - min));
    const x = (i) => (W * i) / (n - 1);
    const line = (arr) => arr.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
    const area = (arr) => `${line(arr)}L${W},${y(0).toFixed(1)}L0,${y(0).toFixed(1)}Z`;
    const ticks = [0, 4, 8, 12].map((hAgo) => {
      const t = new Date(hist.start.getTime() + (12 - hAgo) * 3600000);
      const lx = W * (12 - hAgo) / 12;
      return `<text class="ax" x="${Math.min(W - 14, Math.max(0, lx - (hAgo === 0 ? 24 : 12)))}" y="${H - 4}">${hAgo === 0 ? "nu" : `${String(t.getHours()).padStart(2, "0")}:00`}</text>`;
    }).join("");
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      <line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="var(--mp-line)" />
      <path d="${area(hist.solar)}" fill="color-mix(in srgb, var(--mp-sun) 28%, transparent)" stroke="none"/>
      <path d="${line(hist.solar)}" fill="none" stroke="var(--mp-sun)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
      <path d="${line(use)}" fill="none" stroke="var(--mp-home)" stroke-width="1.8" vector-effect="non-scaling-stroke"/>
      <path d="${line(hist.grid)}" fill="none" stroke="var(--mp-grid)" stroke-width="1.2" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>
      ${ticks}</svg>`;
  }

  _energy() {
    const h = this._hass;
    const e = this._e;
    this._loadHistory();
    const grid = num(h, e.grid);
    const solar = num(h, e.solar) ?? 0;
    const use = grid !== null ? Math.max(0, grid + solar) : null;
    const car = (num(h, e.car_power) ?? 0) * 1000;
    const [u, s, g] = [watts(h, use), watts(h, solar), watts(h, grid)];
    const exporting = grid !== null && grid < 0;
    let story;
    if (grid === null) story = "Geen live meterstand.";
    else if (exporting) story = `De zon dekt alles en ${g.v} ${g.u} gaat terug naar het net.`;
    else if (solar > 30) story = `De zon dekt nu ${fmt(h, Math.min(100, (solar / Math.max(1, use)) * 100), 0)}% van wat het huis verbruikt.`;
    else story = "Alles komt nu van het net.";
    if (car > 100) story += ` De auto neemt ${fmt(h, car / 1000, 1)} kW.`;

    const sum = (ids) => { const v = ids.map((id) => num(h, id)); return v.every((x) => x !== null) ? v.reduce((a, b) => a + b, 0) : null; };
    const price = num(h, e.price);
    const inj = num(h, e.price_injection);
    const gasP = num(h, e.price_gas);
    const demand = num(h, e.demand);
    const peak = num(h, e.peak);

    return `${this._top("Energie", `Bijgewerkt ${new Intl.DateTimeFormat(lang(h), { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date())}`,
      `<button class="iconbtn" data-act="navigate" data-path="/dashboard-energy" aria-label="Energiedashboard"><ha-icon icon="mdi:open-in-new"></ha-icon></button>`)}
      <div class="card">
        <div class="flow">
          <button class="n" style="--c:var(--mp-sun)" data-act="more-info" data-entity="${esc(e.solar)}"><span class="ic"><ha-icon icon="mdi:solar-power-variant-outline"></ha-icon></span>
            <b class="num">${s.v} <small>${s.u}</small></b><small>Zon</small></button>
          <button class="n" style="--c:var(--mp-home)"><span class="ic"><ha-icon icon="mdi:home-outline"></ha-icon></span>
            <b class="num">${u.v} <small>${u.u}</small></b><small>Huis</small></button>
          <button class="n" style="--c:var(--mp-grid)" data-act="more-info" data-entity="${esc(e.grid)}"><span class="ic"><ha-icon icon="${exporting ? "mdi:transmission-tower-import" : "mdi:transmission-tower-export"}"></ha-icon></span>
            <b class="num">${g.v} <small>${g.u}</small></b><small>${exporting ? "Naar het net" : "Van het net"}</small></button>
        </div>
        <div class="story">${esc(story)}</div>
      </div>
      <div class="sect">Laatste 12 uur</div>
      <div class="card">${this._chart()}
        <div class="legend"><span><i style="background:var(--mp-home)"></i>Huis</span><span><i style="background:var(--mp-sun)"></i>Zon</span>
          <span><i style="background:var(--mp-grid)"></i>Net</span></div></div>
      <div class="sect">Vandaag</div>
      <div class="card kv">
        <div><small>Afname</small><b class="num">${fmt(h, num(h, e.import_today), 1)} <small>kWh</small></b></div>
        <div><small>Teruglevering</small><b class="num">${fmt(h, num(h, e.export_today), 1)} <small>kWh</small></b></div>
        <div><small>Gas</small><b class="num">${fmt(h, num(h, e.gas_today), 1)} <small>m³</small></b></div>
        <div><small>Zon</small><b class="num">${fmt(h, (num(h, e.solar_today) ?? 0) / 1000, 1)} <small>kWh</small></b></div>
        <div><small>Zelfverbruik</small><b class="num">${fmt(h, num(h, e.self_rate_today), 0)}<small>%</small></b></div>
        <div><small>Kosten</small><b class="num">€ ${fmt(h, sum(e.cost_today), 2)}</b></div>
      </div>
      <div class="sect">Vooruitzicht</div>
      <div class="card rows">
        <div class="r"><ha-icon icon="mdi:weather-sunny"></ha-icon><span class="k">Nog zon vandaag</span><span class="v"><b class="num">${fmt(h, num(h, e.forecast_left), 1)}</b> kWh</span></div>
        <div class="r"><ha-icon icon="mdi:weather-partly-cloudy"></ha-icon><span class="k">Zon morgen</span><span class="v"><b class="num">${fmt(h, num(h, e.forecast_tomorrow), 1)}</b> kWh</span></div>
        <div class="r ${demand !== null && peak !== null && demand > peak ? "alert" : ""}"><ha-icon icon="mdi:speedometer"></ha-icon><span class="k">Kwartiervermogen</span>
          <span class="v"><b class="num">${fmt(h, (demand ?? 0) / 1000, 2)}</b> / ${fmt(h, (peak ?? 0) / 1000, 2)} kW piek</span></div>
        <div class="r"><ha-icon icon="mdi:calendar-month-outline"></ha-icon><span class="k">Deze maand</span><span class="v"><b class="num">€ ${fmt(h, sum(e.cost_month), 2)}</b></span></div>
      </div>
      <div class="sect">Prijzen</div>
      <div class="card kv">
        <div><small>Stroom</small><b class="num">€ ${fmt(h, price, 3)}</b></div>
        <div><small>Injectie</small><b class="num">€ ${fmt(h, inj, 3)}</b></div>
        <div><small>Gas</small><b class="num">€ ${fmt(h, gasP, 3)}</b></div>
      </div>`;
  }

  /* ---------- Car ---------- */

  _car() {
    const h = this._hass;
    const e = this._e;
    const batt = num(h, e.car_battery);
    const range = num(h, e.car_range);
    const chg = h.states[e.car_charging]?.state || "unknown";
    const charging = chg === "charging";
    const limit = num(h, e.car_limit);
    const power = num(h, e.car_power);
    const amps = num(h, e.car_amps);
    const loc = h.states[e.car_location];
    const place = !loc ? "—" : where(loc.state);
    const session = h.states[e.car_session]?.state;
    const fullAt = h.states[e.car_full_at];
    const r = 46; const c = 2 * Math.PI * r;
    const frac = Math.max(0, Math.min(1, (batt ?? 0) / 100));
    const limFrac = limit !== null ? limit / 100 : null;
    const ringColor = (batt ?? 0) < 20 ? "var(--mp-warn)" : charging ? "var(--mp-good)" : "var(--mp-car)";
    const limitTick = limFrac !== null ? (() => {
      const a = limFrac * 2 * Math.PI - Math.PI / 2;
      return `<line x1="${56 + 40 * Math.cos(a)}" y1="${56 + 40 * Math.sin(a)}" x2="${56 + 53 * Math.cos(a)}" y2="${56 + 53 * Math.sin(a)}" stroke="var(--mp-text)" stroke-width="2" stroke-linecap="round" opacity=".55"/>`;
    })() : "";

    let chargeLine;
    if (charging) {
      chargeLine = `<span class="chg">Laadt · ${fmt(h, power, 1)} kW${amps !== null ? ` · ${fmt(h, amps)} A` : ""}</span>`;
      if (!bad(fullAt)) chargeLine += `<span>Vol ${esc(relTime(h, fullAt.state))}</span>`;
    } else if (chg === "disconnected") chargeLine = "<span>Niet ingeplugd</span>";
    else chargeLine = `<span>${esc(word(CHARGING, chg))}</span>`;

    const lock = h.states[e.car_lock];
    const locked = lock?.state === "locked";
    const clim = h.states[e.car_climate];
    const climOn = clim && clim.state !== "off" && !bad(clim);
    const sentry = isOn(h.states[e.car_sentry]);
    const defrost = isOn(h.states[e.car_defrost]);
    const inside = num(h, e.car_inside);
    const unlockArmed = this._armed === "car-unlock";
    const svc = (s, extra = {}) => `data-act="run" data-service="${s}" data-data='${esc(JSON.stringify({ ...extra }))}'`;

    const ctl = (opts) => `<button class="ctl2 ${opts.cls || ""}" ${opts.act} data-hold="${esc(opts.entity)}">
      <ha-icon icon="${opts.icon}"></ha-icon><span class="t">${esc(opts.name)}<small>${opts.sub}</small></span></button>`;

    const openings = [[e.car_trunk, "Koffer"], [e.car_frunk, "Voorkoffer"], [e.car_port, "Laadklep"]]
      .filter(([id]) => isOn(h.states[id])).map(([, n]) => n);

    return `${this._top("Bizzylectric", `${esc(place)}${loc && !bad(loc) ? ` · ${esc(relTime(h, loc.last_changed))}` : ""}`,
      `<button class="iconbtn" data-act="navigate" data-path="/dashboard-car" aria-label="Autodashboard"><ha-icon icon="mdi:open-in-new"></ha-icon></button>`)}
      <div class="card ring">
        <svg viewBox="0 0 112 112" aria-hidden="true">
          <circle cx="56" cy="56" r="${r}" fill="none" stroke="var(--mp-quiet-hover)" stroke-width="10"/>
          <circle cx="56" cy="56" r="${r}" fill="none" stroke="${ringColor}" stroke-width="10" stroke-linecap="round"
            stroke-dasharray="${(c * frac).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 56 56)"/>
          ${limitTick}
          <text x="56" y="62" text-anchor="middle" font-size="22" font-weight="500" fill="var(--mp-text)">${fmt(h, batt, 0)}%</text>
        </svg>
        <div class="info"><b class="num">${fmt(h, range, 0)} km</b>${chargeLine}
          ${limit !== null ? `<span>Limiet ${fmt(h, limit)}%</span>` : ""}
          ${session && !["idle", "unknown", "unavailable"].includes(session) ? `<span>Plan: ${esc(word(SESSION, session))}</span>` : ""}</div>
      </div>
      ${openings.length ? `<div class="alerts">${this._alertRow({ tone: "var(--mp-warn)", icon: "mdi:car-door", text: `${openings.join(", ")} open`, entity: e.car_trunk })}</div>` : ""}
      <div class="sect">Bediening</div>
      <div class="ctls">
        ${ctl({ entity: e.car_lock, name: locked ? "Op slot" : "Niet op slot", icon: locked ? "mdi:lock" : "mdi:lock-open-variant",
          cls: `${locked ? "" : "warn"} ${unlockArmed ? "confirm" : ""}`,
          sub: locked ? (unlockArmed ? "Tik opnieuw om te openen" : "Tik om te openen") : "Tik om op slot te doen",
          act: locked ? `${svc("lock.unlock", { entity_id: e.car_lock })} ${this._confirmAttrs("car-unlock")}` : svc("lock.lock", { entity_id: e.car_lock }) })}
        ${ctl({ entity: e.car_climate, name: "Klimaat", icon: climOn ? "mdi:fan" : "mdi:fan-off", cls: climOn ? "on" : "",
          sub: `${climOn ? "Aan" : "Uit"}${inside !== null ? ` · ${fmt(h, inside, 0)}° binnen` : ""}`,
          act: svc(climOn ? "climate.turn_off" : "climate.turn_on", { entity_id: e.car_climate }) })}
        ${ctl({ entity: e.car_defrost, name: "Ontdooien", icon: "mdi:car-defrost-front", cls: defrost ? "on" : "", sub: defrost ? "Aan" : "Uit",
          act: `data-act="toggle" data-entity="${esc(e.car_defrost)}"` })}
        ${ctl({ entity: e.car_sentry, name: "Schildwacht", icon: sentry ? "mdi:cctv" : "mdi:cctv-off", cls: sentry ? "on" : "", sub: sentry ? "Waakt" : "Uit",
          act: `data-act="toggle" data-entity="${esc(e.car_sentry)}"` })}
      </div>
      <div class="sect">Laden<button class="link" data-act="navigate" data-path="/dashboard-car">Details</button></div>
      <div class="card rows">
        <div class="r"><ha-icon icon="mdi:ev-station"></ha-icon><span class="k">Status</span><span class="v"><b>${esc(word(CHARGING, chg))}</b></span></div>
        <button class="r" data-act="more-info" data-entity="${esc(e.car_session)}"><ha-icon icon="mdi:calendar-clock-outline"></ha-icon><span class="k">Slim laden</span>
          <span class="v"><b>${esc(session ? word(SESSION, session) : "—")}</b></span></button>
        <button class="r" data-act="more-info" data-entity="${esc(e.car_added)}"><ha-icon icon="mdi:battery-plus-outline"></ha-icon><span class="k">Laatste laadbeurt</span>
          <span class="v"><b class="num">${fmt(h, num(h, e.car_added), 1)}</b> kWh</span></button>
        <button class="r" data-act="more-info" data-entity="${esc(e.car_limit)}"><ha-icon icon="mdi:battery-arrow-up-outline"></ha-icon><span class="k">Laadlimiet</span>
          <span class="v"><b class="num">${fmt(h, limit)}</b>%</span></button>
      </div>`;
  }

  /* ---------- render ---------- */

  _render(force) {
    if (!this._hass || !this._config) return;
    this._lastRender = Date.now();
    if (!this._built) {
      this.shadowRoot.innerHTML = `<style>${STYLE}</style><div class="wrap"></div><nav><div class="in"></div></nav>`;
      this._wrap = this.shadowRoot.querySelector(".wrap");
      this._nav = this.shadowRoot.querySelector("nav .in");
      this._built = true;
    }
    const alerts = this._alerts();
    const secAlert = alerts.some((a) => a.sec);
    this._nav.innerHTML = TABS.map((t) => `<button class="${t.id === this._tab ? "sel" : ""}" data-act="tab" data-tab="${t.id}"
      aria-current="${t.id === this._tab ? "page" : "false"}"><ha-icon icon="${t.icon}"></ha-icon>${t.name}
      ${t.id === "security" && secAlert ? '<span class="dot"></span>' : ""}</button>`).join("");
    const page = { home: () => this._home(), rooms: () => this._rooms(), security: () => this._security(),
      energy: () => this._energy(), car: () => this._car() }[this._tab] || (() => this._home());
    this._wrap.innerHTML = page();
    this._mountHumidity();
    void force;
  }
}

if (!customElements.get("mobile-panel-card")) customElements.define("mobile-panel-card", MobilePanelCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "mobile-panel-card")) {
  window.customCards.push({ type: "mobile-panel-card", name: "Mobiel paneel", description: "Het hele telefoondashboard in één kaart" });
}

console.info(`%c mobile-panel ${VERSION} `, "background:#6ea8e0;color:#1c1c1c;border-radius:3px");

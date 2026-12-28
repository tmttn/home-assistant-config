"""Notifies when a device keeps dropping to `unavailable` (flapping).

A device that briefly goes unavailable over and over (weak wifi, failing
power supply) breaks the automations that use it without ever being down
long enough to notice. This counts each entity's drops to unavailable (or to
Miele's `not_connected`, see CLOUD_PLATFORMS) in a sliding window and sends
one push when an entity reaches the threshold.

All entities of one device usually drop together, so alerts are collected
for BATCH_DELAY_S seconds and sent as one message with one line per device.
Once a device has alerted, its other entities stay quiet for COOLDOWN_S.

Needs `hass_is_global: true` in the pyscript config: the entity and device
registries tell which integration and device an entity belongs to.

Counts live in memory: a restart or pyscript reload starts them from zero,
which only delays an alert. Drops during the first STARTUP_GRACE_S seconds
are ignored, because entities start out unavailable while integrations load.
"""
import sys
import time

sys.path.append("/config/pyscript")

from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from python_modules.flap_detector import (
    Cooldown,
    FlapDetector,
    format_alert_lines,
    is_cloud_outage,
)

# Notify entity (notify.send_message): the push is title + message only.
NOTIFY_ENTITY = "notify.bizzyphone"
THRESHOLD = 5  # drops to unavailable ...
WINDOW_S = 3600  # ... within this many seconds
COOLDOWN_S = 12 * 3600  # at most one alert per device per 12 hours
BATCH_DELAY_S = 120
STARTUP_GRACE_S = 300
IGNORED_DOMAINS = {
    "automation",
    "device_tracker",
    "person",
    "scene",
    "script",
    "sun",
    "update",
    "zone",
}
# Integrations that mark all their entities unavailable whenever a call to
# their cloud API fails (timeouts, HTTP 500), while the device itself stays
# connected. Their `unavailable` says nothing about the device's wifi or power.
# This covers every entity of such a device, helpers based on it included.
CLOUD_PLATFORMS = {
    # Miele: the washer's status sensor stays available and reports
    # `not_connected` when the washer really loses its connection; that state
    # is counted as a drop below.
    "miele",
}

detector = FlapDetector(THRESHOLD, WINDOW_S, COOLDOWN_S)
device_cooldown = Cooldown(COOLDOWN_S)
loaded_at = time.monotonic()
pending = {}
flush_scheduled = False


def registry_info(entity_id):
    """(integrations, group key, group name): the group is the entity's device.

    The integrations are the entity's own and those of its device.
    """
    entry = er.async_get(hass).async_get(entity_id)
    if entry is None:
        return set(), entity_id, None
    integrations = {entry.platform}
    device = dr.async_get(hass).async_get(entry.device_id) if entry.device_id else None
    if device is None:
        return integrations, entity_id, None
    for config_entry_id in device.config_entries:
        config_entry = hass.config_entries.async_get_entry(config_entry_id)
        if config_entry is not None:
            integrations.add(config_entry.domain)
    return integrations, device.id, device.name_by_user or device.name


@event_trigger(
    "state_changed",
    "new_state is not None and old_state is not None"
    " and new_state.state in ('unavailable', 'not_connected')"
    " and old_state.state not in ('unavailable', 'not_connected')",
)
def flap_monitor_record(entity_id=None, new_state=None, **kwargs):
    global flush_scheduled
    now = time.monotonic()
    if now - loaded_at < STARTUP_GRACE_S:
        return
    if entity_id.split(".", 1)[0] in IGNORED_DOMAINS:
        return
    integrations, group, group_name = registry_info(entity_id)
    if is_cloud_outage(new_state.state, integrations, CLOUD_PLATFORMS):
        return
    if not detector.record(entity_id, now):
        return
    if device_cooldown.active(group, now):
        return
    name = new_state.attributes.get("friendly_name", entity_id)
    pending[entity_id] = (group, group_name or name, name, detector.count(entity_id, now))
    if flush_scheduled:
        return
    flush_scheduled = True
    task.sleep(BATCH_DELAY_S)
    flush_scheduled = False
    flap_monitor_flush()


def flap_monitor_flush():
    if not pending:
        return
    alerts = list(pending.values())
    pending.clear()
    now = time.monotonic()
    for group, _, _, _ in alerts:
        device_cooldown.start(group, now)
    lines = format_alert_lines(alerts, WINDOW_S // 60)
    service.call(
        "notify",
        "send_message",
        entity_id=NOTIFY_ENTITY,
        title="Toestel valt steeds weg 📡",
        message="Deze worden steeds onbeschikbaar:\n" + "\n".join(lines)
        + "\nCheck het wifi-/Zigbee-signaal of de voeding.",
    )

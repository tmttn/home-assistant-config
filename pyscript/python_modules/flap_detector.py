"""Detects entities that keep dropping to `unavailable` (flapping).

Pure logic, no Home Assistant imports, so it can be unit-tested outside
pyscript. `pyscript/flap_monitor.py` feeds it state changes.
"""
from collections import deque


class Cooldown:
    """Remembers per key when it last alerted, to hold back repeat alerts."""

    def __init__(self, seconds):
        self.seconds = seconds
        self._last = {}

    def active(self, key, now):
        """True while `key` alerted less than `seconds` before `now`."""
        last = self._last.get(key)
        return last is not None and now - last < self.seconds

    def start(self, key, now):
        self._last[key] = now


class FlapDetector:
    """Counts drops to unavailable per entity in a sliding time window.

    `record()` returns True once per alert: when an entity reaches
    `threshold` drops within `window_s` seconds and has not been alerted on
    in the last `cooldown_s` seconds.
    """

    def __init__(self, threshold, window_s, cooldown_s):
        if threshold < 1:
            raise ValueError("threshold must be at least 1")
        self.threshold = threshold
        self.window_s = window_s
        self._cooldown = Cooldown(cooldown_s)
        self._drops = {}

    def _prune(self, drops, now):
        while drops and now - drops[0] > self.window_s:
            drops.popleft()

    def record(self, entity_id, now):
        """Record a drop to unavailable at `now` (seconds). Returns True to alert."""
        drops = self._drops.setdefault(entity_id, deque())
        drops.append(now)
        self._prune(drops, now)
        if len(drops) < self.threshold:
            return False
        if self._cooldown.active(entity_id, now):
            return False
        self._cooldown.start(entity_id, now)
        return True

    def count(self, entity_id, now):
        """Number of drops for `entity_id` inside the window ending at `now`."""
        drops = self._drops.get(entity_id)
        if not drops:
            return 0
        self._prune(drops, now)
        return len(drops)


def is_cloud_outage(state, integrations, cloud_platforms):
    """True when a drop only says that a cloud API failed, not the device.

    `integrations` holds the integration of the entity and those of its
    device. The device's count too, because a helper on a cloud entity (such
    as a statistics sensor) drops along with it but has its own integration.
    """
    return state == "unavailable" and not cloud_platforms.isdisjoint(integrations)


def format_alert_lines(alerts, window_min):
    """One push line per device, sorted by name.

    `alerts` holds a (group_key, group_name, entity_name, count) tuple per
    flapping entity; entities of one device share a group_key. A device with
    several flapping entities gets one line with their number and the highest
    count, so a device that drops as a whole does not fill the push.
    """
    groups = {}
    for key, group_name, entity_name, count in alerts:
        group = groups.setdefault(key, {"name": group_name, "entities": [], "count": 0})
        group["entities"].append(entity_name)
        group["count"] = max(group["count"], count)
    lines = []
    for group in groups.values():
        if len(group["entities"]) == 1:
            label = group["entities"][0]
            detail = f"{group['count']}× in {window_min} min"
        else:
            label = group["name"]
            detail = f"{len(group['entities'])} entiteiten, {group['count']}× in {window_min} min"
        lines.append((label, f"- {label} ({detail})"))
    return [line for _, line in sorted(lines)]

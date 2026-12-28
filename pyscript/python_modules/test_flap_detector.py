"""Run with: python3 -m pytest pyscript/python_modules/test_flap_detector.py"""
import pytest

from flap_detector import Cooldown, FlapDetector, format_alert_lines, is_cloud_outage


def make():
    return FlapDetector(threshold=3, window_s=3600, cooldown_s=6 * 3600)


def test_alerts_when_threshold_reached_within_window():
    d = make()
    assert d.record("cover.x", 0) is False
    assert d.record("cover.x", 100) is False
    assert d.record("cover.x", 200) is True


def test_old_drops_fall_out_of_window():
    d = make()
    d.record("cover.x", 0)
    d.record("cover.x", 100)
    assert d.record("cover.x", 3801) is False
    assert d.count("cover.x", 3801) == 1


def test_cooldown_suppresses_repeat_alerts_then_expires():
    d = make()
    for t in (0, 10, 20):
        d.record("cover.x", t)
    assert d.record("cover.x", 30) is False
    for t in (6 * 3600 + 20, 6 * 3600 + 25):
        d.record("cover.x", t)
    assert d.record("cover.x", 6 * 3600 + 30) is True


def test_entities_are_counted_separately():
    d = make()
    d.record("cover.x", 0)
    d.record("cover.x", 1)
    assert d.record("light.y", 2) is False
    assert d.record("cover.x", 3) is True


def test_rejects_threshold_below_one():
    with pytest.raises(ValueError):
        FlapDetector(threshold=0, window_s=1, cooldown_s=1)


def test_cooldown_is_per_key_and_expires():
    c = Cooldown(60)
    assert c.active("dev", 0) is False
    c.start("dev", 0)
    assert c.active("dev", 59) is True
    assert c.active("other", 59) is False
    assert c.active("dev", 60) is False


def test_alert_lines_group_entities_of_one_device():
    alerts = [
        ("dev-washer", "Wasmachine", "Wasmachine Deur", 5),
        ("dev-washer", "Wasmachine", "Wasmachine Aan/uit", 6),
        ("dev-washer", "Wasmachine", "Wasmachine Probleem", 5),
    ]
    assert format_alert_lines(alerts, 60) == [
        "- Wasmachine (3 entiteiten, 6× in 60 min)",
    ]


def test_alert_lines_name_a_single_entity_and_sort_by_name():
    alerts = [
        ("dev-z", "Zolder", "Zolder Temperatuur", 5),
        ("sensor.x", "Garage contact", "Garage contact", 7),
    ]
    assert format_alert_lines(alerts, 60) == [
        "- Garage contact (7× in 60 min)",
        "- Zolder Temperatuur (5× in 60 min)",
    ]


CLOUD = {"miele"}


def test_unavailable_entity_of_a_cloud_integration_is_a_cloud_outage():
    assert is_cloud_outage("unavailable", {"miele"}, CLOUD) is True


def test_unavailable_helper_on_a_cloud_device_is_a_cloud_outage():
    # A statistics helper based on a Miele sensor is linked to the washer.
    assert is_cloud_outage("unavailable", {"statistics", "miele"}, CLOUD) is True


def test_cloud_device_that_reports_itself_offline_is_not_a_cloud_outage():
    assert is_cloud_outage("not_connected", {"miele"}, CLOUD) is False


def test_unavailable_entity_of_a_local_device_is_not_a_cloud_outage():
    assert is_cloud_outage("unavailable", {"statistics", "zha"}, CLOUD) is False
    assert is_cloud_outage("unavailable", set(), CLOUD) is False

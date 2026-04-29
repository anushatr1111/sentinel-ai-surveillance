"""Alert management system."""
import logging
import time
import json
from pathlib import Path
from typing import List, Optional
from datetime import datetime

logger = logging.getLogger(__name__)

ALERTS_FILE = Path("logs/alerts.json")
HISTORY_FILE = Path("logs/detection_history.json")
SCREENSHOTS_DIR = Path("screenshots")

def _load_json(path: Path) -> list:
    try:
        if path.exists():
            return json.loads(path.read_text())
    except Exception as e:
        logger.error(f"Load JSON error {path}: {e}")
    return []

def _save_json(path: Path, data: list):
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data[-500:], indent=2))  # keep last 500
    except Exception as e:
        logger.error(f"Save JSON error {path}: {e}")

def add_alert(alert_type: str, message: str, threat_level: str, metadata: dict = None) -> dict:
    try:
        alert = {
            "id": f"alert_{int(time.time()*1000)}",
            "type": alert_type,
            "message": message,
            "threat_level": threat_level,
            "timestamp": datetime.utcnow().isoformat(),
            "metadata": metadata or {}
        }
        alerts = _load_json(ALERTS_FILE)
        alerts.append(alert)
        _save_json(ALERTS_FILE, alerts)
        logger.warning(f"ALERT [{threat_level}]: {message}")
        return alert
    except Exception as e:
        logger.error(f"Add alert error: {e}")
        return {}

def add_detection_event(source: str, detections: list, threat_level: str) -> dict:
    try:
        event = {
            "id": f"event_{int(time.time()*1000)}",
            "source": source,
            "detections": [d.get("label","unknown") for d in detections],
            "count": len(detections),
            "threat_level": threat_level,
            "timestamp": datetime.utcnow().isoformat()
        }
        history = _load_json(HISTORY_FILE)
        history.append(event)
        _save_json(HISTORY_FILE, history)
        return event
    except Exception as e:
        logger.error(f"Add detection event error: {e}")
        return {}

def get_alerts(limit: int = 50) -> List[dict]:
    try:
        return _load_json(ALERTS_FILE)[-limit:][::-1]
    except Exception as e:
        logger.error(f"Get alerts error: {e}")
        return []

def get_detection_history(limit: int = 100) -> List[dict]:
    try:
        return _load_json(HISTORY_FILE)[-limit:][::-1]
    except Exception as e:
        logger.error(f"Get history error: {e}")
        return []

def get_analytics() -> dict:
    try:
        history = _load_json(HISTORY_FILE)
        label_counts: dict = {}
        threat_counts = {"Low": 0, "Medium": 0, "High": 0, "Critical": 0}
        for event in history:
            for label in event.get("detections", []):
                label_counts[label] = label_counts.get(label, 0) + 1
            tl = event.get("threat_level", "Low")
            threat_counts[tl] = threat_counts.get(tl, 0) + 1
        return {
            "total_events": len(history),
            "label_counts": label_counts,
            "threat_counts": threat_counts,
            "total_alerts": len(_load_json(ALERTS_FILE))
        }
    except Exception as e:
        logger.error(f"Analytics error: {e}")
        return {}

def save_screenshot(image_bytes: bytes, prefix: str = "detection") -> Optional[str]:
    try:
        SCREENSHOTS_DIR.mkdir(parents=True, exist_ok=True)
        filename = f"{prefix}_{int(time.time())}.jpg"
        path = SCREENSHOTS_DIR / filename
        path.write_bytes(image_bytes)
        return str(path)
    except Exception as e:
        logger.error(f"Screenshot save error: {e}")
        return None

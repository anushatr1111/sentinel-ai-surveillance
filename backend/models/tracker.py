"""
SENTINEL AI — Upgraded Tracker v2
- ByteTrack with lower track_thresh=0.3 for small object retention
- Trajectory prediction
- Robust error handling
"""
import logging
import time
from typing import Dict, List, Optional
import numpy as np

logger = logging.getLogger(__name__)


class SentinelTracker:
    """
    IoU-based tracker with ByteTrack-style low-confidence track retention.
    track_thresh=0.3 ensures small/distant objects are not dropped.
    Includes trajectory prediction for movement direction.
    """

    def __init__(self, track_thresh: float = 0.3, max_age: int = 40, min_hits: int = 1):
        self.track_thresh = track_thresh   # lowered for small object retention
        self.max_age = max_age
        self.min_hits = min_hits
        self.tracks: Dict[int, dict] = {}
        self.next_id = 1

    def update(self, detections: List[dict]) -> List[dict]:
        """Update tracker with new detections, return detections with track IDs."""
        try:
            if not detections:
                self._age_all()
                return []

            # Split into high/low confidence (ByteTrack approach)
            high_conf = [d for d in detections if d.get("confidence", 0) >= self.track_thresh]
            low_conf  = [d for d in detections if d.get("confidence", 0) < self.track_thresh]

            tracked_results = []
            used_ids = set()

            # Match high-confidence detections first
            for det in high_conf:
                track_id = self._match_or_create(det, used_ids)
                used_ids.add(track_id)
                tracked_results.append(self._enrich(det, track_id))

            # Match low-confidence against existing tracks (ByteTrack second pass)
            for det in low_conf:
                best_id = self._find_best_existing(det, used_ids, iou_thresh=0.2)
                if best_id is not None:
                    used_ids.add(best_id)
                    tracked_results.append(self._enrich(det, best_id))
                # Don't create new tracks for low-confidence detections

            self._age_all(used_ids)
            return tracked_results

        except Exception as e:
            logger.error(f"Tracker update error: {e}")
            return detections  # return untracked as safe fallback

    def _match_or_create(self, det: dict, used_ids: set) -> int:
        """Find best matching track or create a new one."""
        try:
            best_id, best_iou = None, 0.3
            bbox = det.get("bbox", [0, 0, 0, 0])

            for tid, track in self.tracks.items():
                if tid in used_ids:
                    continue
                if track["label"] != det.get("label", ""):
                    continue  # label-gated matching
                iou = self._iou(bbox, track["bbox"])
                if iou > best_iou:
                    best_iou = iou
                    best_id = tid

            if best_id is not None:
                self.tracks[best_id].update({
                    "bbox": bbox,
                    "confidence": det.get("confidence", 0),
                    "age": 0,
                    "hits": self.tracks[best_id].get("hits", 0) + 1,
                    "history": (self.tracks[best_id].get("history", []) + [self._center(bbox)])[-25:]
                })
                return best_id

            # New track
            tid = self.next_id
            self.next_id += 1
            self.tracks[tid] = {
                "bbox": bbox,
                "label": det.get("label", ""),
                "confidence": det.get("confidence", 0),
                "age": 0, "hits": 1,
                "first_seen": time.time(),
                "history": [self._center(bbox)]
            }
            return tid
        except Exception as e:
            logger.error(f"Track match error: {e}")
            return self.next_id

    def _find_best_existing(self, det: dict, used_ids: set, iou_thresh: float) -> Optional[int]:
        """Find existing track for low-confidence detection."""
        try:
            best_id, best_iou = None, iou_thresh
            bbox = det.get("bbox", [0, 0, 0, 0])
            for tid, track in self.tracks.items():
                if tid in used_ids:
                    continue
                iou = self._iou(bbox, track["bbox"])
                if iou > best_iou:
                    best_iou = iou
                    best_id = tid
            return best_id
        except Exception as e:
            logger.error(f"Low-conf match error: {e}")
            return None

    def _enrich(self, det: dict, track_id: int) -> dict:
        """Add tracking info and trajectory prediction to detection."""
        try:
            track = self.tracks.get(track_id, {})
            history = track.get("history", [])
            trajectory = history[-6:] if len(history) >= 2 else []
            direction = self._predict_direction(history)

            return {
                **det,
                "track_id": track_id,
                "trajectory": trajectory,
                "direction": direction,
                "track_hits": track.get("hits", 1),
                "track_age": track.get("age", 0)
            }
        except Exception as e:
            logger.error(f"Track enrich error: {e}")
            return {**det, "track_id": track_id}

    def _predict_direction(self, history: list) -> str:
        """Predict movement direction from trajectory history."""
        try:
            if len(history) < 3:
                return "stationary"
            recent = history[-3:]
            dx = recent[-1][0] - recent[0][0]
            dy = recent[-1][1] - recent[0][1]
            if abs(dx) < 5 and abs(dy) < 5:
                return "stationary"
            if abs(dx) > abs(dy):
                return "moving right" if dx > 0 else "moving left"
            return "moving down" if dy > 0 else "moving up"
        except Exception:
            return "unknown"

    def _age_all(self, active_ids: set = None):
        """Age all tracks, remove stale ones."""
        try:
            to_remove = []
            for tid in self.tracks:
                if active_ids and tid in active_ids:
                    continue
                self.tracks[tid]["age"] = self.tracks[tid].get("age", 0) + 1
                if self.tracks[tid]["age"] > self.max_age:
                    to_remove.append(tid)
            for tid in to_remove:
                del self.tracks[tid]
        except Exception as e:
            logger.error(f"Track aging error: {e}")

    def _center(self, bbox: list) -> list:
        try:
            return [(bbox[0]+bbox[2])//2, (bbox[1]+bbox[3])//2]
        except Exception:
            return [0, 0]

    def _iou(self, b1: list, b2: list) -> float:
        try:
            x1 = max(b1[0], b2[0]); y1 = max(b1[1], b2[1])
            x2 = min(b1[2], b2[2]); y2 = min(b1[3], b2[3])
            inter = max(0, x2-x1) * max(0, y2-y1)
            a1 = (b1[2]-b1[0]) * (b1[3]-b1[1])
            a2 = (b2[2]-b2[0]) * (b2[3]-b2[1])
            union = a1 + a2 - inter
            return inter / union if union > 0 else 0
        except Exception:
            return 0

    def reset(self):
        """Reset all tracks (use between video sessions)."""
        self.tracks.clear()
        self.next_id = 1


def get_tracker() -> SentinelTracker:
    return SentinelTracker(track_thresh=0.3)

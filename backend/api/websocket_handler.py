"""
WebSocket handler for real-time webcam detection.
"""
import logging
import base64
import asyncio
import json
import time
import cv2
import numpy as np
from fastapi import WebSocket, WebSocketDisconnect
from models.detector import get_detector
from models.tracker import get_tracker
from utils.alert_manager import add_alert, add_detection_event

logger = logging.getLogger(__name__)

async def webcam_ws_handler(websocket: WebSocket):
    """Handle real-time webcam detection via WebSocket."""
    await websocket.accept()
    cap = None
    tracker = get_tracker()

    try:
        # Expect init message with token
        init_msg = await asyncio.wait_for(websocket.receive_text(), timeout=10.0)
        init_data = json.loads(init_msg)
        thermal_mode = init_data.get("thermal", False)

        detector = get_detector()
        if not detector._models_loaded:
            await websocket.send_json({"type": "error", "message": "Models not loaded"})
            return

        # Open webcam
        try:
            cap = cv2.VideoCapture(0)
            if not cap.isOpened():
                await websocket.send_json({"type": "error", "message": "Camera not accessible"})
                return
            cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
            cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
        except Exception as e:
            logger.error(f"Camera open error: {e}")
            await websocket.send_json({"type": "error", "message": f"Camera error: {str(e)}"})
            return

        await websocket.send_json({"type": "status", "message": "Camera started"})

        frame_count = 0
        last_result = None

        while True:
            try:
                # Check for client messages (stop command)
                try:
                    msg = await asyncio.wait_for(websocket.receive_text(), timeout=0.01)
                    data = json.loads(msg)
                    if data.get("command") == "stop":
                        break
                    if "thermal" in data:
                        thermal_mode = data["thermal"]
                except asyncio.TimeoutError:
                    pass

                ret, frame = cap.read()
                if not ret:
                    logger.warning("Frame capture failed")
                    await asyncio.sleep(0.1)
                    continue

                frame_count += 1

                # Run detection every 3 frames for performance
                if frame_count % 3 == 0:
                    try:
                        proc = detector.apply_thermal_filter(frame) if thermal_mode else frame
                        result = detector.detect_image(proc)
                        tracked = tracker.update(result.get("detections", []))
                        result["detections"] = tracked
                        last_result = result

                        # Alert on weapon detection
                        if result["threat_level"] == "Critical":
                            add_alert("webcam", result["scene_summary"], "Critical",
                                      {"source": "webcam"})
                    except Exception as e:
                        logger.error(f"Detection error frame {frame_count}: {e}")

                # Annotate and send frame
                annotated = frame
                if last_result:
                    try:
                        proc_frame = detector.apply_thermal_filter(frame) if thermal_mode else frame
                        annotated = detector.annotate_image(proc_frame, last_result)
                    except Exception as e:
                        logger.error(f"Annotation error: {e}")

                _, buffer = cv2.imencode(".jpg", annotated, [cv2.IMWRITE_JPEG_QUALITY, 75])
                frame_b64 = base64.b64encode(buffer).decode()

                payload = {
                    "type": "frame",
                    "frame": f"data:image/jpeg;base64,{frame_b64}",
                    "detections": last_result.get("detections", []) if last_result else [],
                    "threat_level": last_result.get("threat_level", "Low") if last_result else "Low",
                    "scene_summary": last_result.get("scene_summary", "") if last_result else "",
                    "frame_count": frame_count,
                    "timestamp": time.time()
                }

                await websocket.send_json(payload)
                await asyncio.sleep(0.033)  # ~30 fps cap

            except WebSocketDisconnect:
                break
            except Exception as e:
                logger.error(f"WebSocket frame error: {e}")
                await asyncio.sleep(0.1)

    except WebSocketDisconnect:
        logger.info("WebSocket client disconnected")
    except Exception as e:
        logger.error(f"WebSocket handler error: {e}")
        try:
            await websocket.send_json({"type": "error", "message": str(e)})
        except Exception:
            pass
    finally:
        if cap and cap.isOpened():
            cap.release()
        logger.info("WebSocket connection closed, camera released")

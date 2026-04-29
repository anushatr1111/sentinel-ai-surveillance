"""
FastAPI routes: auth, image, video, webcam, alerts, analytics
"""
import logging
import time
import base64
import cv2
import numpy as np
from pathlib import Path
from fastapi import APIRouter, File, UploadFile, HTTPException, Depends, BackgroundTasks
from fastapi.responses import JSONResponse, FileResponse
from pydantic import BaseModel

from auth.auth_handler import authenticate_user, create_access_token, verify_token
from models.detector import get_detector
from utils.alert_manager import (
    add_alert, add_detection_event, get_alerts,
    get_detection_history, get_analytics, save_screenshot
)

logger = logging.getLogger(__name__)
router = APIRouter()

# ─── Auth ────────────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    username: str
    password: str

@router.post("/auth/login")
async def login(req: LoginRequest):
    try:
        user = authenticate_user(req.username, req.password)
        if not user:
            raise HTTPException(status_code=401, detail="Invalid credentials")
        token = create_access_token({"sub": user["username"], "role": user["role"]})
        return {"access_token": token, "token_type": "bearer", "role": user["role"]}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Login error: {e}")
        raise HTTPException(status_code=500, detail="Login failed")

@router.get("/auth/me")
async def get_me(user: dict = Depends(verify_token)):
    return {"username": user["username"], "role": user["role"]}

# ─── Models ──────────────────────────────────────────────────────────────────

@router.post("/models/load")
async def load_models(user: dict = Depends(verify_token)):
    try:
        detector = get_detector()
        result = detector.load_models()
        return {"status": "ok", "result": result}
    except Exception as e:
        logger.error(f"Model load route error: {e}")
        return {"status": "error", "message": str(e)}

@router.get("/models/status")
async def model_status(user: dict = Depends(verify_token)):
    try:
        detector = get_detector()
        return {"loaded": detector._models_loaded}
    except Exception as e:
        return {"loaded": False, "error": str(e)}

# ─── Image Detection ─────────────────────────────────────────────────────────

@router.post("/detect/image")
async def detect_image(
    file: UploadFile = File(...),
    thermal: bool = False,
    user: dict = Depends(verify_token)
):
    try:
        if not file.content_type.startswith("image/"):
            raise HTTPException(status_code=400, detail="File must be an image")

        contents = await file.read()
        if len(contents) > 50 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="Image too large (max 50MB)")

        nparr = np.frombuffer(contents, np.uint8)
        image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if image is None:
            raise HTTPException(status_code=400, detail="Could not decode image")

        detector = get_detector()
        if not detector._models_loaded:
            raise HTTPException(status_code=503, detail="Models not loaded. Call /models/load first")

        if thermal:
            image = detector.apply_thermal_filter(image)

        result = detector.detect_image(image)
        if "error" in result:
            return {"status": "error", "message": result["error"]}

        annotated = detector.annotate_image(image, result)
        _, buffer = cv2.imencode(".jpg", annotated)
        img_b64 = base64.b64encode(buffer).decode()

        # Save screenshot if critical
        if result["threat_level"] in ("Critical", "High"):
            save_screenshot(buffer.tobytes(), f"alert_{result['threat_level']}")
            add_alert("detection", result["scene_summary"], result["threat_level"],
                      {"source": "image_upload", "file": file.filename})

        add_detection_event("image_upload", result["detections"], result["threat_level"])

        return {
            "status": "ok",
            "annotated_image": f"data:image/jpeg;base64,{img_b64}",
            "detections": result["detections"],
            "threat_level": result["threat_level"],
            "threat_score": result["threat_score"],
            "detection_count": result["detection_count"],
            "scene_summary": result["scene_summary"],
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Image detection error: {e}")
        return {"status": "error", "message": "Image processing failed"}

# ─── Video Detection ─────────────────────────────────────────────────────────

@router.post("/detect/video")
async def detect_video(
    file: UploadFile = File(...),
    thermal: bool = False,
    user: dict = Depends(verify_token)
):
    output_path = None
    try:
        allowed = ["video/mp4", "video/avi", "video/x-msvideo", "video/quicktime", "video/x-matroska"]
        if file.content_type not in allowed:
            raise HTTPException(status_code=400, detail=f"Unsupported video format: {file.content_type}")

        contents = await file.read()
        if len(contents) > 500 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="Video too large (max 500MB)")

        input_path = Path(f"videos/input_{int(time.time())}.mp4")
        output_path = Path(f"videos/output_{int(time.time())}.mp4")
        input_path.parent.mkdir(exist_ok=True)
        input_path.write_bytes(contents)

        cap = cv2.VideoCapture(str(input_path))
        if not cap.isOpened():
            raise HTTPException(status_code=400, detail="Could not open video file")

        fps = cap.get(cv2.CAP_PROP_FPS) or 25
        w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

        fourcc = cv2.VideoWriter_fourcc(*"mp4v")
        out = cv2.VideoWriter(str(output_path), fourcc, fps, (w, h))

        detector = get_detector()
        if not detector._models_loaded:
            cap.release()
            raise HTTPException(status_code=503, detail="Models not loaded")

        from models.tracker import get_tracker
        tracker = get_tracker()

        all_detections = []
        max_threat = "Low"
        frame_idx = 0
        sample_rate = max(1, int(fps / 5))  # process 5 fps for performance

        threat_order = ["Low", "Medium", "High", "Critical"]

        while True:
            ret, frame = cap.read()
            if not ret:
                break

            if frame_idx % sample_rate == 0:
                try:
                    if thermal:
                        proc = detector.apply_thermal_filter(frame)
                    else:
                        proc = frame

                    result = detector.detect_image(proc)
                    tracked = tracker.update(result.get("detections", []))
                    result["detections"] = tracked
                    annotated = detector.annotate_image(proc, result)

                    all_detections.extend(result["detections"])
                    tl = result["threat_level"]
                    if threat_order.index(tl) > threat_order.index(max_threat):
                        max_threat = tl
                    frame = annotated
                except Exception as e:
                    logger.error(f"Frame {frame_idx} processing error: {e}")

            out.write(frame)
            frame_idx += 1

        cap.release()
        out.release()
        input_path.unlink(missing_ok=True)

        add_detection_event("video_upload", all_detections, max_threat)
        if max_threat in ("Critical", "High"):
            add_alert("video_detection", f"Threat detected in video: {max_threat}", max_threat)

        return {
            "status": "ok",
            "output_video": str(output_path),
            "total_frames": total_frames,
            "processed_frames": frame_idx,
            "max_threat_level": max_threat,
            "total_detections": len(all_detections),
            "download_url": f"/api/detect/video/download/{output_path.name}"
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Video processing error: {e}")
        if output_path and output_path.exists():
            output_path.unlink(missing_ok=True)
        return {"status": "error", "message": "Video processing failed"}

@router.get("/detect/video/download/{filename}")
async def download_video(filename: str, user: dict = Depends(verify_token)):
    try:
        path = Path(f"videos/{filename}")
        if not path.exists() or not filename.endswith(".mp4"):
            raise HTTPException(status_code=404, detail="Video not found")
        return FileResponse(str(path), media_type="video/mp4", filename=filename)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Video download error: {e}")
        raise HTTPException(status_code=500, detail="Download failed")

# ─── Alerts & History ────────────────────────────────────────────────────────

@router.get("/alerts")
async def list_alerts(limit: int = 50, user: dict = Depends(verify_token)):
    try:
        return {"alerts": get_alerts(limit)}
    except Exception as e:
        logger.error(f"List alerts error: {e}")
        return {"alerts": [], "error": str(e)}

@router.get("/history")
async def list_history(limit: int = 100, user: dict = Depends(verify_token)):
    try:
        return {"history": get_detection_history(limit)}
    except Exception as e:
        logger.error(f"List history error: {e}")
        return {"history": [], "error": str(e)}

@router.get("/analytics")
async def analytics(user: dict = Depends(verify_token)):
    try:
        return get_analytics()
    except Exception as e:
        logger.error(f"Analytics error: {e}")
        return {"error": str(e)}

@router.delete("/alerts/clear")
async def clear_alerts(user: dict = Depends(verify_token)):
    try:
        if user["role"] != "admin":
            raise HTTPException(status_code=403, detail="Admin only")
        Path("logs/alerts.json").write_text("[]")
        return {"status": "ok", "message": "Alerts cleared"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Clear alerts error: {e}")
        return {"status": "error", "message": str(e)}

@router.get("/screenshots")
async def list_screenshots(user: dict = Depends(verify_token)):
    try:
        shots = sorted(Path("screenshots").glob("*.jpg"), key=lambda p: p.stat().st_mtime, reverse=True)
        return {"screenshots": [p.name for p in shots[:20]]}
    except Exception as e:
        return {"screenshots": [], "error": str(e)}

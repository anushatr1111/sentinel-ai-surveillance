# 🛡️ SENTINEL AI — Surveillance Platform

A production-grade AI surveillance system with real-time threat detection, weapon identification, object tracking, and a Next.js dashboard.

---

## 📁 Project Structure

```
sentinel/
├── backend/
│   ├── main.py                  ← FastAPI app entry point
│   ├── api/
│   │   ├── routes.py            ← REST API routes
│   │   └── websocket_handler.py ← Real-time webcam WebSocket
│   ├── models/
│   │   ├── detector.py          ← YOLOv8 + Weapon detection pipeline
│   │   └── tracker.py           ← ByteTrack object tracker
│   ├── utils/
│   │   └── alert_manager.py     ← Alert & history management
│   └── auth/
│       └── auth_handler.py      ← JWT authentication
├── frontend/
│   └── src/app/
│       ├── login/               ← Auth page
│       ├── dashboard/           ← Command center
│       ├── camera/              ← Live webcam + WebSocket
│       ├── image/               ← Image upload detection
│       ├── video/               ← Video processing + download
│       ├── alerts/              ← Alert center
│       ├── history/             ← Detection timeline
│       └── analytics/           ← Statistics charts
├── screenshots/                 ← Auto-saved threat screenshots
├── videos/                      ← Processed video output
├── logs/                        ← system.log, alerts.json, history.json
├── requirements.txt
├── Dockerfile
└── README.md
```

---

## 🚀 Installation & Setup

### Prerequisites
- Python 3.10+
- Node.js 18+
- Webcam (for live detection)

---

### Backend Setup

```bash
# 1. Create virtual environment
python -m venv venv
source venv/bin/activate      # Linux/Mac
venv\Scripts\activate         # Windows

# 2. Install dependencies
pip install -r requirements.txt

# 3. Start the backend
cd backend
python main.py
# → API running at http://localhost:8000
```

---

### Frontend Setup

```bash
# In a separate terminal
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
# → Dashboard at http://localhost:3000
```

---

### Login Credentials

| Username | Password    | Role     |
|----------|-------------|----------|
| admin    | admin123    | Admin    |
| operator | operator123 | Operator |

---

## 🤖 AI Models Used

| Model | Purpose | Source |
|-------|---------|--------|
| `yolov8n.pt` | Person, car, truck, motorcycle detection | Ultralytics (auto-download) |
| `keremberke/yolov8m-weapon-detection` | Gun, knife, rifle detection | Hugging Face |
| `openai/clip-vit-base-patch32` | Detection verification | Hugging Face |
| ByteTrack (built-in) | Multi-object tracking | Ultralytics |

**Note:** Models download automatically on first use (~200MB total). Ensure internet connection for initial setup.

---

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/login` — Get JWT token
- `GET  /api/auth/me`    — Current user info

### Models
- `POST /api/models/load`   — Load all AI models
- `GET  /api/models/status` — Check if models are loaded

### Detection
- `POST /api/detect/image` — Detect threats in uploaded image
- `POST /api/detect/video` — Process uploaded video
- `GET  /api/detect/video/download/{filename}` — Download processed video

### Data
- `GET  /api/alerts`    — List alerts
- `GET  /api/history`   — Detection history
- `GET  /api/analytics` — Statistics
- `DELETE /api/alerts/clear` — Clear alerts (admin only)

### WebSocket
- `WS ws://localhost:8000/ws/webcam` — Real-time webcam stream

---

## 🎯 Feature Overview

### Input Modes
1. **Image Upload** — Upload JPG/PNG → instant detection → annotated output
2. **Video Upload** — Upload MP4/AVI → frame-by-frame detection → download processed video
3. **Live Webcam** — Real-time detection at ~30fps via WebSocket

### AI Pipeline
```
Input → YOLOv8n (persons/vehicles) → Weapon Detector → CLIP Verification
      → ByteTrack (tracking IDs) → Threat Level Assessment → Alert System
      → Thermal Filter (optional) → Annotated Output
```

### Threat Levels
| Level    | Trigger |
|----------|---------|
| Low      | Person(s) only |
| Medium   | Multiple people + vehicle |
| High     | Group + vehicles |
| Critical | Weapon detected |

### Thermal Vision
Toggle in UI to simulate thermal imaging using OpenCV histogram equalization + INFERNO colormap.

---

## 🐳 Docker Deployment

```bash
# Build
docker build -t sentinel-ai .

# Run
docker run -p 8000:8000 sentinel-ai
```

---

## 📊 Logging

All events logged to:
- `logs/system.log` — Application logs
- `logs/alerts.json` — Alert records
- `logs/detection_history.json` — Detection timeline
- `screenshots/` — Auto-saved threat captures

---

## ⚠️ Error Handling

The system handles:
- Model loading failures (graceful degradation)
- Camera not found / access denied
- Corrupted image/video uploads
- Detection pipeline exceptions
- WebSocket disconnections
- File I/O errors
- JWT authentication failures

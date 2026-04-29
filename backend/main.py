"""
Sentinel AI Surveillance Platform - FastAPI Backend
"""
import logging
import sys
from pathlib import Path

# Configure logging before anything else
Path("logs").mkdir(exist_ok=True)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    handlers=[
        logging.StreamHandler(sys.stdout),
        logging.FileHandler("logs/system.log", encoding="utf-8")
    ]
)
logger = logging.getLogger(__name__)

from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager

from api.routes import router
from api.websocket_handler import webcam_ws_handler
from models.detector import get_detector

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("🚀 Sentinel AI starting up...")
    Path("videos").mkdir(exist_ok=True)
    Path("screenshots").mkdir(exist_ok=True)
    Path("logs").mkdir(exist_ok=True)
    logger.info("✅ Directories ready")
    yield
    logger.info("🛑 Sentinel AI shutting down")

app = FastAPI(
    title="Sentinel AI Surveillance API",
    description="Production-grade AI surveillance platform",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router, prefix="/api")

# Static files for screenshots
try:
    app.mount("/screenshots", StaticFiles(directory="screenshots"), name="screenshots")
except Exception as e:
    logger.warning(f"Static mount warning: {e}")

@app.websocket("/ws/webcam")
async def webcam_endpoint(websocket: WebSocket):
    await webcam_ws_handler(websocket)

@app.get("/")
async def root():
    return {"message": "Sentinel AI Surveillance API", "version": "1.0.0", "status": "running"}

@app.get("/health")
async def health():
    detector = get_detector()
    return {"status": "healthy", "models_loaded": detector._models_loaded}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True, log_level="info")

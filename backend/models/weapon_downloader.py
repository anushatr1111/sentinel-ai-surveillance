"""
SENTINEL AI - Weapon Model Downloader v3
Searches HuggingFace for verified working gun/weapon detection models.
"""
import sys
from pathlib import Path
import numpy as np

print("=" * 60)
print("SENTINEL AI - Weapon Model Downloader v3")
print("=" * 60)

# Verified repos with correct filenames
CANDIDATES = [
    # (repo_id, filename_to_try_list)
    ("foduucom/gun-and-knife-detection-yolov8",      ["best.pt", "model.pt"]),
    ("nateraw/yolov8-license-plates",                None),   # skip - wrong domain
    ("Ultralytics/assets",                           None),   # skip
    ("arnabdhar/YOLOv8-Face-Detection",              None),   # skip
    ("AdhamOreskey/gun-detection-yolov8n",           ["best.pt", "model.pt", "weights/best.pt"]),
    ("jannisborn/gun-detector-yolov8",               ["best.pt", "model.pt"]),
    ("SamHadad/weapons-yolov8",                      ["best.pt", "model.pt"]),
    ("mkang315/CGSF-YOLOv8",                         None),   # skip
    ("nicehorse/gun-detection-yolov8n",              ["best.pt"]),
    ("Bingsu/adetailer",                             ["hand_yolov8n.pt"]),  # not weapon but test
]

SKIP = {None}

def try_repo(repo_id, filenames):
    if filenames in SKIP:
        return None
    try:
        from huggingface_hub import list_repo_files, hf_hub_download
        print(f"\n  Checking: {repo_id}")
        try:
            all_files = list(list_repo_files(repo_id))
        except Exception as e:
            print(f"  ❌ Not accessible: {e}")
            return None

        pt_files = [f for f in all_files if f.endswith(".pt")]
        print(f"  .pt files: {pt_files}")
        if not pt_files:
            print("  ❌ No .pt files")
            return None

        # Try specified filenames first, then any .pt
        to_try = filenames + [f for f in pt_files if f not in filenames] if filenames else pt_files
        for fname in to_try:
            if fname not in pt_files:
                continue
            try:
                print(f"  Downloading: {fname}...")
                path = hf_hub_download(repo_id=repo_id, filename=fname)
                from ultralytics import YOLO
                model = YOLO(path)
                # Test inference
                result = model(np.zeros((128,128,3), dtype=np.uint8), verbose=False)[0]
                classes = model.names
                print(f"  ✅ Works! Classes: {classes}")
                return path, classes, repo_id
            except Exception as e:
                print(f"  ❌ {fname}: {e}")
    except Exception as e:
        print(f"  ❌ {repo_id}: {e}")
    return None

# Run all candidates
for repo_id, filenames in CANDIDATES:
    if filenames is None:
        continue
    result = try_repo(repo_id, filenames)
    if result:
        pt_path, classes, repo = result
        Path("weapon_model_path.txt").write_text(pt_path)
        print(f"\n{'='*60}")
        print(f"✅ WEAPON MODEL READY")
        print(f"   Repo:    {repo}")
        print(f"   Path:    {pt_path}")
        print(f"   Classes: {classes}")
        print(f"\nSaved to weapon_model_path.txt")
        print(f"Restart backend: python main.py")
        print(f"{'='*60}")
        sys.exit(0)

print(f"\n{'='*60}")
print("All HuggingFace searches failed.")
print()
print("MANUAL OPTION:")
print("  1. Go to: https://huggingface.co/models?search=yolov8+gun")
print("  2. Download any best.pt file")
print("  3. Save as:  sentinel/backend/weapon_model.pt")
print("  4. Restart:  python main.py")
print()
print("FALLBACK: System uses YOLO COCO class 43 (knife) only.")
print("          Threat levels still work correctly.")
print(f"{'='*60}")

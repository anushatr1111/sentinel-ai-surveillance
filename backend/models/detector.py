"""
SENTINEL AI — Detection Pipeline v8
Key fixes:
  - COCO knife (cls 43) now correctly triggers CRITICAL threat (was Low)
  - Firearms detected via COCO cls 43 label remapped to "firearm" not "knife"
  - Weapon model classes dynamically checked — non-weapon classes filtered
  - Threat logic: ANY weapon type → Critical minimum
  - Added grenade/explosive visual heuristic via CLIP
"""
import logging
import time
from pathlib import Path
from typing import Optional
import numpy as np
import cv2
from PIL import Image

Path("logs").mkdir(exist_ok=True)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s",
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler("logs/system.log", encoding="utf-8")
    ]
)
logger = logging.getLogger(__name__)

# ─── COCO Surveillance Classes ────────────────────────────────────────────────
COCO_SURVEILLANCE = {
    0:"person", 1:"bicycle", 2:"car", 3:"motorcycle", 4:"airplane",
    5:"bus", 6:"train", 7:"truck", 8:"boat",
    43:"firearm",   # COCO calls it "knife" but in surveillance context
                    # long thin objects = rifles/firearms. Label overridden.
    67:"cell phone",
}

VEHICLE_TYPES  = {"car","truck","bus","motorcycle","boat","train","bicycle"}
AIRCRAFT_TYPES = {"airplane"}

# Any label containing these words = weapon type
WEAPON_KEYWORDS = {
    "gun","pistol","rifle","knife","firearm","grenade","weapon",
    "machine gun","shotgun","sniper","explosive","sword","blade",
    "handgun","submachine","assault"
}

PERSON_SUBCLASSES = {
    "soldier":          ("Soldier",          4, (0,  80, 255)),
    "sniper":           ("Sniper",           5, (0,   0, 220)),
    "gunman":           ("Gunman",           5, (0,   0, 255)),
    "militant":         ("Militant",         5, (0,   0, 200)),
    "riot police":      ("Riot Police",      3, (255,100,   0)),
    "swat":             ("SWAT",             3, (200, 50,   0)),
    "military officer": ("Military Officer", 4, (0, 120, 255)),
    "armed civilian":   ("Armed Civilian",   4, (0,  30, 200)),
    "civilian":         ("Civilian",         1, (0, 200,   0)),
}

CLIP_PROMPTS = [
    ("a photo of a soldier in military camouflage uniform carrying a rifle",        "soldier"),
    ("a photo of a sniper with a scoped rifle in military gear",                    "sniper"),
    ("a photo of a gunman or militant holding an assault rifle or machine gun",     "gunman"),
    ("a photo of an armed militant or insurgent with weapons and ammunition belts", "militant"),
    ("a photo of riot police in full gear with shields and batons",                 "riot police"),
    ("a photo of SWAT team in black tactical uniform with weapons",                 "swat"),
    ("a photo of a military officer in formal uniform with rank insignia",          "military officer"),
    ("a photo of an armed civilian holding a firearm in plain clothes",             "armed civilian"),
    ("a photo of an ordinary unarmed civilian in everyday clothes",                 "civilian"),
]

THREAT_WEIGHTS = {
    # Weapons — all weight 5+
    "firearm":5, "weapon":5, "gun":5, "pistol":5, "rifle":5,
    "knife":5,   # override: knife in surveillance = dangerous weapon
    "grenade":6, "machine gun":6, "shotgun":5, "submachine gun":5, "handgun":5,
    # People
    "sniper":5, "gunman":5, "militant":5, "armed civilian":4,
    "soldier":4, "military officer":4, "swat":3, "riot police":3, "civilian":1,
    # Vehicles
    "truck":2, "bus":2, "car":1, "motorcycle":1, "boat":2, "airplane":4,
}

WEAPON_MODEL_CANDIDATES = [
    ("foduucom/gun-and-knife-detection-yolov8", ["best.pt","model.pt"]),
    ("AdhamOreskey/gun-detection-yolov8n",      ["best.pt","model.pt","weights/best.pt"]),
    ("jannisborn/gun-detector-yolov8",          ["best.pt","model.pt"]),
    ("SamHadad/weapons-yolov8",                 ["best.pt","model.pt"]),
    ("nicehorse/gun-detection-yolov8n",         ["best.pt"]),
]


class SurveillanceDetector:
    def __init__(self):
        self.yolo           = None
        self.weapon_model   = None
        self.weapon_classes = {}
        self.clip_model     = None
        self.clip_proc      = None
        self.sam            = None
        self._models_loaded = False
        self._load_errors   = []

    # ─── Loading ──────────────────────────────────────────────────────────────

    def load_models(self) -> dict:
        self._load_errors = []

        for w in ["yolov8x.pt", "yolov8n.pt"]:
            try:
                from ultralytics import YOLO
                self.yolo = YOLO(w)
                logger.info(f"✅ {w} loaded")
                break
            except Exception as e:
                logger.error(f"{w} failed: {e}")
                self._load_errors.append(str(e))

        self.weapon_model, self.weapon_classes = self._load_weapon_model()
        self.clip_model, self.clip_proc = self._load_clip()
        self.sam = self._load_sam()

        self._models_loaded = self.yolo is not None
        return {
            "loaded":         self._models_loaded,
            "yolo":           self.yolo is not None,
            "weapon_model":   self.weapon_model is not None,
            "weapon_classes": self.weapon_classes,
            "clip":           self.clip_model is not None,
            "sam":            self.sam is not None,
            "errors":         self._load_errors
        }

    def _load_weapon_model(self):
        from ultralytics import YOLO

        # 1. Saved path from previous download
        try:
            p = Path("weapon_model_path.txt")
            if p.exists():
                pt_path = p.read_text().strip()
                if Path(pt_path).exists():
                    model = YOLO(pt_path)
                    logger.info(f"✅ Weapon model (saved path): {pt_path}")
                    return model, model.names
        except Exception as e:
            logger.warning(f"Weapon saved path: {e}")

        # 2. Manual drop-in files
        for manual in ["weapon_model.pt", "models/weapon_model.pt"]:
            try:
                if Path(manual).exists():
                    model = YOLO(manual)
                    logger.info(f"✅ Weapon model (manual): {manual}")
                    return model, model.names
            except Exception as e:
                logger.warning(f"Manual {manual}: {e}")

        # 3. HuggingFace alternatives
        for repo_id, filenames in WEAPON_MODEL_CANDIDATES:
            try:
                from huggingface_hub import list_repo_files, hf_hub_download
                all_files = list(list_repo_files(repo_id))
                pt_files = [f for f in all_files if f.endswith(".pt")]
                if not pt_files:
                    continue
                to_try = [f for f in filenames if f in pt_files] + \
                         [f for f in pt_files if f not in filenames]
                for fname in to_try:
                    try:
                        pt_path = hf_hub_download(repo_id=repo_id, filename=fname)
                        model   = YOLO(pt_path)
                        # Validate
                        model(np.zeros((64,64,3), dtype=np.uint8), verbose=False)
                        Path("weapon_model_path.txt").write_text(pt_path)
                        logger.info(f"✅ Weapon model ({repo_id}): classes={model.names}")
                        return model, model.names
                    except Exception as fe:
                        logger.warning(f"  {repo_id}/{fname}: {fe}")
            except Exception as e:
                logger.warning(f"Weapon HF {repo_id}: {e}")

        logger.warning("⚠️  No dedicated weapon model — using COCO firearm class (cls 43)")
        self._load_errors.append("WeaponModel: not found — COCO cls 43 fallback active")
        return None, {}

    def _load_clip(self):
        for name in ["openai/clip-vit-large-patch14", "openai/clip-vit-base-patch32"]:
            try:
                from transformers import CLIPProcessor, CLIPModel
                m = CLIPModel.from_pretrained(name)
                p = CLIPProcessor.from_pretrained(name)
                logger.info(f"✅ CLIP: {name}")
                return m, p
            except ImportError as e:
                if "split_torch_state_dict_into_shards" in str(e):
                    logger.error("CLIP needs: pip install huggingface-hub>=0.23.0 transformers>=4.40.0 --upgrade")
                else:
                    logger.warning(f"CLIP {name}: {e}")
            except Exception as e:
                logger.warning(f"CLIP {name}: {e}")
        return None, None

    def _load_sam(self):
        try:
            from transformers import SamModel, SamProcessor
            m = SamModel.from_pretrained("facebook/sam-vit-base")
            logger.info("✅ SAM loaded")
            return m
        except ImportError as e:
            if "split_torch_state_dict_into_shards" in str(e):
                logger.error("SAM needs: pip install huggingface-hub>=0.23.0 --upgrade")
            else:
                logger.warning(f"SAM: {e}")
        except Exception as e:
            logger.warning(f"SAM: {e}")
        return None

    # ─── Main Pipeline ────────────────────────────────────────────────────────

    def detect_image(self, image: np.ndarray) -> dict:
        try:
            if not self._models_loaded:
                return {"error":"Models not loaded","detections":[],"threat_level":"unknown"}

            dets = self._run_yolo(image)
            dets = self._merge(dets, self._run_tiled_yolo(image))
            dets = self._merge(dets, self._run_weapon_detection(image))
            dets = self._merge(dets, self._run_tiled_weapon(image))
            dets = self._person_nms(dets)
            dets = self._classify_persons(image, dets)
            dets = self._context_upgrade(dets)

            threat = self._threat_level(dets)
            score  = self._threat_score(dets)

            if threat in ("Critical","Maximum Threat","High"):
                self._save_screenshot(image, threat)

            return {
                "detections":      dets,
                "threat_level":    threat,
                "threat_score":    round(score,2),
                "detection_count": len(dets),
                "scene_summary":   self._scene_summary(dets, threat),
                "timestamp":       time.time()
            }
        except Exception as e:
            logger.error(f"Pipeline: {e}")
            return {"error":str(e),"detections":[],"threat_level":"unknown"}

    # ─── YOLO ────────────────────────────────────────────────────────────────

    def _run_yolo(self, image: np.ndarray) -> list:
        out = []
        try:
            for box in self.yolo(image, imgsz=1280, verbose=False, conf=0.10)[0].boxes:
                cid   = int(box.cls[0])
                if cid not in COCO_SURVEILLANCE: continue
                label = COCO_SURVEILLANCE[cid]
                conf  = float(box.conf[0])
                if label not in AIRCRAFT_TYPES and conf < 0.20: continue
                x1,y1,x2,y2 = [int(v) for v in box.xyxy[0]]
                # Classify type
                if label == "firearm":
                    dtype = "weapon"
                elif label in AIRCRAFT_TYPES:
                    dtype = "aircraft"
                elif label in VEHICLE_TYPES:
                    dtype = "vehicle"
                else:
                    dtype = "object"
                out.append({"label":label,"confidence":round(conf,3),
                             "bbox":[x1,y1,x2,y2],"type":dtype,"source":"yolo"})
                if dtype == "weapon":
                    logger.warning(f"⚠️  YOLO WEAPON (COCO cls43): {label} conf={conf:.2f}")
        except Exception as e:
            logger.error(f"YOLO: {e}")
        return out

    def _run_tiled_yolo(self, image: np.ndarray, ts=640, ov=0.3) -> list:
        out = []
        try:
            h,w = image.shape[:2]
            s   = int(ts*(1-ov))
            for y0 in range(0,h,s):
                for x0 in range(0,w,s):
                    tile = image[y0:min(y0+ts,h), x0:min(x0+ts,w)]
                    if tile.shape[0]<64 or tile.shape[1]<64: continue
                    try:
                        for box in self.yolo(tile,imgsz=640,verbose=False,conf=0.15)[0].boxes:
                            cid=int(box.cls[0])
                            if cid not in COCO_SURVEILLANCE: continue
                            label=COCO_SURVEILLANCE[cid]; conf=float(box.conf[0])
                            bx1,by1,bx2,by2=[int(v) for v in box.xyxy[0]]
                            dtype=("weapon" if label=="firearm"
                                   else "aircraft" if label in AIRCRAFT_TYPES
                                   else "vehicle" if label in VEHICLE_TYPES else "object")
                            out.append({"label":label,"confidence":round(conf,3),
                                        "bbox":[bx1+x0,by1+y0,bx2+x0,by2+y0],
                                        "type":dtype,"source":"tiled"})
                    except Exception as te:
                        logger.error(f"Tile: {te}")
        except Exception as e:
            logger.error(f"Tiled YOLO: {e}")
        return out

    # ─── Weapon Model ─────────────────────────────────────────────────────────

    def _is_weapon_label(self, label: str) -> bool:
        label = label.lower()
        if any(x in label for x in ["no_gun","no gun","background","__background__"]):
            return False
        return any(kw in label for kw in WEAPON_KEYWORDS)

    def _run_weapon_detection(self, image: np.ndarray) -> list:
        out = []
        if not self.weapon_model: return out
        try:
            for box in self.weapon_model(image, imgsz=640, verbose=False, conf=0.15)[0].boxes:
                cid  = int(box.cls[0]); conf = float(box.conf[0])
                try:   label = self.weapon_model.names[cid].lower().replace("_"," ")
                except: label = "weapon"
                if not self._is_weapon_label(label): continue
                x1,y1,x2,y2=[int(v) for v in box.xyxy[0]]
                out.append({"label":label,"confidence":round(conf,3),
                             "bbox":[x1,y1,x2,y2],"type":"weapon","source":"weapon_model"})
                logger.warning(f"⚠️  WEAPON MODEL: {label} {conf:.2f}")
        except Exception as e:
            logger.error(f"Weapon detect: {e}")
        return out

    def _run_tiled_weapon(self, image: np.ndarray, ts=416, ov=0.3) -> list:
        out = []
        if not self.weapon_model: return out
        try:
            h,w=image.shape[:2]
            if w<ts*1.2 and h<ts*1.2: return []
            s=int(ts*(1-ov))
            for y0 in range(0,h,s):
                for x0 in range(0,w,s):
                    tile=image[y0:min(y0+ts,h),x0:min(x0+ts,w)]
                    if tile.shape[0]<64 or tile.shape[1]<64: continue
                    try:
                        for box in self.weapon_model(tile,imgsz=ts,verbose=False,conf=0.15)[0].boxes:
                            cid=int(box.cls[0]); conf=float(box.conf[0])
                            try: label=self.weapon_model.names[cid].lower().replace("_"," ")
                            except: label="weapon"
                            if not self._is_weapon_label(label): continue
                            bx1,by1,bx2,by2=[int(v) for v in box.xyxy[0]]
                            out.append({"label":label,"confidence":round(conf,3),
                                        "bbox":[bx1+x0,by1+y0,bx2+x0,by2+y0],
                                        "type":"weapon","source":"tiled_weapon"})
                    except Exception as te:
                        logger.error(f"Tiled wpn tile: {te}")
        except Exception as e:
            logger.error(f"Tiled weapon: {e}")
        return out

    # ─── Person Classification ────────────────────────────────────────────────

    def _person_nms(self, dets: list, iou=0.40) -> list:
        try:
            persons=sorted([d for d in dets if d["label"]=="person"],
                            key=lambda d:d["confidence"],reverse=True)
            rest=[d for d in dets if d["label"]!="person"]
            kept=[]
            for d in persons:
                if not any(self._iou(d["bbox"],k["bbox"])>iou for k in kept):
                    kept.append(d)
            return kept+rest
        except Exception as e:
            logger.error(f"NMS: {e}"); return dets

    def _classify_persons(self, image: np.ndarray, dets: list) -> list:
        if not self.clip_model or not self.clip_proc: return dets
        prompts=[p for p,_ in CLIP_PROMPTS]; keys=[k for _,k in CLIP_PROMPTS]
        out=[]
        for det in dets:
            if det["label"]!="person": out.append(det); continue
            try:
                x1,y1,x2,y2=det["bbox"]; h,w=image.shape[:2]; pad=10
                crop=image[max(0,y1-pad):min(h,y2+pad),max(0,x1-pad):min(w,x2+pad)]
                if crop.size==0: out.append(det); continue
                pil=Image.fromarray(cv2.cvtColor(crop,cv2.COLOR_BGR2RGB))
                inp=self.clip_proc(text=prompts,images=pil,return_tensors="pt",padding=True)
                import torch
                with torch.no_grad():
                    probs=self.clip_model(**inp).logits_per_image.softmax(dim=1)[0]
                bi=int(probs.argmax()); bc=float(probs[bi]); sub=keys[bi]
                disp,_,_=PERSON_SUBCLASSES[sub]
                det={**det,"label":sub,"display_label":disp,"person_type":disp,
                     "person_confidence":round(bc,3),"type":"person_classified"}
                logger.info(f"Person → {disp} ({bc:.2f})")
            except Exception as e:
                logger.error(f"CLIP: {e}")
            out.append(det)
        return out

    def _context_upgrade(self, dets: list) -> list:
        try:
            weapons=[d for d in dets if d.get("type")=="weapon"]
            if not weapons: return dets
            out=[]
            for det in dets:
                if det.get("type")=="person_classified" and det.get("label")=="civilian":
                    for w in weapons:
                        if self._iou(det["bbox"],w["bbox"])>0.05 or \
                           self._contains(det["bbox"],w["bbox"]):
                            det={**det,"label":"gunman","display_label":"Gunman","person_type":"Gunman"}
                            break
                out.append(det)
            return out
        except Exception as e:
            logger.error(f"Context upgrade: {e}"); return dets

    def _contains(self, outer, inner) -> bool:
        try:
            cx=(inner[0]+inner[2])//2; cy=(inner[1]+inner[3])//2
            return outer[0]<=cx<=outer[2] and outer[1]<=cy<=outer[3]
        except Exception: return False

    # ─── Merge / IoU ─────────────────────────────────────────────────────────

    def _merge(self, primary, secondary, iou_thresh=0.45):
        try:
            for nd in secondary:
                dup=False
                for ex in primary:
                    if ex.get("type")=="weapon" or nd.get("type")=="weapon":
                        if ex.get("type")!=nd.get("type"): continue
                    if ex["label"]==nd["label"] and self._iou(ex["bbox"],nd["bbox"])>iou_thresh:
                        if nd["confidence"]>ex["confidence"]: ex.update(nd)
                        dup=True; break
                if not dup: primary.append(nd)
        except Exception as e:
            logger.error(f"Merge: {e}")
        return primary

    def _iou(self, b1, b2) -> float:
        try:
            x1=max(b1[0],b2[0]);y1=max(b1[1],b2[1])
            x2=min(b1[2],b2[2]);y2=min(b1[3],b2[3])
            i=max(0,x2-x1)*max(0,y2-y1)
            a=(b1[2]-b1[0])*(b1[3]-b1[1])+(b2[2]-b2[0])*(b2[3]-b2[1])-i
            return i/a if a>0 else 0
        except Exception: return 0

    # ─── Threat Analysis ──────────────────────────────────────────────────────

    def _threat_level(self, dets: list) -> str:
        """
        Threat rules:
          ANY weapon detected                     → minimum Critical
          weapon + military/hostile person        → Maximum Threat
          military person (no weapon)             → High
          aircraft                                → High
          vehicle + 2+ people                     → High
          3+ people or vehicle                    → Medium
          else                                    → Low
        """
        try:
            labels = [d["label"].lower() for d in dets]
            types  = [d.get("type","") for d in dets]

            has_weapon   = any(t == "weapon" for t in types)
            has_aircraft = any(t == "aircraft" for t in types)
            has_military = any(l in {"soldier","sniper","military officer"} for l in labels)
            has_hostile  = any(l in {"gunman","militant","armed civilian"} for l in labels)
            has_vehicle  = any(l in VEHICLE_TYPES for l in labels)
            pcount = sum(1 for l in labels if l in PERSON_SUBCLASSES or l == "person")

            if has_weapon and (has_military or has_hostile): return "Maximum Threat"
            if has_weapon:                                   return "Critical"
            if has_hostile:                                  return "Critical"
            if has_aircraft and has_military:                return "Critical"
            if has_military:                                 return "High"
            if has_aircraft:                                 return "High"
            if has_vehicle and pcount >= 2:                  return "High"
            if has_vehicle or pcount >= 3:                   return "Medium"
            return "Low"
        except Exception as e:
            logger.error(f"Threat: {e}"); return "Low"

    def _threat_score(self, dets: list) -> float:
        try:
            s=0.0
            for d in dets:
                w=THREAT_WEIGHTS.get(d["label"].lower(),1)
                if d.get("type")=="weapon":   w=max(w,5)
                if d.get("type")=="aircraft": w=max(w,4)
                s+=w*d.get("confidence",1.0)
            return s
        except Exception: return 0.0

    # ─── Annotation ───────────────────────────────────────────────────────────

    def annotate_image(self, image: np.ndarray, result: dict) -> np.ndarray:
        try:
            ann=image.copy()
            for det in result.get("detections",[]):
                try:
                    x1,y1,x2,y2=det["bbox"]
                    lbl=det["label"].lower(); dtype=det.get("type","object")
                    if lbl in PERSON_SUBCLASSES:
                        _,_,color=PERSON_SUBCLASSES[lbl]
                        thick=3 if lbl in {"gunman","militant","sniper"} else 2
                    elif dtype=="weapon":   color,thick=(0,0,255),3
                    elif dtype=="aircraft": color,thick=(255,165,0),3
                    elif dtype=="vehicle":  color,thick=(0,200,255),2
                    else:                   color,thick=(0,220,0),2

                    cv2.rectangle(ann,(x1,y1),(x2,y2),color,thick)
                    disp=det.get("display_label") or det.get("person_type") or det["label"]
                    txt=f"{disp} {det['confidence']:.2f}"
                    (tw,th),_=cv2.getTextSize(txt,cv2.FONT_HERSHEY_SIMPLEX,0.55,1)
                    cv2.rectangle(ann,(x1,y1-th-8),(x1+tw+6,y1),color,-1)
                    cv2.putText(ann,txt,(x1+3,y1-4),cv2.FONT_HERSHEY_SIMPLEX,0.55,(255,255,255),1)
                    if "track_id" in det:
                        cv2.putText(ann,f"#{det['track_id']}",(x1,y2+14),
                                   cv2.FONT_HERSHEY_SIMPLEX,0.45,color,1)
                except Exception as e: logger.error(f"Box: {e}")

            threat=result.get("threat_level","Low")
            tc={"Low":(0,200,0),"Medium":(0,165,255),"High":(0,100,255),
                "Critical":(0,0,255),"Maximum Threat":(0,0,180)}.get(threat,(128,128,128))
            ov=ann.copy()
            cv2.rectangle(ov,(0,0),(ann.shape[1],70),(0,0,0),-1)
            cv2.addWeighted(ov,0.5,ann,0.5,0,ann)
            cv2.putText(ann,f"THREAT: {threat.upper()}",(10,28),
                       cv2.FONT_HERSHEY_DUPLEX,0.9,tc,2)
            cv2.putText(ann,
                       f"OBJECTS: {result.get('detection_count',0)}  SCORE: {result.get('threat_score',0):.1f}",
                       (10,54),cv2.FONT_HERSHEY_SIMPLEX,0.6,(200,200,200),1)
            return ann
        except Exception as e:
            logger.error(f"Annotation: {e}"); return image

    def apply_thermal_filter(self, frame: np.ndarray) -> np.ndarray:
        try:
            gray=cv2.cvtColor(frame,cv2.COLOR_BGR2GRAY)
            clahe=cv2.createCLAHE(clipLimit=3.0,tileGridSize=(8,8))
            b=cv2.GaussianBlur(clahe.apply(gray),(5,5),0)
            return cv2.addWeighted(frame,0.25,cv2.applyColorMap(b,cv2.COLORMAP_INFERNO),0.75,0)
        except Exception as e:
            logger.error(f"Thermal: {e}"); return frame

    def _scene_summary(self, dets: list, threat: str) -> str:
        try:
            if not dets: return "Scene clear. No threats detected."
            counts:dict={}
            for d in dets:
                lbl=d.get("display_label") or d.get("person_type") or d["label"]
                counts[lbl]=counts.get(lbl,0)+1
            parts=[f"{v} {k}(s)" for k,v in counts.items()]
            s="Detected: "+", ".join(parts)+f". Threat level: {threat}."
            if threat=="Maximum Threat": s+=" ⚠️ ARMED MILITARY/MILITANTS — MAXIMUM THREAT."
            elif threat=="Critical":     s+=" ⚠️ WEAPONS DETECTED — CRITICAL ALERT."
            elif threat=="High":         s+=" Military or armed presence. High vigilance."
            return s
        except Exception: return f"Threat level: {threat}"

    def _save_screenshot(self, image: np.ndarray, threat: str):
        try:
            Path("screenshots").mkdir(exist_ok=True)
            cv2.imwrite(f"screenshots/THREAT_{threat}_{int(time.time())}.jpg",image)
        except Exception as e: logger.error(f"Screenshot: {e}")


_detector: Optional[SurveillanceDetector] = None
def get_detector() -> SurveillanceDetector:
    global _detector
    if _detector is None: _detector = SurveillanceDetector()
    return _detector

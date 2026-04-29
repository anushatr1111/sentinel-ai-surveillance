"use client"
import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { getToken, detectImage } from "@/lib/api"
import Sidebar from "@/components/Sidebar"
import {ThreatBadge} from "@/components/ThreatBadge"
import { Upload, Image as ImgIcon, Thermometer, AlertCircle } from "lucide-react"

export default function ImagePage() {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [result, setResult] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [thermal, setThermal] = useState(false)
  const [error, setError] = useState("")
  const [drag, setDrag] = useState(false)

  useEffect(() => { if (!getToken()) router.push("/login") }, [])

  function handleFile(f: File) {
    if (!f.type.startsWith("image/")) { setError("Please select a valid image file"); return }
    if (f.size > 50 * 1024 * 1024) { setError("Image too large (max 50MB)"); return }
    setFile(f); setError(""); setResult(null)
    const reader = new FileReader()
    reader.onload = e => setPreview(e.target?.result as string)
    reader.readAsDataURL(f)
  }

  async function handleDetect() {
    if (!file) { setError("Please select an image first"); return }
    setLoading(true); setError(""); setResult(null)
    try {
      const data = await detectImage(file, thermal)
      if (data.status === "error") { setError(data.message || "Detection failed"); return }
      setResult(data)
    } catch (e: any) {
      setError(e.message || "Detection failed")
    } finally { setLoading(false) }
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#050810" }}>
      <Sidebar />
      <main style={{ marginLeft: 220, flex: 1, padding: 32 }}>
        <div style={{ marginBottom: 28 }}>
          <h1 style={{ fontFamily: "'Orbitron', monospace", fontSize: 20, color: "#e2e8f0", letterSpacing: 3, margin: 0 }}>
            IMAGE DETECTION
          </h1>
          <p style={{ color: "#4a5568", fontSize: 12, fontFamily: "'JetBrains Mono', monospace", marginTop: 4 }}>
            Upload an image for AI threat analysis
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
          {/* Upload Panel */}
          <div>
            {/* Drop Zone */}
            <div
              className="sentinel-card"
              style={{
                padding: 0, marginBottom: 16, cursor: "pointer",
                border: drag ? "2px dashed #00d4ff" : "2px dashed #1a2540",
                background: drag ? "#00d4ff08" : undefined, transition: "all 0.2s"
              }}
              onClick={() => fileRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setDrag(true) }}
              onDragLeave={() => setDrag(false)}
              onDrop={e => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f) }}
            >
              {preview ? (
                <img src={preview} alt="Preview" style={{ width: "100%", maxHeight: 300, objectFit: "contain", borderRadius: 6 }} />
              ) : (
                <div style={{ padding: 60, textAlign: "center" }}>
                  <Upload size={40} color="#1a2540" style={{ margin: "0 auto 14px" }} />
                  <p style={{ color: "#4a5568", fontSize: 14, margin: 0 }}>Drop image here or click to browse</p>
                  <p style={{ color: "#2a3550", fontSize: 11, marginTop: 6, fontFamily: "'JetBrains Mono', monospace" }}>
                    JPG, PNG, WEBP — max 50MB
                  </p>
                </div>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }}
              onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />

            {/* Options */}
            <div className="sentinel-card" style={{ padding: 16, marginBottom: 16 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
                <div style={{
                  width: 44, height: 24, borderRadius: 12,
                  background: thermal ? "#00d4ff30" : "#1a2540",
                  border: `1px solid ${thermal ? "#00d4ff" : "#2a3550"}`,
                  position: "relative", transition: "all 0.2s", cursor: "pointer"
                }} onClick={() => setThermal(!thermal)}>
                  <div style={{
                    width: 18, height: 18, borderRadius: "50%",
                    background: thermal ? "#00d4ff" : "#4a5568",
                    position: "absolute", top: 2,
                    left: thermal ? 22 : 2, transition: "all 0.2s"
                  }} />
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Thermometer size={14} color={thermal ? "#00d4ff" : "#4a5568"} />
                  <span style={{ fontSize: 13, color: thermal ? "#00d4ff" : "#7a8499" }}>Thermal Vision Mode</span>
                </div>
              </label>
            </div>

            {error && (
              <div style={{ background: "#ff244210", border: "1px solid #ff244230", borderRadius: 6, padding: "10px 14px", color: "#ff2442", fontSize: 13, marginBottom: 12, display: "flex", gap: 8 }}>
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                {error}
              </div>
            )}

            <button className="btn-primary" onClick={handleDetect} disabled={loading || !file}
              style={{ width: "100%", padding: "14px", fontSize: 13 }}>
              {loading ? "ANALYZING..." : "RUN DETECTION"}
            </button>
          </div>

          {/* Results Panel */}
          <div>
            {result ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {/* Annotated image */}
                <div className="sentinel-card" style={{ padding: 0, overflow: "hidden" }}>
                  <img src={result.annotated_image} alt="Detection Result" style={{ width: "100%", display: "block" }} />
                </div>

                {/* Stats */}
                <div className="sentinel-card" style={{ padding: 20 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                    <span style={{ fontSize: 11, color: "#4a5568", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1 }}>THREAT ASSESSMENT</span>
                    <ThreatBadge level={result.threat_level} />
                  </div>
                  <p style={{ fontSize: 13, color: "#9aa5b4", margin: "0 0 16px", lineHeight: 1.6 }}>{result.scene_summary}</p>

                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {result.detections.map((det: any, i: number) => (
                      <div key={i} style={{
                        display: "flex", justifyContent: "space-between", alignItems: "center",
                        padding: "8px 12px", background: "#0a0f1e", borderRadius: 6,
                        border: `1px solid ${det.type === "weapon" ? "#ff244230" : "#1a2540"}`
                      }}>
                        <span style={{ fontSize: 13, color: det.type === "weapon" ? "#ff2442" : "#e2e8f0", textTransform: "capitalize" }}>
                          {det.type === "weapon" && "⚠️ "}{det.label}
                        </span>
                        <span style={{ fontSize: 12, color: "#00d4ff", fontFamily: "'JetBrains Mono', monospace" }}>
                          {(det.confidence * 100).toFixed(1)}%
                        </span>
                      </div>
                    ))}
                    {result.detections.length === 0 && (
                      <p style={{ color: "#4a5568", fontSize: 13, textAlign: "center", padding: "16px 0" }}>No threats detected</p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="sentinel-card" style={{ padding: 60, textAlign: "center" }}>
                <ImgIcon size={48} color="#1a2540" style={{ margin: "0 auto 16px" }} />
                <p style={{ color: "#4a5568", fontSize: 14 }}>Detection results will appear here</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

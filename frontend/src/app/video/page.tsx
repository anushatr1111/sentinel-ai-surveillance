"use client"
import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { getToken, detectVideo } from "@/lib/api"
import Sidebar from "@/components/Sidebar"
import {ThreatBadge} from "@/components/ThreatBadge"
import { Upload, Video as VideoIcon, Download, AlertCircle, Film, Thermometer } from "lucide-react"

export default function VideoPage() {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [thermal, setThermal] = useState(false)
  const [error, setError] = useState("")
  const [progress, setProgress] = useState(0)

  useEffect(() => { if (!getToken()) router.push("/login") }, [])

  function handleFile(f: File) {
    const allowed = ["video/mp4", "video/avi", "video/quicktime", "video/x-msvideo", "video/x-matroska"]
    if (!allowed.includes(f.type)) { setError("Unsupported format. Use MP4, AVI, MOV or MKV"); return }
    setFile(f); setError(""); setResult(null)
  }

  async function handleDetect() {
    if (!file) { setError("Please select a video first"); return }
    setLoading(true); setError(""); setResult(null); setProgress(0)
    const interval = setInterval(() => setProgress(p => Math.min(p + 2, 90)), 500)
    try {
      const data = await detectVideo(file, thermal)
      clearInterval(interval); setProgress(100)
      if (data.status === "error") { setError(data.message || "Video processing failed"); return }
      setResult(data)
    } catch (e: any) {
      clearInterval(interval)
      setError(e.message || "Video processing failed")
    } finally { setLoading(false) }
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#050810" }}>
      <Sidebar />
      <main style={{ marginLeft: 220, flex: 1, padding: 32 }}>
        <div style={{ marginBottom: 28 }}>
          <h1 style={{ fontFamily: "'Orbitron', monospace", fontSize: 20, color: "#e2e8f0", letterSpacing: 3, margin: 0 }}>
            VIDEO DETECTION
          </h1>
          <p style={{ color: "#4a5568", fontSize: 12, fontFamily: "'JetBrains Mono', monospace", marginTop: 4 }}>
            Upload video for full AI threat analysis with tracking
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
          {/* Upload Panel */}
          <div>
            <div className="sentinel-card" style={{ padding: file ? 20 : 0, marginBottom: 16, cursor: "pointer",
              border: "2px dashed #1a2540" }}
              onClick={() => fileRef.current?.click()}>
              {file ? (
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <Film size={32} color="#00d4ff" />
                  <div>
                    <p style={{ color: "#e2e8f0", fontSize: 14, margin: 0 }}>{file.name}</p>
                    <p style={{ color: "#4a5568", fontSize: 12, margin: "4px 0 0", fontFamily: "'JetBrains Mono', monospace" }}>
                      {(file.size / 1024 / 1024).toFixed(1)} MB
                    </p>
                  </div>
                </div>
              ) : (
                <div style={{ padding: 60, textAlign: "center" }}>
                  <Upload size={40} color="#1a2540" style={{ margin: "0 auto 14px" }} />
                  <p style={{ color: "#4a5568", fontSize: 14, margin: 0 }}>Drop video here or click to browse</p>
                  <p style={{ color: "#2a3550", fontSize: 11, marginTop: 6, fontFamily: "'JetBrains Mono', monospace" }}>
                    MP4, AVI, MOV, MKV — max 500MB
                  </p>
                </div>
              )}
            </div>
            <input ref={fileRef} type="file" accept="video/*" style={{ display: "none" }}
              onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />

            <div className="sentinel-card" style={{ padding: 16, marginBottom: 16 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
                <div style={{
                  width: 44, height: 24, borderRadius: 12,
                  background: thermal ? "#00d4ff30" : "#1a2540",
                  border: `1px solid ${thermal ? "#00d4ff" : "#2a3550"}`,
                  position: "relative", transition: "all 0.2s"
                }} onClick={() => setThermal(!thermal)}>
                  <div style={{ width: 18, height: 18, borderRadius: "50%", background: thermal ? "#00d4ff" : "#4a5568", position: "absolute", top: 2, left: thermal ? 22 : 2, transition: "all 0.2s" }} />
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Thermometer size={14} color={thermal ? "#00d4ff" : "#4a5568"} />
                  <span style={{ fontSize: 13, color: thermal ? "#00d4ff" : "#7a8499" }}>Thermal Vision Mode</span>
                </div>
              </label>
            </div>

            {loading && (
              <div className="sentinel-card" style={{ padding: 16, marginBottom: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                  <span style={{ fontSize: 12, color: "#00d4ff", fontFamily: "'JetBrains Mono', monospace" }}>PROCESSING...</span>
                  <span style={{ fontSize: 12, color: "#7a8499" }}>{progress}%</span>
                </div>
                <div style={{ height: 6, background: "#1a2540", borderRadius: 3 }}>
                  <div style={{ height: "100%", width: `${progress}%`, background: "#00d4ff", borderRadius: 3, transition: "width 0.5s", boxShadow: "0 0 8px #00d4ff60" }} />
                </div>
                <p style={{ fontSize: 11, color: "#4a5568", marginTop: 8, fontFamily: "'JetBrains Mono', monospace" }}>
                  Running YOLO detection + tracking on all frames...
                </p>
              </div>
            )}

            {error && (
              <div style={{ background: "#ff244210", border: "1px solid #ff244230", borderRadius: 6, padding: "10px 14px", color: "#ff2442", fontSize: 13, marginBottom: 12, display: "flex", gap: 8 }}>
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                {error}
              </div>
            )}

            <button className="btn-primary" onClick={handleDetect} disabled={loading || !file}
              style={{ width: "100%", padding: "14px", fontSize: 13 }}>
              {loading ? "PROCESSING VIDEO..." : "PROCESS VIDEO"}
            </button>
          </div>

          {/* Results */}
          <div>
            {result ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div className="sentinel-card" style={{ padding: 24 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                    <span style={{ fontSize: 11, color: "#4a5568", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1 }}>VIDEO ANALYSIS COMPLETE</span>
                    <ThreatBadge level={result.max_threat_level} />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 20 }}>
                    {[
                      { label: "Total Frames", value: result.total_frames },
                      { label: "Processed", value: result.processed_frames },
                      { label: "Detections", value: result.total_detections },
                      { label: "Max Threat", value: result.max_threat_level },
                    ].map(({ label, value }) => (
                      <div key={label} style={{ padding: "12px 14px", background: "#0a0f1e", borderRadius: 6, border: "1px solid #1a2540" }}>
                        <p style={{ fontSize: 10, color: "#4a5568", letterSpacing: 1, fontFamily: "'JetBrains Mono', monospace", margin: "0 0 4px" }}>{label.toUpperCase()}</p>
                        <p style={{ fontSize: 18, fontFamily: "'Orbitron', monospace", color: "#00d4ff", margin: 0 }}>{value}</p>
                      </div>
                    ))}
                  </div>

                  <a href={`http://localhost:8000${result.download_url}`}
                    style={{
                      display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                      padding: "14px", background: "#00d4ff15", border: "1px solid #00d4ff40",
                      borderRadius: 6, color: "#00d4ff", textDecoration: "none",
                      fontFamily: "'Orbitron', monospace", fontSize: 12, letterSpacing: 1
                    }}>
                    <Download size={16} />
                    DOWNLOAD PROCESSED VIDEO
                  </a>
                </div>
              </div>
            ) : (
              <div className="sentinel-card" style={{ padding: 60, textAlign: "center" }}>
                <VideoIcon size={48} color="#1a2540" style={{ margin: "0 auto 16px" }} />
                <p style={{ color: "#4a5568", fontSize: 14 }}>Video analysis results will appear here</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

"use client"
import { useEffect, useRef, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { getToken, getWsUrl } from "@/lib/api"
import Sidebar from "@/components/Sidebar"
import {ThreatBadge} from "@/components/ThreatBadge"
import { Camera, CameraOff, Thermometer, AlertTriangle, Cpu, Activity } from "lucide-react"

export default function CameraPage() {
  const router = useRouter()
  const wsRef = useRef<WebSocket | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const [running, setRunning] = useState(false)
  const [thermal, setThermal] = useState(false)
  const [status, setStatus] = useState<string>("Idle")
  const [error, setError] = useState<string>("")
  const [result, setResult] = useState<any>(null)
  const [fps, setFps] = useState(0)
  const frameCountRef = useRef(0)
  const lastFpsTime = useRef(Date.now())

  useEffect(() => { if (!getToken()) router.push("/login") }, [])
  useEffect(() => { return () => stopCamera() }, [])

  function startCamera() {
    try {
      setError(""); setStatus("Connecting...")
      const ws = new WebSocket(getWsUrl())
      wsRef.current = ws

      ws.onopen = () => {
        const token = getToken()
        ws.send(JSON.stringify({ token, thermal }))
        setRunning(true); setStatus("Camera active")
      }

      ws.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data)
          if (data.type === "error") { setError(data.message); stopCamera(); return }
          if (data.type === "status") { setStatus(data.message); return }
          if (data.type === "frame") {
            if (imgRef.current) imgRef.current.src = data.frame
            setResult({ detections: data.detections, threat_level: data.threat_level, scene_summary: data.scene_summary })

            // FPS calc
            frameCountRef.current++
            const now = Date.now()
            if (now - lastFpsTime.current >= 1000) {
              setFps(Math.round(frameCountRef.current * 1000 / (now - lastFpsTime.current)))
              frameCountRef.current = 0
              lastFpsTime.current = now
            }
          }
        } catch (err) { console.error("WS parse error", err) }
      }

      ws.onerror = () => { setError("WebSocket connection failed"); setRunning(false); setStatus("Error") }
      ws.onclose = () => { setRunning(false); setStatus("Disconnected") }
    } catch (e: any) {
      setError(e.message || "Failed to start camera")
    }
  }

  function stopCamera() {
    if (wsRef.current) {
      try { wsRef.current.send(JSON.stringify({ command: "stop" })) } catch {}
      wsRef.current.close()
      wsRef.current = null
    }
    setRunning(false); setStatus("Stopped")
  }

  function toggleThermal() {
    const newThermal = !thermal
    setThermal(newThermal)
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ thermal: newThermal }))
    }
  }

  const isCritical = result?.threat_level === "Critical"

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#050810" }}>
      <Sidebar />
      <main style={{ marginLeft: 220, flex: 1, padding: 32 }}>
        <div style={{ marginBottom: 28 }}>
          <h1 style={{ fontFamily: "'Orbitron', monospace", fontSize: 20, color: "#e2e8f0", letterSpacing: 3, margin: 0 }}>
            LIVE SURVEILLANCE
          </h1>
          <p style={{ color: "#4a5568", fontSize: 12, fontFamily: "'JetBrains Mono', monospace", marginTop: 4 }}>
            Real-time webcam detection and threat monitoring
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 24 }}>
          {/* Camera Feed */}
          <div>
            <div className="sentinel-card" style={{
              padding: 0, overflow: "hidden", position: "relative",
              border: isCritical ? "2px solid #ff2442" : "1px solid #1a2540",
              boxShadow: isCritical ? "0 0 30px #ff244240" : undefined,
              minHeight: 400, background: "#050810",
              display: "flex", alignItems: "center", justifyContent: "center"
            }}>
              {running ? (
                <>
                  <div className="scan-line" />
                  <img ref={imgRef} alt="Live feed"
                    style={{ width: "100%", display: "block" }} />

                  {/* Overlay HUD */}
                  <div style={{ position: "absolute", top: 12, left: 12, display: "flex", gap: 8 }}>
                    <div style={{ padding: "4px 10px", background: "#00000080", border: "1px solid #00ff8830", borderRadius: 4, display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#00ff88", boxShadow: "0 0 6px #00ff88" }} />
                      <span style={{ fontSize: 10, color: "#00ff88", fontFamily: "'JetBrains Mono', monospace" }}>LIVE</span>
                    </div>
                    <div style={{ padding: "4px 10px", background: "#00000080", borderRadius: 4, border: "1px solid #1a2540" }}>
                      <span style={{ fontSize: 10, color: "#7a8499", fontFamily: "'JetBrains Mono', monospace" }}>{fps} FPS</span>
                    </div>
                    {thermal && (
                      <div style={{ padding: "4px 10px", background: "#00d4ff20", borderRadius: 4, border: "1px solid #00d4ff40" }}>
                        <span style={{ fontSize: 10, color: "#00d4ff", fontFamily: "'JetBrains Mono', monospace" }}>THERMAL</span>
                      </div>
                    )}
                  </div>

                  {isCritical && (
                    <div style={{
                      position: "absolute", top: 12, right: 12,
                      padding: "6px 14px", background: "#ff244290",
                      border: "1px solid #ff2442", borderRadius: 4,
                      animation: "pulse-red 0.5s infinite"
                    }}>
                      <span style={{ fontSize: 12, color: "white", fontFamily: "'Orbitron', monospace", letterSpacing: 2 }}>
                        ⚠ WEAPON DETECTED
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <div style={{ textAlign: "center", padding: 60 }}>
                  <CameraOff size={48} color="#1a2540" style={{ margin: "0 auto 16px" }} />
                  <p style={{ color: "#4a5568", fontSize: 14, margin: 0 }}>Camera inactive</p>
                  {error && <p style={{ color: "#ff2442", fontSize: 13, marginTop: 8 }}>{error}</p>}
                </div>
              )}
            </div>

            {/* Controls */}
            <div style={{ display: "flex", gap: 12, marginTop: 14 }}>
              {!running ? (
                <button className="btn-primary" onClick={startCamera}
                  style={{ flex: 1, padding: "14px", fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                  <Camera size={16} /> START CAMERA
                </button>
              ) : (
                <button className="btn-danger" onClick={stopCamera}
                  style={{ flex: 1, padding: "14px", fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                  <CameraOff size={16} /> STOP CAMERA
                </button>
              )}
              <button
                onClick={toggleThermal}
                style={{
                  padding: "14px 20px", borderRadius: 6,
                  background: thermal ? "#00d4ff20" : "#0d1526",
                  border: `1px solid ${thermal ? "#00d4ff" : "#1a2540"}`,
                  color: thermal ? "#00d4ff" : "#7a8499",
                  cursor: "pointer", display: "flex", alignItems: "center", gap: 8,
                  fontFamily: "'Orbitron', monospace", fontSize: 11, letterSpacing: 1, transition: "all 0.2s"
                }}>
                <Thermometer size={16} />
                {thermal ? "THERMAL ON" : "THERMAL"}
              </button>
            </div>
          </div>

          {/* Detection Panel */}
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {/* Status */}
            <div className="sentinel-card" style={{ padding: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <Activity size={14} color={running ? "#00ff88" : "#4a5568"} />
                <span style={{ fontSize: 11, color: "#4a5568", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1 }}>SYSTEM STATUS</span>
              </div>
              <p style={{ color: running ? "#00ff88" : "#7a8499", fontSize: 13, margin: 0, fontFamily: "'Exo 2', sans-serif" }}>{status}</p>
            </div>

            {/* Threat Level */}
            <div className="sentinel-card" style={{ padding: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <span style={{ fontSize: 11, color: "#4a5568", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1 }}>THREAT LEVEL</span>
                <ThreatBadge level={result?.threat_level || "Low"} />
              </div>
              {result?.scene_summary && (
                <p style={{ fontSize: 12, color: "#7a8499", margin: 0, lineHeight: 1.5 }}>{result.scene_summary}</p>
              )}
            </div>

            {/* Detections List */}
            <div className="sentinel-card" style={{ padding: 16, flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <Cpu size={14} color="#00d4ff" />
                <span style={{ fontSize: 11, color: "#4a5568", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1 }}>
                  DETECTIONS ({result?.detections?.length || 0})
                </span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 280, overflowY: "auto" }}>
                {result?.detections?.length > 0 ? result.detections.map((det: any, i: number) => (
                  <div key={i} style={{
                    padding: "8px 10px", background: "#0a0f1e", borderRadius: 6,
                    border: `1px solid ${det.type === "weapon" ? "#ff244240" : "#1a2540"}`,
                    display: "flex", justifyContent: "space-between", alignItems: "center"
                  }}>
                    <div>
                      <span style={{ fontSize: 12, color: det.type === "weapon" ? "#ff2442" : "#e2e8f0", textTransform: "capitalize" }}>
                        {det.label}
                      </span>
                      {det.track_id && (
                        <span style={{ fontSize: 10, color: "#4a5568", fontFamily: "'JetBrains Mono', monospace", marginLeft: 6 }}>
                          #{det.track_id}
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: 11, color: "#00d4ff", fontFamily: "'JetBrains Mono', monospace" }}>
                      {(det.confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                )) : (
                  <p style={{ color: "#4a5568", fontSize: 12, textAlign: "center", padding: "20px 0" }}>
                    {running ? "Scanning..." : "Camera inactive"}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

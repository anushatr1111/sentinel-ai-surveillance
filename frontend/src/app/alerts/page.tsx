"use client"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { getToken, getAlerts, clearAlerts } from "@/lib/api"
import Sidebar from "@/components/Sidebar"
import {ThreatBadge} from "@/components/ThreatBadge"
import { Bell, Trash2, RefreshCw, AlertTriangle } from "lucide-react"

export default function AlertsPage() {
  const router = useRouter()
  const [alerts, setAlerts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<any>(null)

  useEffect(() => {
    if (!getToken()) { router.push("/login"); return }
    const u = localStorage.getItem("sentinel_user")
    if (u) setUser(JSON.parse(u))
    fetchAlerts()
    const t = setInterval(fetchAlerts, 15000)
    return () => clearInterval(t)
  }, [])

  async function fetchAlerts() {
    try {
      const data = await getAlerts(100)
      setAlerts(data.alerts || [])
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  async function handleClear() {
    try { await clearAlerts(); setAlerts([]) } catch (e: any) {
      alert(e.message || "Failed to clear alerts (admin only)")
    }
  }

  const criticalCount = alerts.filter(a => a.threat_level === "Critical").length

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#050810" }}>
      <Sidebar />
      <main style={{ marginLeft: 220, flex: 1, padding: 32 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28 }}>
          <div>
            <h1 style={{ fontFamily: "'Orbitron', monospace", fontSize: 20, color: "#e2e8f0", letterSpacing: 3, margin: 0 }}>
              ALERT CENTER
            </h1>
            <p style={{ color: "#4a5568", fontSize: 12, fontFamily: "'JetBrains Mono', monospace", marginTop: 4 }}>
              {alerts.length} total • {criticalCount} critical
            </p>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button className="btn-primary" onClick={fetchAlerts} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <RefreshCw size={13} /> REFRESH
            </button>
            {user?.role === "admin" && (
              <button className="btn-danger" onClick={handleClear} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Trash2 size={13} /> CLEAR ALL
              </button>
            )}
          </div>
        </div>

        {criticalCount > 0 && (
          <div style={{ background: "#ff244215", border: "1px solid #ff244250", borderRadius: 8, padding: "14px 20px", marginBottom: 24, display: "flex", alignItems: "center", gap: 10 }}>
            <AlertTriangle size={18} color="#ff2442" />
            <span style={{ color: "#ff2442", fontSize: 13, fontFamily: "'Orbitron', monospace", letterSpacing: 1 }}>
              {criticalCount} CRITICAL ALERT{criticalCount > 1 ? "S" : ""} REQUIRE ATTENTION
            </span>
          </div>
        )}

        {loading ? (
          <div style={{ textAlign: "center", padding: "60px 0", color: "#4a5568" }}>Loading alerts...</div>
        ) : alerts.length === 0 ? (
          <div className="sentinel-card" style={{ padding: 60, textAlign: "center" }}>
            <Bell size={48} color="#1a2540" style={{ margin: "0 auto 16px" }} />
            <p style={{ color: "#4a5568", fontSize: 14 }}>No alerts recorded</p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {alerts.map((alert) => (
              <div key={alert.id} className="sentinel-card" style={{
                padding: "16px 20px",
                borderLeft: `3px solid ${alert.threat_level === "Critical" ? "#ff2442" : alert.threat_level === "High" ? "#ff6820" : alert.threat_level === "Medium" ? "#ffb020" : "#00ff88"}`
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                      <ThreatBadge level={alert.threat_level} />
                      <span style={{ fontSize: 11, color: "#4a5568", fontFamily: "'JetBrains Mono', monospace", textTransform: "uppercase" }}>
                        {alert.type}
                      </span>
                    </div>
                    <p style={{ color: "#c9d4e0", fontSize: 13, margin: 0, lineHeight: 1.5 }}>{alert.message}</p>
                    {alert.metadata?.file && (
                      <p style={{ color: "#4a5568", fontSize: 11, margin: "4px 0 0", fontFamily: "'JetBrains Mono', monospace" }}>
                        Source: {alert.metadata.file}
                      </p>
                    )}
                  </div>
                  <span style={{ fontSize: 11, color: "#4a5568", fontFamily: "'JetBrains Mono', monospace", flexShrink: 0, marginLeft: 20 }}>
                    {new Date(alert.timestamp).toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

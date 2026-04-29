"use client"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { getToken, getHistory } from "@/lib/api"
import Sidebar from "@/components/Sidebar"
import {ThreatBadge} from "@/components/ThreatBadge"
import { Clock, RefreshCw } from "lucide-react"

export default function HistoryPage() {
  const router = useRouter()
  const [history, setHistory] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!getToken()) { router.push("/login"); return }
    fetchHistory()
  }, [])

  async function fetchHistory() {
    try {
      const data = await getHistory(200)
      setHistory(data.history || [])
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#050810" }}>
      <Sidebar />
      <main style={{ marginLeft: 220, flex: 1, padding: 32 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28 }}>
          <div>
            <h1 style={{ fontFamily: "'Orbitron', monospace", fontSize: 20, color: "#e2e8f0", letterSpacing: 3, margin: 0 }}>
              DETECTION HISTORY
            </h1>
            <p style={{ color: "#4a5568", fontSize: 12, fontFamily: "'JetBrains Mono', monospace", marginTop: 4 }}>
              {history.length} events recorded
            </p>
          </div>
          <button className="btn-primary" onClick={fetchHistory} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <RefreshCw size={13} /> REFRESH
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: "60px 0", color: "#4a5568" }}>Loading history...</div>
        ) : history.length === 0 ? (
          <div className="sentinel-card" style={{ padding: 60, textAlign: "center" }}>
            <Clock size={48} color="#1a2540" style={{ margin: "0 auto 16px" }} />
            <p style={{ color: "#4a5568", fontSize: 14 }}>No detection events recorded yet</p>
          </div>
        ) : (
          <div className="sentinel-card" style={{ padding: 0, overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #1a2540" }}>
                  {["Timestamp", "Source", "Detections", "Count", "Threat Level"].map(h => (
                    <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: 10, color: "#4a5568", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1 }}>
                      {h.toUpperCase()}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map((event, i) => (
                  <tr key={event.id} style={{ borderBottom: "1px solid #1a2540", background: i % 2 === 0 ? "transparent" : "#0a0f1e08" }}>
                    <td style={{ padding: "12px 16px", fontSize: 12, color: "#7a8499", fontFamily: "'JetBrains Mono', monospace" }}>
                      {new Date(event.timestamp).toLocaleString()}
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      <span style={{ fontSize: 11, color: "#00d4ff", background: "#00d4ff10", padding: "3px 8px", borderRadius: 4, fontFamily: "'JetBrains Mono', monospace" }}>
                        {event.source}
                      </span>
                    </td>
                    <td style={{ padding: "12px 16px", fontSize: 12, color: "#c9d4e0" }}>
                      {event.detections?.join(", ") || "—"}
                    </td>
                    <td style={{ padding: "12px 16px", fontSize: 14, color: "#00d4ff", fontFamily: "'Orbitron', monospace" }}>
                      {event.count}
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      <ThreatBadge level={event.threat_level} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  )
}

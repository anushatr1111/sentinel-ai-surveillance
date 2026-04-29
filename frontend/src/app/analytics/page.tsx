"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

interface Analytics {
  total_events: number;
  total_alerts: number;
  detection_types: number;
  threat_distribution: Record<string, number>;
  top_detections: Record<string, number>;
}

const THREAT_CFG = [
  { key: "Critical",       color: "var(--cl-critical)", bg: "var(--bg-critical)" },
  { key: "Maximum Threat", color: "var(--cl-maximum)",  bg: "var(--bg-maximum)"  },
  { key: "High",           color: "var(--cl-high)",     bg: "var(--bg-high)"     },
  { key: "Medium",         color: "var(--cl-medium)",   bg: "var(--bg-medium)"   },
  { key: "Low",            color: "var(--cl-low)",      bg: "var(--bg-low)"      },
];

const DET_COLORS = [
  "#0066ff","#8b5cf6","#10b981","#f59e0b","#ef4444",
  "#06b6d4","#f97316","#84cc16","#ec4899","#6366f1",
];

export default function AnalyticsPage() {
  const [stats, setStats] = useState<Analytics | null>(null);

  useEffect(() => {
    api.getAnalytics().then(setStats).catch(() => {});
    const id = setInterval(() => api.getAnalytics().then(setStats).catch(()=>{}), 10000);
    return () => clearInterval(id);
  }, []);

  const total = stats?.total_alerts ?? 1;
  const topDets = Object.entries(stats?.top_detections ?? {}).slice(0, 12);
  const maxDet  = topDets[0]?.[1] as number ?? 1;

  return (
    <div className="sentinel-page" style={{ padding: "28px 32px" }}>

      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 className="sentinel-heading">Analytics</h1>
        <p className="sentinel-subheading">Detection statistics and threat analysis</p>
      </div>

      {/* Top stats */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:16, marginBottom:28 }}>
        {[
          { label:"Total Events",     value: stats?.total_events   ?? 0, color:"var(--accent-text)" },
          { label:"Total Alerts",     value: stats?.total_alerts   ?? 0, color:"var(--cl-critical)" },
          { label:"Detection Types",  value: stats?.detection_types ?? 0, color:"#8b5cf6" },
        ].map(({ label, value, color }) => (
          <div key={label} className="sentinel-card" style={{ padding:"22px 24px" }}>
            <div className="sentinel-label" style={{ marginBottom:10 }}>{label}</div>
            <div className="stat-number" style={{ color }}>{value}</div>
          </div>
        ))}
      </div>

      {/* Main grid */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 420px", gap:20 }}>

        {/* Threat distribution */}
        <div className="sentinel-card" style={{ padding:"20px 24px" }}>
          <div style={{ fontWeight:600, fontSize:13, color:"var(--tx-primary)",
                        letterSpacing:"0.06em", textTransform:"uppercase", marginBottom:20 }}>
            Threat Level Distribution
          </div>
          {THREAT_CFG.map(({ key, color, bg }) => {
            const count = stats?.threat_distribution?.[key] ?? 0;
            const pct   = total > 0 ? Math.round((count / total) * 100) : 0;
            return (
              <div key={key} style={{ marginBottom:18 }}>
                <div style={{ display:"flex", justifyContent:"space-between",
                              alignItems:"center", marginBottom:7 }}>
                  <span style={{ color, fontWeight:600, fontSize:13 }}>{key}</span>
                  <span style={{ color:"var(--tx-secondary)", fontSize:13 }}>
                    {count} <span style={{ color:"var(--tx-muted)" }}>({pct}%)</span>
                  </span>
                </div>
                <div className="bar-track" style={{ height:10 }}>
                  <div className="bar-fill"
                       style={{ width:`${pct}%`, background:color }}/>
                </div>
              </div>
            );
          })}
        </div>

        {/* Top detections */}
        <div className="sentinel-card" style={{ padding:"20px 24px" }}>
          <div style={{ fontWeight:600, fontSize:13, color:"var(--tx-primary)",
                        letterSpacing:"0.06em", textTransform:"uppercase", marginBottom:20 }}>
            Top Detected Objects
          </div>
          {topDets.length === 0 ? (
            <div style={{ color:"var(--tx-muted)", fontSize:13 }}>No detections yet</div>
          ) : topDets.map(([label, count], i) => {
            const pct = Math.round(((count as number) / maxDet) * 100);
            const col = DET_COLORS[i % DET_COLORS.length];
            return (
              <div key={label} style={{ marginBottom:12 }}>
                <div style={{ display:"flex", justifyContent:"space-between",
                              fontSize:13, marginBottom:5 }}>
                  <span style={{ color:"var(--tx-primary)", fontWeight:500 }}>{label}</span>
                  <span style={{ color:col, fontWeight:700 }}>{count as number}</span>
                </div>
                <div className="bar-track" style={{ height:7 }}>
                  <div className="bar-fill" style={{ width:`${pct}%`, background:col }}/>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

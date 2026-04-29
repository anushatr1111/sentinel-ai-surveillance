"use client";
import { useEffect, useState, useCallback } from "react";
import { ThreatBadge } from "@/components/ThreatBadge";
import { api } from "@/lib/api";

interface Alert {
  id: string;
  threat_level: string;
  summary?: string;
  scene_summary?: string;
  timestamp: number | string;
}
interface Analytics {
  total_events: number;
  total_alerts: number;
  threat_distribution: Record<string, number>;
  top_detections: Record<string, number>;
}

function formatTime(ts: number | string): string {
  try {
    // Backend returns Unix timestamp in seconds
    const ms = typeof ts === "number" ? ts * 1000 : Number(ts) * 1000;
    if (isNaN(ms)) return String(ts);
    return new Date(ms).toLocaleTimeString("en-US", {
      hour: "2-digit", minute: "2-digit", second: "2-digit"
    });
  } catch {
    return String(ts);
  }
}

const DET_COLORS = [
  "bg-cyan-500", "bg-violet-500", "bg-emerald-500",
  "bg-amber-500", "bg-red-500",   "bg-blue-500",
];

export default function DashboardPage() {
  const [clock, setClock]   = useState("");
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [stats, setStats]   = useState<Analytics | null>(null);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [loading, setLoading]           = useState(false);

  // Live clock
  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString("en-US", {
      hour: "2-digit", minute: "2-digit", second: "2-digit"
    }));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const fetchData = useCallback(async () => {
    try {
      const [a, s] = await Promise.all([
        api.getAlerts(5).catch(() => []),
        api.getAnalytics().catch(() => null),
      ]);
      if (Array.isArray(a)) setAlerts(a);
      if (s) setStats(s);
    } catch { /* silent */ }
  }, []);

  useEffect(() => {
    fetchData();
    const id = setInterval(fetchData, 8000);
    return () => clearInterval(id);
  }, [fetchData]);

  const handleLoadModels = async () => {
    setLoading(true);
    try {
      await api.loadModels();
      setModelsLoaded(true);
      await fetchData();
    } catch { /* silent */ }
    setLoading(false);
  };

  const critical = stats?.threat_distribution?.["Critical"] ?? 0;
  const high     = stats?.threat_distribution?.["High"] ?? 0;
  const topDets  = Object.entries(stats?.top_detections ?? {}).slice(0, 6);
  const maxCount = (topDets[0]?.[1] as number) || 1;

  const STATS = [
    { label: "Total Events",     value: stats?.total_events ?? 0, color: "text-cyan-600 dark:text-cyan-400"    },
    { label: "Total Alerts",     value: stats?.total_alerts ?? 0, color: "text-red-500 dark:text-red-400"      },
    { label: "Critical Threats", value: critical,                  color: "text-red-600 dark:text-red-500"      },
    { label: "High Threats",     value: high,                      color: "text-orange-500 dark:text-orange-400"},
  ];

  return (
    <div className="flex-1 p-6 bg-gray-50 dark:bg-slate-950 min-h-screen transition-colors duration-200">

      {/* ── Header ── */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-widest uppercase
                         text-gray-900 dark:text-white">
            Command Center
          </h1>
          <p className="text-xs tracking-wider text-gray-400 dark:text-slate-500 font-mono mt-1">
            Real-time threat monitoring dashboard
          </p>
        </div>
        <div className="text-right">
          <p className="text-xl font-bold font-mono text-cyan-600 dark:text-cyan-400">{clock}</p>
          <p className="text-xs text-gray-400 dark:text-slate-500 mt-0.5">
            {new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </p>
        </div>
      </div>

      {/* ── Model warning banner ── */}
      {!modelsLoaded && (
        <div className="flex items-center justify-between
                        bg-amber-50 dark:bg-amber-900/20
                        border border-amber-200 dark:border-amber-700/50
                        rounded-xl px-4 py-3 mb-6">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-amber-500 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd"/>
            </svg>
            <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
              AI Models not loaded — detection unavailable
            </span>
          </div>
          <button onClick={handleLoadModels} disabled={loading}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg
                       bg-amber-500 hover:bg-amber-600 text-white
                       disabled:opacity-60 transition-colors">
            {loading ? "Loading…" : "Load Models"}
          </button>
        </div>
      )}

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {STATS.map(({ label, value, color }) => (
          <div key={label}
               className="bg-white dark:bg-slate-900
                          border border-gray-200 dark:border-slate-700/60
                          rounded-2xl p-5 shadow-sm
                          transition-colors duration-200">
            <p className="text-xs font-semibold tracking-widest uppercase
                          text-gray-400 dark:text-slate-500 mb-3">
              {label}
            </p>
            <p className={`text-4xl font-extrabold leading-none ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* ── Main grid ── */}
      <div className="grid grid-cols-[1fr_320px] gap-4">

        {/* Recent Alerts */}
        <div className="bg-white dark:bg-slate-900
                        border border-gray-200 dark:border-slate-700/60
                        rounded-2xl shadow-sm overflow-hidden
                        transition-colors duration-200">
          <div className="flex items-center justify-between
                          px-5 py-4
                          border-b border-gray-100 dark:border-slate-700/60">
            <h2 className="text-xs font-bold tracking-widest uppercase
                           text-gray-700 dark:text-gray-200">
              Recent Alerts
            </h2>
            <a href="/alerts"
               className="text-xs text-cyan-600 dark:text-cyan-400
                          hover:text-cyan-700 dark:hover:text-cyan-300
                          font-medium transition-colors">
              View all →
            </a>
          </div>

          {alerts.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-gray-400 dark:text-slate-500">
              No alerts recorded yet
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-slate-700/60">
              {alerts.map((a, i) => {
                const summary = a.summary || a.scene_summary || "";
                return (
                  <div key={a.id ?? i} className="px-5 py-4
                    hover:bg-gray-50 dark:hover:bg-slate-800/50 transition-colors">
                    <div className="flex items-center justify-between mb-2">
                      <ThreatBadge level={a.threat_level} />
                      <span className="text-xs text-gray-400 dark:text-slate-500 font-mono">
                        {formatTime(a.timestamp)}
                      </span>
                    </div>
                    {summary && (
                      <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
                        {summary.length > 100 ? summary.slice(0, 100) + "…" : summary}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top Detections */}
        <div className="bg-white dark:bg-slate-900
                        border border-gray-200 dark:border-slate-700/60
                        rounded-2xl p-5 shadow-sm
                        transition-colors duration-200">
          <h2 className="text-xs font-bold tracking-widest uppercase
                         text-gray-700 dark:text-gray-200 mb-5">
            Top Detections
          </h2>

          {topDets.length === 0 ? (
            <p className="text-sm text-gray-400 dark:text-slate-500">No data yet</p>
          ) : (
            <div className="space-y-4">
              {topDets.map(([label, count], i) => {
                const pct = Math.round(((count as number) / maxCount) * 100);
                const barClass = DET_COLORS[i % DET_COLORS.length];
                return (
                  <div key={label}>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-medium text-gray-700 dark:text-gray-200">
                        {label}
                      </span>
                      <span className="text-xs font-bold text-gray-900 dark:text-white">
                        {count as number}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-100 dark:bg-slate-700 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barClass} transition-all duration-500`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

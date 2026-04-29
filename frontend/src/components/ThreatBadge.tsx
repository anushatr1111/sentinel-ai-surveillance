"use client";

interface ThreatBadgeProps {
  level: string;
  size?: "sm" | "md";
}

const BADGES: Record<string, string> = {
  "Low":            "bg-green-50  dark:bg-green-900/30  text-green-700  dark:text-green-400  border-green-300  dark:border-green-700/50",
  "Medium":         "bg-yellow-50 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 border-yellow-300 dark:border-yellow-700/50",
  "High":           "bg-orange-50 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 border-orange-300 dark:border-orange-700/50",
  "Critical":       "bg-red-50    dark:bg-red-900/30    text-red-700    dark:text-red-400    border-red-300    dark:border-red-700/50",
  "Maximum Threat": "bg-red-100   dark:bg-red-950/50    text-red-800    dark:text-red-300    border-red-400    dark:border-red-600/50",
};

const DOTS: Record<string, string> = {
  "Low":            "bg-green-500",
  "Medium":         "bg-yellow-500",
  "High":           "bg-orange-500",
  "Critical":       "bg-red-500",
  "Maximum Threat": "bg-red-600",
};

const LABELS: Record<string, string> = {
  "Low":            "LOW",
  "Medium":         "MED",
  "High":           "HIGH",
  "Critical":       "CRITICAL",
  "Maximum Threat": "MAX THREAT",
};

export function ThreatBadge({ level, size = "md" }: ThreatBadgeProps) {
  const classes = BADGES[level] ?? BADGES["Medium"];
  const dot     = DOTS[level]   ?? "bg-gray-400";
  const label   = LABELS[level] ?? level.toUpperCase();

  return (
    <span className={`inline-flex items-center gap-1.5 border rounded-full font-bold
                      tracking-wider uppercase transition-colors
                      ${size === "sm" ? "text-[9px] px-2 py-0.5" : "text-[10px] px-2.5 py-1"}
                      ${classes}`}>
      <span className={`rounded-full ${dot} ${size === "sm" ? "w-1.5 h-1.5" : "w-2 h-2"}`}/>
      {label}
    </span>
  );
}

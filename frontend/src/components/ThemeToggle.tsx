"use client";
import { useEffect, useState } from "react";

export function ThemeToggle() {
  const [dark, setDark] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Read current state from the html class (set by inline script in layout)
    const isDark = document.documentElement.classList.contains("dark");
    setDark(isDark);
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    if (next) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  };

  // Avoid hydration mismatch
  if (!mounted) return (
    <div className="h-9 w-full rounded-lg bg-gray-100 dark:bg-slate-800 animate-pulse" />
  );

  return (
    <button
      onClick={toggle}
      className="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-xs font-medium
                 border border-gray-200 dark:border-slate-700
                 bg-gray-50 dark:bg-slate-800
                 text-gray-600 dark:text-gray-300
                 hover:bg-gray-100 dark:hover:bg-slate-700
                 hover:text-gray-900 dark:hover:text-white
                 transition-all duration-150"
    >
      {dark ? (
        <>
          {/* Sun icon → switch to light */}
          <svg className="w-4 h-4 text-amber-500" fill="none" stroke="currentColor"
               viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round">
            <circle cx="12" cy="12" r="5"/>
            <line x1="12" y1="1" x2="12" y2="3"/>
            <line x1="12" y1="21" x2="12" y2="23"/>
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
            <line x1="1" y1="12" x2="3" y2="12"/>
            <line x1="21" y1="12" x2="23" y2="12"/>
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
          </svg>
          Light Mode
        </>
      ) : (
        <>
          {/* Moon icon → switch to dark */}
          <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor"
               viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
          </svg>
          Dark Mode
        </>
      )}
    </button>
  );
}

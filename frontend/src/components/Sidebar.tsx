"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { href: "/dashboard", label: "Dashboard",
    d: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" },
  { href: "/camera", label: "Live Camera",
    d: "M15 10l4.553-2.069A1 1 0 0121 8.882v6.236a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h10a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" },
  { href: "/image", label: "Image Detection",
    d: "M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" },
  { href: "/video", label: "Video Detection",
    d: "M7 4v16M17 4v16M3 8h4m10 0h4M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z" },
  { href: "/alerts", label: "Alerts",
    d: "M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" },
  { href: "/history", label: "History",
    d: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" },
  { href: "/analytics", label: "Analytics",
    d: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-44 min-h-screen flex flex-col shrink-0
                      bg-white dark:bg-slate-900
                      border-r border-gray-200 dark:border-slate-700/60
                      transition-colors duration-200">

      {/* Logo */}
      <div className="px-4 py-5 border-b border-gray-200 dark:border-slate-700/60">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-cyan-500 dark:bg-cyan-600
                          flex items-center justify-center shadow-sm">
            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor"
                 viewBox="0 0 24 24" strokeWidth={2.5} strokeLinecap="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
          </div>
          <div>
            <p className="text-xs font-bold tracking-widest uppercase
                          text-cyan-600 dark:text-cyan-400 leading-none">
              Sentinel
            </p>
            <p className="text-[10px] tracking-wider uppercase
                          text-gray-400 dark:text-slate-500 mt-0.5">
              AI Surveillance
            </p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-3 px-2 space-y-0.5 overflow-y-auto">
        {NAV.map(({ href, label, d }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <Link key={href} href={href}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg
                          text-xs font-medium transition-all duration-150 group
                          ${active
                            ? "bg-cyan-50 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-400"
                            : "text-gray-600 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-gray-100"
                          }`}>
              <svg className={`w-4 h-4 shrink-0 transition-colors
                               ${active ? "text-cyan-600 dark:text-cyan-400" : "text-gray-400 dark:text-slate-500 group-hover:text-gray-600 dark:group-hover:text-gray-300"}`}
                   fill="none" stroke="currentColor" viewBox="0 0 24 24"
                   strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                <path d={d}/>
              </svg>
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Bottom */}
      <div className="px-2 py-3 border-t border-gray-200 dark:border-slate-700/60 space-y-1.5">
        <ThemeToggle />
        <Link href="/login"
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium
                     text-red-500 dark:text-red-400
                     hover:bg-red-50 dark:hover:bg-red-900/20
                     transition-all duration-150">
          <svg className="w-4 h-4" fill="none" stroke="currentColor"
               viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round">
            <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>
          </svg>
          Logout
        </Link>
      </div>
    </aside>
  );
}

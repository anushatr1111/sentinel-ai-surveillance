import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "SENTINEL AI | Surveillance Platform",
  description: "AI-powered surveillance and threat detection system",
}

// app/layout.tsx
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* ✅ Runs before React hydrates — sets dark class instantly, no flicker */}
        <script dangerouslySetInnerHTML={{ __html: `
          try {
            const t = localStorage.getItem('sentinel-theme');
            const d = t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
            document.documentElement.classList.toggle('dark', d);
          } catch(e) {}
        `}} />
      </head>
      <body suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}

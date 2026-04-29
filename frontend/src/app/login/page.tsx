"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [showPw,   setShowPw]   = useState(false);
  const [error,    setError]    = useState("");
  const [loading,  setLoading]  = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      await api.login(username, password);
      router.push("/dashboard");
    } catch {
      setError("Invalid credentials. Please try again.");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center
                    bg-gray-950 dark:bg-gray-950 px-4">

      {/* Logo block */}
      <div className="flex flex-col items-center mb-8">
        <div className="w-16 h-16 rounded-2xl bg-slate-800 border border-slate-700
                        flex items-center justify-center mb-5 shadow-xl">
          <svg className="w-8 h-8 text-cyan-400" fill="none" stroke="currentColor"
               viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          </svg>
        </div>
        <h1 className="text-3xl font-black tracking-widest uppercase text-cyan-400">
          Sentinel
        </h1>
        <p className="text-xs tracking-[0.25em] uppercase text-slate-500 mt-1">
          AI Surveillance Platform
        </p>
      </div>

      {/* Card */}
      <div className="w-full max-w-sm
                      bg-white dark:bg-slate-900
                      border border-gray-200 dark:border-slate-700
                      rounded-2xl shadow-2xl overflow-hidden">

        {/* Card header */}
        <div className="px-7 pt-7 pb-5 border-b border-gray-100 dark:border-slate-700/60">
          <h2 className="text-sm font-bold tracking-widest uppercase
                         text-gray-700 dark:text-gray-200">
            Operator Login
          </h2>
          <p className="text-xs text-gray-400 dark:text-slate-500 mt-1">
            Authorized personnel only
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-7 py-6 space-y-5">

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg
                            bg-red-50 dark:bg-red-900/20
                            border border-red-200 dark:border-red-700/50">
              <svg className="w-4 h-4 text-red-500 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd"/>
              </svg>
              <span className="text-xs font-medium text-red-600 dark:text-red-400">{error}</span>
            </div>
          )}

          {/* Username */}
          <div>
            <label className="block text-xs font-semibold tracking-widest uppercase
                              text-gray-500 dark:text-slate-400 mb-2">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl text-sm
                         bg-gray-50 dark:bg-slate-800
                         border border-gray-200 dark:border-slate-600
                         text-gray-900 dark:text-white
                         placeholder-gray-400 dark:placeholder-slate-500
                         focus:outline-none focus:ring-2 focus:ring-cyan-500
                         focus:border-transparent transition-all"
              placeholder="Enter username"
              required
            />
          </div>

          {/* Password */}
          <div>
            <label className="block text-xs font-semibold tracking-widest uppercase
                              text-gray-500 dark:text-slate-400 mb-2">
              Password
            </label>
            <div className="relative">
              <input
                type={showPw ? "text" : "password"}
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full px-4 py-2.5 pr-11 rounded-xl text-sm
                           bg-gray-50 dark:bg-slate-800
                           border border-gray-200 dark:border-slate-600
                           text-gray-900 dark:text-white
                           placeholder-gray-400 dark:placeholder-slate-500
                           focus:outline-none focus:ring-2 focus:ring-cyan-500
                           focus:border-transparent transition-all"
                placeholder="Enter password"
                required
              />
              <button type="button" onClick={() => setShowPw(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2
                           text-gray-400 dark:text-slate-500
                           hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
                {showPw ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"/>
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Submit */}
          <button type="submit" disabled={loading}
            className="w-full py-3 rounded-xl text-sm font-bold tracking-widest uppercase
                       bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60
                       text-white shadow-lg shadow-cyan-500/20
                       transition-all duration-150 disabled:cursor-not-allowed">
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                </svg>
                Authenticating…
              </span>
            ) : "Access System"}
          </button>
        </form>

        {/* Demo credentials */}
        <div className="mx-7 mb-7 px-4 py-3 rounded-xl
                        bg-slate-900 dark:bg-slate-950
                        border border-slate-700 dark:border-slate-800">
          <p className="text-[10px] font-bold tracking-widest uppercase
                        text-slate-400 mb-2">
            Demo Credentials
          </p>
          <p className="text-xs font-mono text-slate-300">admin / admin123</p>
          <p className="text-xs font-mono text-slate-300">operator / operator123</p>
        </div>
      </div>
    </div>
  );
}

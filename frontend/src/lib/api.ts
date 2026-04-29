const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

export function getToken(): string | null {
  if (typeof window === "undefined") return null
  return localStorage.getItem("sentinel_token")
}

export function setToken(token: string) {
  localStorage.setItem("sentinel_token", token)
}

export function clearToken() {
  localStorage.removeItem("sentinel_token")
  localStorage.removeItem("sentinel_user")
}

async function request(path: string, options: RequestInit = {}) {
  const token = getToken()
  const headers: Record<string,string> = {
    ...(options.headers as Record<string,string> || {}),
  }
  if (token) headers["Authorization"] = `Bearer ${token}`
  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json"
  }
  const res = await fetch(`${API_URL}/api${path}`, { ...options, headers })
  if (res.status === 401) {
    clearToken()
    window.location.href = "/login"
    throw new Error("Unauthorized")
  }
  return res
}

export async function login(username: string, password: string) {
  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password })
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.detail || "Login failed")
  return data
}

export async function loadModels() {
  const res = await request("/models/load", { method: "POST" })
  return res.json()
}

export async function getModelStatus() {
  const res = await request("/models/status")
  return res.json()
}

export async function detectImage(file: File, thermal = false) {
  const form = new FormData()
  form.append("file", file)
  const res = await request(`/detect/image?thermal=${thermal}`, { method: "POST", body: form })
  return res.json()
}

export async function detectVideo(file: File, thermal = false) {
  const form = new FormData()
  form.append("file", file)
  const res = await request(`/detect/video?thermal=${thermal}`, { method: "POST", body: form })
  return res.json()
}

export async function getAlerts(limit = 50) {
  const res = await request(`/alerts?limit=${limit}`)
  return res.json()
}

export async function clearAlerts() {
  const res = await request("/alerts/clear", { method: "DELETE" })
  return res.json()
}

export async function getHistory(limit = 100) {
  const res = await request(`/history?limit=${limit}`)
  return res.json()
}

export async function getAnalytics() {
  const res = await request("/analytics")
  return res.json()
}

export function getWsUrl() {
  return `ws://localhost:8000/ws/webcam`
}
export const api = {
  login,
  loadModels,
  getModelStatus,
  detectImage,
  detectVideo,
  getAlerts,
  clearAlerts,
  getHistory,
  getAnalytics,
  getWsUrl,
};
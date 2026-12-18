import { fetchAuthSession } from 'aws-amplify/auth'

let cfg = {}
export const setConfig = c => { cfg = c }

export async function api(method, path, body) {
  const s = await fetchAuthSession()
  const token = s.tokens?.idToken?.toString()
  const res = await fetch(cfg.apiUrl + path, {
    method,
    headers: { Authorization: token, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || data.message || `Request failed (${res.status})`)
  return data
}

export const PORT_COLORS = { text: '#3b6fd8', audio: '#c2410c', images: '#0f8a5f', video: '#9333ea', json: '#6b7280', any: '#111827' }
export const fmtTime = t => (t ? new Date(t * 1000).toLocaleString() : '')
export const dur = (a, b) => (a && b ? `${Math.max(0, b - a)} s` : '')

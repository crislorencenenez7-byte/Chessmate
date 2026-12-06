export const API_BASE = import.meta.env.DEV ? 'http://127.0.0.1:3101' : (window.CHESSMATE_API_URL || '')
export const readToken = () => {
  try { return localStorage.getItem('chessmate_token') || localStorage.getItem('cm_token') || '' }
  catch { return '' }
}
export function saveToken(token) {
  try {
    if (token) { localStorage.setItem('chessmate_token', token); localStorage.setItem('cm_token', token) }
    else { localStorage.removeItem('chessmate_token'); localStorage.removeItem('cm_token') }
  } catch {}
}
export async function api(path, options={}, token=readToken()) {
  const response = await fetch(`${API_BASE}/api${path}`, {
    ...options,
    headers:{'Content-Type':'application/json', ...(token?{Authorization:`Bearer ${token}`} : {}), ...(options.headers||{})}
  })
  const data = await response.json().catch(()=>({}))
  if (!response.ok) throw new Error(data.error || (response.status === 404 ? `API route not found (${response.status}): ${API_BASE}/api${path}` : `Request failed (${response.status})`))
  return data
}
export const post = (path, body, token) => api(path,{method:'POST',body:JSON.stringify(body)},token)

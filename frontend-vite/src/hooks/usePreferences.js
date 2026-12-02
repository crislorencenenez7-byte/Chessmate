import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../services/api.js'

// Account preferences: the database is authoritative once the player is signed in; localStorage is only a
// fast cache so the UI never flashes defaults while the server answers (and so guests keep their settings).
export const DEFAULT_PREFS = {
  sound: true, moveHints: true, showCoordinates: true, autoQueen: false, pieceAnimation: 'normal',
  defaultCategory: 'rapid', boardOrientation: 'auto', botId: 'mittens', aiLevel: 3, premove: false,
  coachVoice: false, allowSpectators: true
}
const cacheKey = uid => `chessmate_prefs_${uid || 'guest'}`
const readCache = uid => { try { return JSON.parse(localStorage.getItem(cacheKey(uid)) || '{}') } catch { return {} } }
const writeCache = (uid, v) => { try { localStorage.setItem(cacheKey(uid), JSON.stringify(v)) } catch {} }

export default function usePreferences(user, token) {
  const uid = user?.id
  const [prefs, setPrefs] = useState(() => ({ ...DEFAULT_PREFS, ...readCache(null) }))
  const [status, setStatus] = useState('idle') // idle | loading | saved | error
  const pending = useRef({})
  const timer = useRef(null)

  useEffect(() => {
    let alive = true
    setPrefs({ ...DEFAULT_PREFS, ...readCache(uid) })
    if (!uid || !token) return undefined
    setStatus('loading')
    api('/preferences', {}, token).then(d => {
      if (!alive) return
      const merged = { ...DEFAULT_PREFS, ...readCache(uid), ...(d.preferences || {}) }
      setPrefs(merged); writeCache(uid, merged); setStatus('saved')
    }).catch(() => alive && setStatus('error'))
    return () => { alive = false }
  }, [uid, token])

  const flush = useCallback(async () => {
    const body = pending.current; pending.current = {}
    if (!uid || !token || !Object.keys(body).length) return
    try { await api('/preferences', { method: 'PUT', body: JSON.stringify({ preferences: body }) }, token); setStatus('saved') }
    catch { pending.current = { ...body, ...pending.current }; setStatus('error') }
  }, [uid, token])

  const setPref = useCallback((key, value) => {
    setPrefs(prev => { const next = { ...prev, [key]: value }; writeCache(uid, next); return next })
    pending.current = { ...pending.current, [key]: value }
    clearTimeout(timer.current); timer.current = setTimeout(flush, 600)
  }, [uid, flush])

  useEffect(() => () => { clearTimeout(timer.current); flush() }, [flush])
  return { prefs, setPref, status, retry: flush }
}

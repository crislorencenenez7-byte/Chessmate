// Shared identity helpers. Roles are only ever displayed as supplied by the server.
export const AVATAR_GLYPH = { avatar_knight: '♞', avatar_crown: '♛', avatar_dragon: '🐉', avatar_phoenix: '🔥', avatar_tournament_laurel: '🏅' }
export const BOT_AVATARS = ['beginner', 'club', 'fischer', 'master', 'mittens', 'stockfish']
export const CATEGORY_LABEL = { rapid: 'Rapid', blitz: 'Blitz', bullet: 'Bullet' }
export const CATEGORY_CLOCK = { rapid: '10+0', blitz: '3+2', bullet: '1+0' }

// Server-verified role -> badge. Anything unknown renders as a plain Player badge.
export function roleBadge(role) {
  const r = String(role || 'PLAYER').toUpperCase()
  if (r === 'OWNER') return { key: 'owner', label: 'Owner', icon: '♛' }
  if (r === 'ADMIN') return { key: 'admin', label: 'Admin', icon: '✦' }
  if (r === 'GUEST') return { key: 'player', label: 'Guest', icon: '♟' }
  if (r === 'COMPUTER') return { key: 'computer', label: 'Computer', icon: '⚙' }
  return { key: 'player', label: 'Player', icon: '♟' }
}

export function formatClock(ms) {
  if (ms == null) return '--:--'
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60), s = total % 60
  if (ms < 10000 && ms > 0) return `0:${(ms / 1000).toFixed(1).padStart(4, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

export const timeAgo = iso => {
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return ''
  const s = Math.max(0, Math.round((Date.now() - t) / 1000))
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  return `${Math.floor(s / 86400)} d ago`
}

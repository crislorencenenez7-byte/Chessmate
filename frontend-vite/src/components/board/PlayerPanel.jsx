import AdminRoyalAvatar from '../admin/AdminRoyalAvatar.jsx'
import { AVATAR_GLYPH, CATEGORY_LABEL, roleBadge, formatClock } from '../../utils/identity.js'
import './player-panel.css'

// One identity strip shown above or below the board.
//   identity: { username, role, avatar, color, rating, category, botAvatar?, subtitle? }
//   change:   optional post-match rating change (number)
export default function PlayerPanel({ identity, position = 'bottom', isYou = false, clockMs = null, active = false, change = null, finalRating = null, online = null }) {
  if (!identity) return null
  const badge = roleBadge(identity.role)
  const privileged = identity.role === 'OWNER' || identity.role === 'ADMIN'
  const rating = finalRating ?? identity.rating
  const colorName = identity.color === 'black' || identity.color === 'b' ? 'Black' : identity.color ? 'White' : ''
  return <div className={`player-panel pp-${position} ${active ? 'pp-active' : ''} ${isYou ? 'pp-you' : ''}`} role="group" aria-label={`${isYou ? 'You' : 'Opponent'}: ${identity.username}`}>
    <div className={`pp-avatar ${privileged ? 'pp-avatar-privileged' : ''}`}>
      {identity.botAvatar
        ? <img src={`${import.meta.env.BASE_URL}avatars/${identity.botAvatar}.svg`} alt="" loading="lazy" />
        : privileged
          ? <AdminRoyalAvatar glyph={identity.username?.[0]?.toUpperCase() || '♛'} size={40} />
          : <span>{AVATAR_GLYPH[identity.avatar] || identity.username?.[0]?.toUpperCase() || '♟'}</span>}
      {online === false && <i className="pp-offline" title="Disconnected" />}
    </div>
    <div className="pp-main">
      <div className="pp-line">
        <b className="pp-name">{identity.username}</b>
        {isYou && <em className="pp-tag">YOU</em>}
        <span className={`role-badge role-${badge.key}`}><i aria-hidden="true">{badge.icon}</i>{badge.label}</span>
      </div>
      <div className="pp-line pp-sub">
        {rating != null && <span className="pp-rating">{rating} <small>{identity.category ? CATEGORY_LABEL[identity.category] || identity.category : identity.ratingLabel || 'ELO'}</small></span>}
        {change != null && change !== 0 && <span className={`pp-change ${change > 0 ? 'up' : 'down'}`}>{change > 0 ? '+' : ''}{change}</span>}
        {change === 0 && <span className="pp-change flat">±0</span>}
        {colorName && <span className={`pp-color pp-color-${colorName.toLowerCase()}`}><i />{colorName}</span>}
        {identity.subtitle && <small className="pp-subtitle">{identity.subtitle}</small>}
      </div>
    </div>
    {clockMs !== null && <div className={`pp-clock ${clockMs < 10000 ? 'low' : ''}`} aria-label="Clock">{formatClock(clockMs)}</div>}
  </div>
}

import { useCallback, useEffect, useState } from 'react'
import { api, post } from '../services/api.js'
import { roleBadge, CATEGORY_LABEL, timeAgo } from '../utils/identity.js'
import './features410.css'

function PersonRow({ p, children }) {
  const badge = roleBadge(p.role)
  return <div className="f-row">
    <span className={`presence ${p.online ? 'on' : 'off'}`} title={p.online ? 'Online' : 'Offline'} />
    <div className="f-main"><b>{p.username}</b><span className={`role-badge role-${badge.key}`}>{badge.label}</span>
      <small>{p.online ? (p.activity || 'Online') : p.lastSeen ? `Last seen ${timeAgo(p.lastSeen)}` : 'Offline'}</small></div>
    <div className="f-actions">{children}</div>
  </div>
}

export default function FriendsPage({ user, socket, prefs, onNotice, onWatch }) {
  const [data, setData] = useState({ friends: [], incoming: [], outgoing: [] })
  const [state, setState] = useState('loading')
  const [q, setQ] = useState(''), [results, setResults] = useState([]), [busy, setBusy] = useState('')
  const [category, setCategory] = useState(prefs?.defaultCategory || 'rapid')

  const load = useCallback(async () => {
    try { setData(await api('/friends')); setState('ready') } catch (e) { setState('error'); onNotice?.(e.message) }
  }, [onNotice])
  useEffect(() => { if (user) load() }, [user, load])
  useEffect(() => { if (!user) return undefined; const id = setInterval(load, 20000); return () => clearInterval(id) }, [user, load])
  useEffect(() => {
    if (!socket) return undefined
    socket.on('friends-changed', load)
    return () => socket.off('friends-changed', load)
  }, [socket, load])
  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); return undefined }
    const id = setTimeout(() => api(`/players/search/query?q=${encodeURIComponent(q.trim())}`).then(d => setResults(d.players || [])).catch(() => setResults([])), 300)
    return () => clearTimeout(id)
  }, [q])

  const run = async (key, fn, okMsg) => {
    setBusy(key)
    try { await fn(); if (okMsg) onNotice?.(okMsg); await load() } catch (e) { onNotice?.(e.message) } finally { setBusy('') }
  }
  const invite = name => {
    if (!socket) { onNotice?.('Multiplayer is not connected yet.'); return }
    setBusy(`inv-${name}`)
    socket.emit('invite-friend', { username: name, category, allowSpectators: prefs?.allowSpectators !== false }, res => {
      setBusy(''); onNotice?.(res?.ok ? `Invitation sent to ${name}. Room ${res.code} is waiting — it expires in 2 minutes.` : res?.error || 'Invitation failed.')
    })
  }
  if (!user) return <section className="page-panel"><h1>Friends</h1><p>Log in to find players and add friends.</p></section>

  const relation = name => data.friends.some(f => f.username === name) ? 'friend' : data.outgoing.some(f => f.username === name) ? 'outgoing' : data.incoming.some(f => f.username === name) ? 'incoming' : ''
  return <section className="page-panel feature-page">
    <header className="feature-head"><div><span className="eyebrow">COMMUNITY</span><h1>Friends</h1><p>Add players, see who is online and challenge them to a match.</p></div>
      <label className="inline-field">Invite mode<select value={category} onChange={e => setCategory(e.target.value)}>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label></header>

    <div className="card"><h2>Find players</h2>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by username…" maxLength={18} aria-label="Search players" />
      {q.trim().length >= 2 && !results.length && <p className="muted">No players found.</p>}
      {results.map(p => <PersonRow key={p.username} p={p}>
        {relation(p.username) === 'friend' ? <small>Friends</small> : relation(p.username) === 'outgoing' ? <small>Request sent</small>
          : <button disabled={busy === `add-${p.username}`} onClick={() => run(`add-${p.username}`, () => post('/friends/request', { username: p.username }), relation(p.username) === 'incoming' ? 'Friend added.' : 'Friend request sent.')}>{relation(p.username) === 'incoming' ? 'Accept' : 'Add friend'}</button>}
      </PersonRow>)}
    </div>

    {(data.incoming.length > 0 || data.outgoing.length > 0) && <div className="card"><h2>Requests</h2>
      {data.incoming.map(p => <PersonRow key={`in-${p.username}`} p={p}>
        <button disabled={!!busy} onClick={() => run(`ok-${p.username}`, () => post('/friends/respond', { username: p.username, accept: true }), `You and ${p.username} are now friends.`)}>Accept</button>
        <button className="ghost" disabled={!!busy} onClick={() => run(`no-${p.username}`, () => post('/friends/respond', { username: p.username, accept: false }))}>Reject</button>
      </PersonRow>)}
      {data.outgoing.map(p => <PersonRow key={`out-${p.username}`} p={p}><small>Waiting for reply</small>
        <button className="ghost" disabled={!!busy} onClick={() => run(`cx-${p.username}`, () => post('/friends/remove', { username: p.username }), 'Request cancelled.')}>Cancel</button></PersonRow>)}
    </div>}

    <div className="card"><h2>Your friends ({data.friends.length})</h2>
      {state === 'loading' && <p className="muted">Loading…</p>}
      {state === 'error' && <p className="muted">Could not load friends. <button className="ghost" onClick={load}>Retry</button></p>}
      {state === 'ready' && !data.friends.length && <p className="muted">No friends yet — search for a player above.</p>}
      {data.friends.map(p => <PersonRow key={p.username} p={p}>
        <button disabled={!p.online || busy === `inv-${p.username}`} onClick={() => invite(p.username)}>Invite to match</button>
        {p.online && p.activity?.startsWith('Playing') && <button className="ghost" onClick={() => onWatch?.(p.username)}>Watch</button>}
        <button className="ghost danger" disabled={!!busy} onClick={() => window.confirm(`Remove ${p.username} from your friends?`) && run(`rm-${p.username}`, () => post('/friends/remove', { username: p.username }), 'Friend removed.')}>Remove</button>
      </PersonRow>)}
    </div>
  </section>
}

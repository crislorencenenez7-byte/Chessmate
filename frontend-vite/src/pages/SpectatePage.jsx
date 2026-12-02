import { useCallback, useEffect, useRef, useState } from 'react'
import PlayerPanel from '../components/board/PlayerPanel.jsx'
import { CATEGORY_LABEL, roleBadge } from '../utils/identity.js'
import './features410.css'

const FILES = 'abcdefgh'
function fenToSquares(fen, flipped) {
  const rows = String(fen || '').split(' ')[0].split('/')
  const grid = rows.map(r => { const out = []; for (const ch of r) { if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i++) out.push(null); else out.push({ color: ch === ch.toUpperCase() ? 'w' : 'b', type: ch.toUpperCase() }) } return out })
  const squares = []
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) squares.push({ square: `${FILES[c]}${8 - r}`, piece: grid[r]?.[c] || null, dark: (r + c) % 2 === 1 })
  return flipped ? squares.reverse() : squares
}

// Read-only synchronized board. Spectators have no move handlers at all, and the server ignores
// any move events that do not come from a seated player.
function LiveBoard({ fen, lastMove, flipped, theme }) {
  const squares = fenToSquares(fen, flipped)
  return <div className={`live-board ${theme === 'board_admin_royal' ? 'lb-admin' : ''}`} role="img" aria-label="Live chess board">
    {squares.map(s => <div key={s.square} className={`lb-sq ${s.dark ? 'dark' : 'light'} ${lastMove && (lastMove.from === s.square || lastMove.to === s.square) ? 'last' : ''}`}>
      {s.piece && <img draggable="false" alt="" src={`${import.meta.env.BASE_URL}pieces/${s.piece.color}${s.piece.type}.svg`} />}</div>)}
  </div>
}

export default function SpectatePage({ user, socket, socketReady, onNotice, initialCode }) {
  const [games, setGames] = useState([]), [loading, setLoading] = useState(true)
  const [watch, setWatch] = useState(null) // { code, fen, moves, players, clock, category, spectators, chat, over }
  const [flipped, setFlipped] = useState(false), [text, setText] = useState(''), [, setTick] = useState(0)
  const clockAt = useRef(Date.now()), chatEnd = useRef(null)

  const refresh = useCallback(() => {
    if (!socket) return
    socket.emit('list-live', res => { setGames(res?.games || []); setLoading(false) })
  }, [socket])
  useEffect(() => { refresh(); const id = setInterval(refresh, 6000); return () => clearInterval(id) }, [refresh])

  const join = useCallback(code => {
    if (!socket || !user) { onNotice?.('Log in to spectate matches.'); return }
    socket.emit('spectate', code, res => {
      if (!res?.ok) { onNotice?.(res?.error || 'Could not spectate.'); return }
      clockAt.current = Date.now()
      const s = res.sync
      setWatch({ code: s.code, fen: s.fen, moves: s.moves || [], players: s.players || [], clock: s.clock, category: s.category, boardTheme: s.boardTheme, spectators: s.spectators, chat: s.chat || [], over: null })
      setFlipped(false)
    })
  }, [socket, user, onNotice])

  useEffect(() => { if (initialCode && socketReady) join(initialCode) }, [initialCode, socketReady, join])

  useEffect(() => {
    if (!socket) return undefined
    const onMove = d => setWatch(w => { if (!w) return w; clockAt.current = Date.now(); return { ...w, fen: d.fen, moves: [...w.moves, d.move], clock: d.clock } })
    const onSpecs = d => setWatch(w => w && { ...w, spectators: d })
    const onChat = m => setWatch(w => w && { ...w, chat: [...w.chat.slice(-49), m] })
    const onOver = d => setWatch(w => w && d.code === w.code ? { ...w, over: d, players: d.players || w.players, clock: w.clock && { ...w.clock, running: false } } : w)
    const onEnded = () => { setWatch(null); onNotice?.('You were removed from the spectator list.') }
    socket.on('spectate-move', onMove); socket.on('spectators-update', onSpecs); socket.on('spectator-chat', onChat); socket.on('game-over', onOver); socket.on('spectate-ended', onEnded)
    return () => { socket.off('spectate-move', onMove); socket.off('spectators-update', onSpecs); socket.off('spectator-chat', onChat); socket.off('game-over', onOver); socket.off('spectate-ended', onEnded) }
  }, [socket, onNotice])

  useEffect(() => { if (!watch || watch.over) return undefined; const id = setInterval(() => setTick(n => n + 1), 250); return () => clearInterval(id) }, [watch])
  useEffect(() => { chatEnd.current?.scrollIntoView({ block: 'nearest' }) }, [watch?.chat?.length])
  useEffect(() => () => { socket?.emit('stop-spectating') }, [socket])

  const leave = () => { socket?.emit('stop-spectating'); setWatch(null); refresh() }
  const send = e => {
    e.preventDefault(); const t = text.trim(); if (!t) return
    socket.emit('spectator-chat', { text: t }, res => { if (!res?.ok) onNotice?.(res?.error || 'Message not sent.') })
    setText('')
  }
  const moderate = (username, action) => socket.emit('spectator-moderate', { code: watch.code, username, action }, res => onNotice?.(res?.ok ? (action === 'kick' ? `${username} removed.` : `${username} muted for 10 minutes.`) : res?.error))

  if (!watch) return <section className="page-panel feature-page">
    <header className="feature-head"><div><span className="eyebrow">LIVE</span><h1>Spectate</h1><p>Watch ongoing matches in real time. You cannot move or affect the result.</p></div><button className="ghost" onClick={refresh}>Refresh</button></header>
    {!socketReady && <div className="card"><p className="muted">Connecting to the live server…</p></div>}
    <div className="card"><h2>Live matches</h2>
      {loading && socketReady && <p className="muted">Loading…</p>}
      {!loading && !games.length && <p className="muted">No live matches right now. Start one from Ranked or Play with Friends!</p>}
      {games.map(g => { const w = g.players.find(p => p.color === 'white'), b = g.players.find(p => p.color === 'black'); return <div className="f-row" key={g.code}>
        <div className="f-main"><b>{w?.username} <small>({w?.rating})</small> vs {b?.username} <small>({b?.rating})</small></b>
          <small>{CATEGORY_LABEL[g.category]} · {g.ranked ? 'Ranked' : 'Friendly'} · move {Math.ceil(g.plies / 2)} · 👁 {g.spectators}</small></div>
        <div className="f-actions"><button onClick={() => join(g.code)}>Watch</button></div></div> })}
    </div>
  </section>

  const white = watch.players.find(p => p.color === 'white'), black = watch.players.find(p => p.color === 'black')
  const snap = watch.clock
  const clockFor = c => { if (!snap) return null; let v = snap[c]; if (!watch.over && snap.running && snap.turn === c) v = Math.max(0, v - (Date.now() - clockAt.current)); return v }
  const top = flipped ? white : black, bottom = flipped ? black : white
  const after = watch.over?.rated ? watch.over.ratings?.after : null
  const panel = (p, pos) => p && <PlayerPanel identity={p} position={pos} clockMs={clockFor(p.color)} active={!watch.over && snap?.turn === p.color}
    change={watch.over?.rated ? watch.over.changes?.[p.color] : null} finalRating={after?.[p.color] ?? null} online={p.online} />
  return <section className="page-panel feature-page spectate-view">
    <header className="feature-head"><div><span className="eyebrow">SPECTATING · {CATEGORY_LABEL[watch.category]}</span><h1>{white?.username} vs {black?.username}</h1></div>
      <div className="f-actions"><button className="ghost" onClick={() => setFlipped(f => !f)}>Flip board</button><button onClick={leave}>Stop watching</button></div></header>
    <div className="spectate-layout">
      <div className="spectate-board">{panel(top, 'top')}<LiveBoard fen={watch.fen} lastMove={watch.moves.at(-1)} flipped={flipped} theme={watch.boardTheme} />{panel(bottom, 'bottom')}
        {watch.over && <div className="card over-card"><b>{watch.over.result === 'draw' ? 'Draw' : `${watch.over.result === 'white' ? white?.username : black?.username} wins`}</b> · {watch.over.reason}{watch.over.rated ? '' : ' · unrated'}</div>}</div>
      <aside className="spectate-side">
        <div className="card"><h3>👁 Spectators ({watch.spectators?.count ?? 0})</h3>
          <ul className="spec-list">{(watch.spectators?.list || []).map(s => <li key={s.username}><span>{s.username}</span><span className={`role-badge role-${roleBadge(s.role).key}`}>{roleBadge(s.role).label}</span>
            {user?.isAdmin && s.username !== user.username && <span className="spec-mod"><button className="ghost" onClick={() => moderate(s.username, 'mute')}>Mute</button><button className="ghost danger" onClick={() => moderate(s.username, 'kick')}>Remove</button></span>}</li>)}</ul></div>
        <div className="card chat-card"><h3>Spectator chat</h3><small className="muted">Only spectators can see this chat. Links are blocked.</small>
          <div className="chat-log" aria-live="polite">{watch.chat.map((m, i) => <p key={i}><b>{m.from}</b> <span className={`role-badge role-${roleBadge(m.role).key}`}>{roleBadge(m.role).label}</span> {m.text}</p>)}<div ref={chatEnd} /></div>
          <form onSubmit={send} className="chat-form"><input value={text} onChange={e => setText(e.target.value)} maxLength={200} placeholder="Say something…" aria-label="Chat message" /><button>Send</button></form></div>
      </aside>
    </div>
  </section>
}

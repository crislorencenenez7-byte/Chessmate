import { useEffect, useState } from 'react'
import { Trophy, Users, Swords, RefreshCw } from 'lucide-react'
import './FeaturePages.css'

import { API_BASE } from '../services/api.js'
const API = API_BASE

export default function TournamentPage({ user, token, onNotice }) {
  const [data, setData] = useState({ entries: [], matches: [], registeredCount: 0, required: 6, champion: null })
  const [busy, setBusy] = useState(false)
  async function load() {
    try { const r = await fetch(`${API}/api/tournament/entries`); const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Could not load tournament'); setData(d) }
    catch (e) { onNotice(e.message) }
  }
  useEffect(() => { load() }, [])
  async function act(path, body) {
    if (!token) return onNotice('Please log in first.')
    setBusy(true)
    try { const r = await fetch(`${API}/api${path}`, { method:'POST', headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`}, body:JSON.stringify(body) }); const d=await r.json(); if(!r.ok) throw new Error(d.error || 'Request failed'); onNotice('Tournament updated.'); await load() }
    catch(e) { onNotice(e.message) } finally { setBusy(false) }
  }
  return <div className="feature-page">
    <header className="feature-heading"><span>CHESSMATE CHAMPIONSHIP</span><h2><Trophy/> Tournament Arena</h2><p>Six-clan single-elimination championship · 3–5 players per clan</p></header>
    <div className="feature-stats"><div><b>{data.registeredCount || data.entries.length}/6</b><span>REGISTERED CLANS</span></div><div><b>{data.matches.length}</b><span>BRACKET MATCHES</span></div><div><b>{data.champion || '—'}</b><span>CHAMPION</span></div><button onClick={load}><RefreshCw size={15}/> Refresh</button></div>
    <section className="feature-card"><div className="feature-card-head"><h3><Users/> Registered Clans</h3><button disabled={busy || data.entries.length>=6} onClick={()=>act('/tournament/register',{})}>{busy?'Please wait…':'Register My Clan'}</button></div><p>Registration requires you to belong to a clan with 3–5 members.</p>{data.entries.length ? data.entries.map((e,i)=><article className="feature-row" key={e.id}><b>{i+1}. {e.name}</b><span>{(e.roster||[]).length} players</span><small>{(e.roster||[]).map(x=>`${x.username} (${x.rating})`).join(' · ')}</small></article>) : <p>No clans registered yet.</p>}</section>
    <section className="feature-card"><h3><Swords/> Championship Bracket</h3>{data.matches.length ? data.matches.map(m=><article className="match-card" key={m.id}><div><small>ROUND {m.round} · MATCH {m.matchNumber}</small><b>{m.clanA || 'BYE / TBD'} <i>vs</i> {m.clanB || 'TBD'}</b><span>{m.winner ? `Winner: ${m.winner}` : m.status}</span>{m.boards?.map(b=><small key={b.rank}>Board {b.rank}: {b.playerA} ({b.eloA}) vs {b.playerB} ({b.eloB})</small>)}</div>{user?.isAdmin && m.status==='pending' && m.clanAId && m.clanBId && <div className="admin-result"><button disabled={busy} onClick={()=>act('/admin/tournament/result',{matchId:m.id,winnerClanId:m.clanAId})}>{m.clanA} wins</button><button disabled={busy} onClick={()=>act('/admin/tournament/result',{matchId:m.id,winnerClanId:m.clanBId})}>{m.clanB} wins</button></div>}</article>) : <p>The bracket appears after six clans register.</p>}</section>
  </div>
}

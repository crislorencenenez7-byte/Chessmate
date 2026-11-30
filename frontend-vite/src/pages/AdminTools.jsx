import { useCallback, useEffect, useState } from 'react'
import { api, post, readToken } from '../services/api.js'
import { timeAgo, roleBadge } from '../utils/identity.js'
import { STATUS_CLASS } from './FeedbackPage.jsx'
import './features410.css'

const STATUSES = ['Pending', 'Under Review', 'Accepted', 'Rejected', 'Resolved']
const useLoad = (path, deps = []) => {
  const [data, setData] = useState(null), [error, setError] = useState('')
  const load = useCallback(async () => { try { setData(await api(path)); setError('') } catch (e) { setError(e.message) } }, [path])
  useEffect(() => { load() }, [load, ...deps])
  return { data, error, load }
}
const Err = ({ e, retry }) => e ? <p className="muted">⚠ {e} <button className="ghost" onClick={retry}>Retry</button></p> : null

function Overview() {
  const { data, error, load } = useLoad('/admin/overview')
  useEffect(() => { const id = setInterval(load, 15000); return () => clearInterval(id) }, [load])
  if (error) return <Err e={error} retry={load} />
  if (!data) return <p className="muted">Loading…</p>
  const up = s => `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`
  const cells = [['Version', data.version], ['Uptime', up(data.uptimeSeconds)], ['DB latency', `${data.dbLatencyMs} ms`], ['Memory', `${data.memoryMb} MB`], ['Players online', data.live.online], ['Live games', data.live.liveGames], ['Spectators', data.live.spectators], ['In queue', data.live.queue], ['Accounts', data.counts.users], ['Matches', data.counts.matches], ['Pending payments', data.counts.pendingTopups], ['Open feedback', data.counts.openFeedback], ['Open anti-cheat flags', data.counts.openFlags], ['Suspended', data.counts.banned]]
  return <div className="stat-grid">{cells.map(([k, v]) => <div className="stat-cell" key={k}><small>{k}</small><b>{v}</b></div>)}</div>
}

function Players({ user }) {
  const [q, setQ] = useState(''), [rows, setRows] = useState([]), [err, setErr] = useState('')
  const search = useCallback(async () => { try { setRows((await api(`/admin/players?q=${encodeURIComponent(q.trim())}`)).players); setErr('') } catch (e) { setErr(e.message) } }, [q])
  useEffect(() => { const id = setTimeout(search, 250); return () => clearTimeout(id) }, [search])
  const ban = async (p, banned) => {
    const reason = banned ? window.prompt(`Reason for suspending ${p.username}:`) : ''
    if (banned && !reason) return
    try { await post('/admin/players/ban', { username: p.username, banned, reason }); search() } catch (e) { setErr(e.message) }
  }
  const setRole = async (p, admin) => { if (!window.confirm(`${admin ? 'Grant' : 'Revoke'} Admin for ${p.username}?`)) return; try { await post('/owner/role', { username: p.username, admin }); search() } catch (e) { setErr(e.message) } }
  return <div><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search players…" aria-label="Search players" /><Err e={err} retry={search} />
    {rows.map(p => { const b = roleBadge(p.role); return <div className="f-row" key={p.id}><div className="f-main"><b>{p.username}</b><span className={`role-badge role-${b.key}`}>{b.label}</span>{p.banned && <span className="status st-bad">Suspended</span>}<small>Rapid {p.rapid} · 💎 {p.diamonds} · joined {timeAgo(p.createdAt)}</small></div>
      <div className="f-actions">{p.role === 'PLAYER' && (p.banned ? <button className="ghost" onClick={() => ban(p, false)}>Reinstate</button> : <button className="ghost danger" onClick={() => ban(p, true)}>Suspend</button>)}
        {user?.role === 'OWNER' && p.role !== 'OWNER' && <button className="ghost" onClick={() => setRole(p, p.role !== 'ADMIN')}>{p.role === 'ADMIN' ? 'Revoke Admin' : 'Make Admin'}</button>}</div></div> })}</div>
}

function Payments({ onNotice }) {
  const { data, error, load } = useLoad('/admin/economy/pending-topups')
  const approve = async r => { try { await post('/admin/economy/verify-topup', { reference: r.reference }); onNotice?.(`Approved ${r.reference}`); load() } catch (e) { onNotice?.(e.message) } }
  const reject = async r => { const note = window.prompt('Reason shown to the player:'); if (!note) return; try { await post('/admin/economy/reject-topup', { reference: r.reference, note }); load() } catch (e) { onNotice?.(e.message) } }
  return <div><Err e={error} retry={load} />{data && !data.requests.length && <p className="muted">No payments awaiting review.</p>}
    {data?.requests.map(r => <div className="pay-row" key={r.reference}><div><b>{r.username}</b> · ₱{r.php_amount} → {r.diamonds} 💎<br /><small>{r.reference} · {timeAgo(r.created_at)}</small></div>
      {r.proof_data_url && <a href={r.proof_data_url} target="_blank" rel="noreferrer"><img className="proof-thumb" src={r.proof_data_url} alt="Payment proof" /></a>}
      <div className="f-actions"><button onClick={() => approve(r)}>Approve</button><button className="ghost danger" onClick={() => reject(r)}>Reject</button></div></div>)}</div>
}

function FeedbackReview({ onNotice }) {
  const [status, setStatus] = useState('')
  const { data, error, load } = useLoad(`/admin/feedback${status ? `?status=${encodeURIComponent(status)}` : ''}`)
  const [sel, setSel] = useState(null), [hist, setHist] = useState([]), [form, setForm] = useState({ status: 'Under Review', response: '' })
  const open = async f => { setSel(f); setForm({ status: f.status, response: f.admin_response || '' }); try { setHist((await api(`/admin/feedback/${f.id}/history`)).history) } catch { setHist([]) } }
  const save = async () => { try { await post(`/admin/feedback/${sel.id}/review`, form); onNotice?.('Feedback updated.'); setSel(null); load() } catch (e) { onNotice?.(e.message) } }
  return <div><div className="chip-row"><button className={!status ? 'chip on' : 'chip'} onClick={() => setStatus('')}>All</button>{STATUSES.map(s => <button key={s} className={status === s ? 'chip on' : 'chip'} onClick={() => setStatus(s)}>{s}</button>)}</div>
    <Err e={error} retry={load} />{data && !data.feedback.length && <p className="muted">Nothing here.</p>}
    {data?.feedback.map(f => <button className="fb-head card-row" key={f.id} onClick={() => open(f)}><b>#{f.id} · {f.title}</b><small>{f.username} · {f.type}</small><span className={`status ${STATUS_CLASS[f.status]}`}>{f.status}</span></button>)}
    {sel && <div className="modal-backdrop" onClick={() => setSel(null)}><div className="modal" onClick={e => e.stopPropagation()}><h3>#{sel.id} · {sel.title}</h3><small>{sel.username} · {sel.type} · {new Date(sel.created_at).toLocaleString()}</small><p className="fb-msg">{sel.message}</p>
      <label>Status<select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></label>
      <label>Response to the player<textarea rows={3} maxLength={2000} value={form.response} onChange={e => setForm({ ...form, response: e.target.value })} /></label>
      <ul className="timeline">{hist.map((h, i) => <li key={i}><b>{h.to_status}</b> <small>{new Date(h.created_at).toLocaleString()} {h.actor && `· ${h.actor}`}</small>{h.note && <em> — {h.note}</em>}</li>)}</ul>
      <div className="f-actions"><button className="primary" onClick={save}>Save review</button><button className="ghost" onClick={() => setSel(null)}>Close</button></div></div></div>}</div>
}

function AntiCheat() {
  const { data, error, load } = useLoad('/admin/anti-cheat')
  const set = async (id, status) => { try { await post(`/admin/anti-cheat/${id}`, { status }); load() } catch { /* shown on reload */ } }
  return <div><p className="muted">Heuristic leads only (e.g. sustained very fast moves in long games). A flag is never an automatic penalty — review the game before acting.</p><Err e={error} retry={load} />
    {data && !data.flags.length && <p className="muted">No flags.</p>}
    {data?.flags.map(f => <div className="f-row" key={f.id}><div className="f-main"><b>{f.username}</b><span className={`status ${f.status === 'open' ? 'st-pending' : 'st-done'}`}>{f.status}</span><small>{f.kind} · {JSON.stringify(f.detail)} · match {f.match_id ?? '—'} · {timeAgo(f.created_at)}</small></div>
      {f.status === 'open' && <div className="f-actions"><button className="ghost" onClick={() => set(f.id, 'dismissed')}>Dismiss</button><button className="ghost danger" onClick={() => set(f.id, 'actioned')}>Mark actioned</button></div>}</div>)}</div>
}

function Audit() {
  const { data, error, load } = useLoad('/admin/audit?limit=100')
  return <div><Err e={error} retry={load} />{data?.logs.map(l => <div className="audit-row" key={l.id}><b>{l.action}</b> <span>{l.target || ''}</span><small>{l.actor_name || 'system'} · {new Date(l.created_at).toLocaleString()}</small></div>)}{data && !data.logs.length && <p className="muted">No entries yet.</p>}</div>
}

function Releases({ onNotice }) {
  const [f, setF] = useState({ version: '', title: '', notes: '' })
  const publish = async e => {
    e.preventDefault()
    try { await post('/admin/updates/release', { version: f.version, title: f.title, notes: f.notes.split('\n').map(x => x.trim()).filter(Boolean) }); onNotice?.('Release published.'); setF({ version: '', title: '', notes: '' }) } catch (err) { onNotice?.(err.message) }
  }
  return <form onSubmit={publish}><p className="muted">Publish the real changes included in an update. Players see them in What’s New and the update history.</p>
    <input placeholder="Version e.g. 4.2.0" value={f.version} onChange={e => setF({ ...f, version: e.target.value })} required /><input placeholder="Title" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} required maxLength={120} />
    <textarea rows={5} placeholder="One change per line" value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} required /><button className="primary">Publish release</button></form>
}

function Backup({ onNotice }) {
  const download = async () => {
    try {
      const API = window.CHESSMATE_API_URL || ''
      const r = await fetch(`${API}/api/admin/backup`, { headers: { Authorization: `Bearer ${readToken()}` } })
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Backup failed.')
      const url = URL.createObjectURL(await r.blob()); const a = document.createElement('a'); a.href = url; a.download = `chessmate-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(url)
    } catch (e) { onNotice?.(e.message) }
  }
  return <div><p className="muted">Exports accounts (without password hashes), ratings, matches, feedback, releases and settings as JSON. Payment screenshots are not included. Automatic restore is not available — keep database-level backups (e.g. Render/Postgres snapshots) for disaster recovery.</p><button className="primary" onClick={download}>Download backup</button></div>
}

const TABS = [['Overview', Overview], ['Players', Players], ['Payments', Payments], ['Feedback', FeedbackReview], ['Anti-cheat', AntiCheat], ['Audit log', Audit], ['Releases', Releases], ['Backup', Backup]]
export default function AdminTools({ user, onNotice }) {
  const [tab, setTab] = useState('Overview')
  if (!user?.isAdmin) return <section className="page-panel"><h1>Admin Tools</h1><p>Admin access required.</p></section>
  const Active = TABS.find(([k]) => k === tab)[1]
  return <section className="page-panel feature-page">
    <header className="feature-head"><div><span className="eyebrow">{user.role === 'OWNER' ? 'OWNER' : 'ADMIN'} CONSOLE</span><h1>Admin Tools</h1><p>Every action here is verified on the server and recorded in the audit log.</p></div></header>
    <nav className="admin-tools-tabs" role="tablist" aria-label="Admin tools sections">{TABS.map(([k], index) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'admin-tool-tab is-active' : 'admin-tool-tab'} onClick={() => setTab(k)}><span className="admin-tool-index">{String(index + 1).padStart(2, '0')}</span><span>{k}</span><span className="admin-tool-chevron">›</span></button>)}</nav>
    <div className="card"><Active user={user} onNotice={onNotice} /></div>
  </section>
}

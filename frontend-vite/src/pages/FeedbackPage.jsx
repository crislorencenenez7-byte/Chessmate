import { useCallback, useEffect, useState } from 'react'
import { api, post } from '../services/api.js'
import { timeAgo } from '../utils/identity.js'
import './features410.css'

export const STATUS_CLASS = { Pending: 'st-pending', 'Under Review': 'st-review', Accepted: 'st-ok', Rejected: 'st-bad', Resolved: 'st-done' }
const TYPES = [['suggestion', 'Suggestion'], ['bug', 'Bug report'], ['feature', 'Feature request'], ['opinion', 'Opinion']]

export default function FeedbackPage({ user, onNotice, socket }) {
  const [form, setForm] = useState({ type: 'suggestion', title: '', message: '' })
  const [items, setItems] = useState([]), [state, setState] = useState('loading'), [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(null), [detail, setDetail] = useState(null)
  const load = useCallback(async () => { try { setItems((await api('/feedback/mine')).feedback || []); setState('ready') } catch (e) { setState('error') } }, [])
  useEffect(() => { if (user) load() }, [user, load])
  useEffect(() => {
    if (!socket) return undefined
    const h = d => { onNotice?.(`Your feedback #${d.id} is now “${d.status}”.`); load() }
    socket.on('feedback-updated', h); return () => socket.off('feedback-updated', h)
  }, [socket, load, onNotice])
  const submit = async e => {
    e.preventDefault(); setBusy(true)
    try { await post('/feedback', form); setForm({ type: form.type, title: '', message: '' }); onNotice?.('Thanks! Your feedback was submitted.'); await load() }
    catch (err) { onNotice?.(err.message) } finally { setBusy(false) }
  }
  const toggle = async id => {
    if (open === id) { setOpen(null); return }
    setOpen(id); setDetail(null)
    try { setDetail(await api(`/feedback/${id}`)) } catch { setDetail({ history: [] }) }
  }
  if (!user) return <section className="page-panel"><h1>Feedback Center</h1><p>Log in to send suggestions and bug reports.</p></section>
  return <section className="page-panel feature-page">
    <header className="feature-head"><div><span className="eyebrow">HELP US IMPROVE</span><h1>Feedback Center</h1><p>Share suggestions, report bugs or request features. Admins review every submission.</p></div></header>
    <form className="card" onSubmit={submit}>
      <h2>New feedback</h2>
      <div className="chip-row" role="radiogroup" aria-label="Feedback type">{TYPES.map(([k, v]) => <button type="button" key={k} role="radio" aria-checked={form.type === k} className={form.type === k ? 'chip on' : 'chip'} onClick={() => setForm({ ...form, type: k })}>{v}</button>)}</div>
      <input value={form.title} maxLength={120} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Short title" aria-label="Title" required minLength={4} />
      <textarea value={form.message} maxLength={4000} rows={5} onChange={e => setForm({ ...form, message: e.target.value })} placeholder="Describe your idea or what went wrong (steps to reproduce help a lot)…" aria-label="Message" required minLength={10} />
      <div className="form-foot"><small>{form.message.length}/4000</small><button className="primary" disabled={busy}>{busy ? 'Sending…' : 'Submit feedback'}</button></div>
    </form>
    <div className="card"><h2>My submissions</h2>
      {state === 'loading' && <p className="muted">Loading…</p>}
      {state === 'error' && <p className="muted">Could not load your feedback. <button className="ghost" onClick={load}>Retry</button></p>}
      {state === 'ready' && !items.length && <p className="muted">You have not submitted anything yet.</p>}
      {items.map(f => <div className="fb-item" key={f.id}>
        <button className="fb-head" onClick={() => toggle(f.id)} aria-expanded={open === f.id}><b>#{f.id} · {f.title}</b><span className={`status ${STATUS_CLASS[f.status]}`}>{f.status}</span><small>{timeAgo(f.created_at)}</small></button>
        {open === f.id && <div className="fb-body"><p>{f.message}</p>
          {f.admin_response && <blockquote><b>Admin response</b><br />{f.admin_response}</blockquote>}
          <ul className="timeline">{(detail?.history || []).map((h, i) => <li key={i}><b>{h.to_status}</b> <small>{new Date(h.created_at).toLocaleString()}</small>{h.note && h.note !== 'Submitted' && <em> — {h.note}</em>}</li>)}</ul></div>}
      </div>)}
    </div>
  </section>
}

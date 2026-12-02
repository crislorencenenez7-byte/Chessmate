import { useEffect, useState } from 'react'
import { api } from '../services/api.js'
import './features410.css'

export default function UpdateCenter() {
  const [info, setInfo] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api('/updates', {}, '').then(data => {
      if (active) setInfo(data)
    }).catch(err => {
      if (active) setError(err.message || 'Could not load update history.')
    })
    return () => { active = false }
  }, [])

  if (!info) return <section className="page-panel"><h1>Updates</h1><p className="muted">{error || 'Loading release notes…'}</p></section>

  return <section className="page-panel feature-page">
    <header className="feature-head"><div><span className="eyebrow">VERSION {info.version}</span><h1>Updates</h1><p>Release notes and update history.</p></div></header>
    {info.current && <div className="card"><h2>What’s new in {info.current.version}</h2><p className="muted">{info.current.title}</p><ul className="notes">{info.current.notes.map((note, index) => <li key={index}>{note}</li>)}</ul></div>}
    <div className="card future-updates-card"><div className="future-updates-heading"><div><span className="eyebrow">ROADMAP</span><h2>Future Updates</h2></div><span className="roadmap-status">PLANNED</span></div><p className="muted">Mga feature na nakapila para sa mga susunod na update. Wala pang nakatakdang release date.</p><div className="future-updates-grid">
      <article className="future-update-item"><b>Player Profile 2.0</b><p>Mas kumpletong player profile at personal chess statistics.</p></article>
      <article className="future-update-item"><b>Global Leaderboard</b><p>Mas malawak na rankings at leaderboard views.</p></article>
      <article className="future-update-item"><b>Achievement System</b><p>Milestones, badges, at progress tracking.</p></article>
      <article className="future-update-item"><b>Chess Analysis 2.0</b><p>Mas pinahusay na game review at move analysis.</p></article>
      <article className="future-update-item"><b>Notification Center</b><p>Isang lugar para sa account, match, at community notifications.</p></article>
      <article className="future-update-item"><b>Personalization 2.0</b><p>Mas maraming paraan para i-customize ang ChessMate experience.</p></article>
    </div></div>
    <div className="card"><h2>Update history</h2>{info.history?.length ? info.history.map(release => <details key={release.version} open={release.version === info.current?.version && info.history.length === 1}><summary><b>v{release.version}</b> — {release.title} <small>{new Date(release.released_at).toLocaleDateString()}</small></summary><ul className="notes">{(Array.isArray(release.notes)?release.notes:[]).map((note, index) => <li key={index}>{note}</li>)}</ul></details>) : <p className="muted">No releases have been published yet.</p>}</div>
  </section>
}

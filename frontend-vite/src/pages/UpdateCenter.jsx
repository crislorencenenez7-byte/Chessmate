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
    <div className="card"><h2>Update history</h2>{info.history?.length ? info.history.map(release => <details key={release.version} open={release.version === info.current?.version && info.history.length === 1}><summary><b>v{release.version}</b> — {release.title} <small>{new Date(release.released_at).toLocaleDateString()}</small></summary><ul className="notes">{release.notes.map((note, index) => <li key={index}>{note}</li>)}</ul></details>) : <p className="muted">No releases have been published yet.</p>}</div>
  </section>
}

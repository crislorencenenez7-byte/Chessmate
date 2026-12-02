import { CATEGORY_LABEL } from '../utils/identity.js'
import './features410.css'

const Toggle = ({ label, hint, value, onChange }) => <label className="toggle-row"><span><b>{label}</b>{hint && <small>{hint}</small>}</span><input type="checkbox" role="switch" checked={!!value} onChange={e => onChange(e.target.checked)} /></label>
const Select = ({ label, value, onChange, options }) => <label className="toggle-row"><span><b>{label}</b></span><select value={value} onChange={e => onChange(e.target.value)}>{options.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>

export default function SettingsPage({ user, prefs, setPref, status, retry }) {
  return <section className="page-panel feature-page">
    <header className="feature-head"><div><span className="eyebrow">YOUR ACCOUNT</span><h1>Settings</h1>
      <p>{user ? 'Saved to your account — they follow you to any device.' : 'Saved on this device. Log in to keep them on your account.'}</p></div>
      <span className={`sync-pill sync-${status}`}>{status === 'loading' ? 'Loading…' : status === 'error' ? 'Not synced' : user ? 'Synced' : 'This device'}</span></header>
    {status === 'error' && <div className="card"><p>Your settings could not be synchronized. They are kept on this device. <button className="ghost" onClick={retry}>Retry</button></p></div>}
    <div className="card"><h2>Gameplay</h2>
      <Select label="Default game mode" value={prefs.defaultCategory} onChange={v => setPref('defaultCategory', v)} options={Object.entries(CATEGORY_LABEL).map(([k, v]) => [k, v])} />
      <Toggle label="Sound effects" value={prefs.sound} onChange={v => setPref('sound', v)} />
      <Toggle label="Premoves" hint="Queue a move while it is your opponent's turn." value={prefs.premove} onChange={v => setPref('premove', v)} />
      <Toggle label="Allow spectators in my games" hint="Applies to rooms you create or invite friends to." value={prefs.allowSpectators} onChange={v => setPref('allowSpectators', v)} />
      <Toggle label="Coach voice" value={prefs.coachVoice} onChange={v => setPref('coachVoice', v)} />
    </div>
    <div className="card"><h2>Computer opponent</h2>
      <Select label="Computer strength" value={String(prefs.aiLevel)} onChange={v => setPref('aiLevel', Number(v))} options={[['0', 'Level 0 · Beginner'], ['1', 'Level 1'], ['2', 'Level 2 · Club'], ['3', 'Level 3 · Master'], ['4', 'Level 4 · Maximum']]} />
    </div>
  </section>
}

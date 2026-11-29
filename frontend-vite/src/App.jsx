import { useCallback, useEffect, useState } from 'react'
import {
  Crown, Swords, Users, Cpu, ChartNoAxesCombined, Trophy, History, Gem,
  Settings, Search, Bell, ChevronRight, Zap, Shield, CircleUserRound,
  Menu, X, Sparkles, Clock3, ArrowUpRight, LogIn, LogOut, UserPlus,
  RefreshCw, ExternalLink
} from 'lucide-react'
import './App.css'
import TournamentPage from './pages/TournamentPage'
import ClanPage from './pages/ClanPage'
import ShopPage from './pages/ShopPage'

const API = window.CHESSMATE_API_URL || ''
const LEGACY_GAME = import.meta.env.VITE_LEGACY_GAME_URL || `${window.location.origin}/Chessmate/legacy.html`
const modes = [
  { id: 'ranked', title: 'Ranked Match', desc: 'Challenge players worldwide', icon: Trophy, tag: 'COMPETITIVE' },
  { id: 'friends', title: 'Play with Friends', desc: 'Create or join a private room', icon: Users, tag: 'SOCIAL' },
  { id: 'ai', title: 'Play vs Computer', desc: 'Train against Stockfish-powered AI', icon: Cpu, tag: 'AI OPPONENT' },
  { id: 'local', title: 'Two Players', desc: 'Play on the same device', icon: Swords, tag: 'LOCAL' },
  { id: 'analysis', title: 'Analysis Board', desc: 'Explore positions and moves', icon: ChartNoAxesCombined, tag: 'IMPROVE' },
  { id: 'leaderboard', title: 'Leaderboard', desc: 'See the top ChessMate players', icon: Crown, tag: 'RANKINGS' },
]
const navigation = [
  { label: 'Overview', icon: ChartNoAxesCombined },
  { label: 'Leaderboard', icon: Trophy },
  { label: 'Game History', icon: History },
  { label: 'Tournament', icon: Trophy },
  { label: 'Clan', icon: Users },
  { label: 'Shop', icon: Gem },
]
const readToken = () => {
  try { return localStorage.getItem('chessmate_token') || localStorage.getItem('cm_token') || '' } catch { return '' }
}
async function request(path, options = {}, token = readToken()) {
  const response = await fetch(`${API}/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`)
  return data
}

export default function App() {
  const [active, setActive] = useState('Overview')
  const [menuOpen, setMenuOpen] = useState(false)
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(readToken)
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [leaderboard, setLeaderboard] = useState([])
  const [history, setHistory] = useState([])
  const [loadingData, setLoadingData] = useState(false)
  const [legacyMode, setLegacyMode] = useState('')

  const [updateConfig, setUpdateConfig] = useState(null)
  const [clockNow, setClockNow] = useState(Date.now())

  useEffect(() => {
    let mounted = true

    fetch(`${import.meta.env.BASE_URL}update.json`, { cache: 'no-store' })
      .then(response => {
        if (!response.ok) throw new Error('Update config unavailable')
        return response.json()
      })
      .then(config => {
        if (mounted && config.enabled && config.scheduledAt) {
          const scheduled = new Date(config.scheduledAt).getTime()
          if (Number.isFinite(scheduled)) setUpdateConfig(config)
        }
      })
      .catch(() => {
        if (mounted) setUpdateConfig(null)
      })

    const clock = window.setInterval(() => {
      setClockNow(Date.now())
    }, 1000)

    return () => {
      mounted = false
      window.clearInterval(clock)
    }
  }, [])

  const updateRemainingMs = updateConfig
    ? Math.max(0, new Date(updateConfig.scheduledAt).getTime() - clockNow)
    : null

  const updateCountdown = updateRemainingMs === null
    ? null
    : [
        Math.floor(updateRemainingMs / 3600000),
        Math.floor((updateRemainingMs % 3600000) / 60000),
        Math.floor((updateRemainingMs % 60000) / 1000)
      ].map(value => String(value).padStart(2, '0')).join(':')

  const loadPublic = useCallback(async () => {
    try {
      const data = await request('/leaderboard', {}, '')
      setLeaderboard(data.players || [])
    } catch (error) { setNotice(`Leaderboard: ${error.message}`) }
  }, [])

  const loadAccount = useCallback(async (activeToken) => {
    if (!activeToken) { setUser(null); setHistory([]); return }
    try {
      const [me, games] = await Promise.all([
        request('/me', {}, activeToken),
        request('/history', {}, activeToken),
      ])
      setUser(me.user)
      setHistory(games.matches || [])
    } catch (error) {
      setUser(null); setHistory([])
      try { localStorage.removeItem('chessmate_token'); localStorage.removeItem('cm_token') } catch {}
      setToken('')
      setNotice(error.message || 'Please log in again.')
    }
  }, [])

  useEffect(() => { loadPublic() }, [loadPublic])
  useEffect(() => { loadAccount(token) }, [token, loadAccount])

  // Keep authentication synchronized with the embedded legacy game client.
  useEffect(() => {
    const syncToken = (event) => {
      if (event.key !== 'cm_token' && event.key !== 'chessmate_token') return
      let next = ''
      try { next = localStorage.getItem('chessmate_token') || localStorage.getItem('cm_token') || '' } catch {}
      setToken(next)
    }
    window.addEventListener('storage', syncToken)
    return () => window.removeEventListener('storage', syncToken)
  }, [])

  const authenticate = async (event) => {
    event.preventDefault()
    setBusy(true); setNotice('')
    try {
      const data = await request(`/${authMode === 'login' ? 'login' : 'register'}`, {
        method: 'POST', body: JSON.stringify({ username: username.trim(), password }),
      }, '')
      try { localStorage.setItem('chessmate_token', data.token); localStorage.setItem('cm_token', data.token) } catch {}
      setToken(data.token); setUser(data.user); setAuthOpen(false)
      setPassword(''); setNotice(`Welcome, ${data.user.username}.`)
    } catch (error) { setNotice(error.message) }
    finally { setBusy(false) }
  }

  const logout = () => {
    try { localStorage.removeItem('chessmate_token'); localStorage.removeItem('cm_token') } catch {}
    setToken(''); setUser(null); setHistory([]); setNotice('You have logged out.')
  }

  const refresh = async () => {
    setLoadingData(true)
    await loadPublic()
    await loadAccount(token)
    setLoadingData(false)
    setNotice('ChessMate data refreshed.')
  }

  const choose = (name) => {
    setActive(name); setMenuOpen(false)
    if (name === 'Leaderboard') document.getElementById('leaderboard')?.scrollIntoView({ behavior: 'smooth' })
    else if (name === 'Game History') document.getElementById('history')?.scrollIntoView({ behavior: 'smooth' })
    else if (name === 'Game Client') setLegacyMode('')
  }

  const openLegacy = (mode = '') => {
    setLegacyMode(mode || '')
    setActive('Game Client')
    setMenuOpen(false)
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><Crown size={23} /></div>
          <span>Chess<b>Mate</b><small>PREMIUM CHESS</small></span>
          <button className="mobile-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X /></button>
        </div>
        <div className="side-label">WORKSPACE</div>
        <nav>
          {navigation.map(item => (
            <button key={item.label} className={`nav-item ${active === item.label ? 'active' : ''}`} onClick={() => choose(item.label)}>
              <item.icon size={19} /><span>{item.label}</span>
              {active === item.label && <span className="nav-indicator" />}
            </button>
          ))}
        </nav>
        <button className={`nav-item ${active === 'Game Client' ? 'active' : ''}`} onClick={() => openLegacy('')}><Swords size={19}/><span>Play Chess</span></button>
        {user?.isAdmin && <button className="nav-item" onClick={() => openLegacy('admin')}><Shield size={19}/><span>Admin Dashboard</span></button>}
        <div className="side-label tools-label">YOUR TOOLS</div>
        <button className="nav-item" onClick={() => openLegacy('analysis')}><Sparkles size={19}/><span>AI Coach & Analysis</span></button>
        <button className="nav-item" onClick={() => openLegacy()}><Settings size={19}/><span>Game Settings</span></button>
        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <div className="upgrade-icon"><Zap size={19}/></div>
            <b>Play beyond limits</b>
            <p>Explore your next level of chess.</p>
            <span>CHESSMATE PREMIUM <ArrowUpRight size={13}/></span>
          </div>
          <div className="profile-mini">
            <div className="avatar">{user?.username?.[0]?.toUpperCase() || 'G'}</div>
            <div className="profile-text"><b>{user?.username || 'Guest Player'}</b><span>{user ? `${user.rating} ELO` : 'Not signed in'}</span></div>
            {user ? <button className="mini-action" onClick={logout} title="Log out"><LogOut size={17}/></button> : <button className="mini-action" onClick={() => setAuthOpen(true)} title="Log in"><LogIn size={17}/></button>}
          </div>
        </div>
      </aside>
      {menuOpen && <div className="overlay" onClick={() => setMenuOpen(false)} />}

      <main className="main-content">
        <header className="topbar">
          <div className="top-left">
            <button className="menu-toggle" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu /></button>
            <div className="breadcrumb">Workspace <ChevronRight size={14}/> <b>{active}</b></div>
          </div>
          <div className="top-actions">
            <div className="online-status"><span/> API CONNECTED</div>
            <button className="icon-button" aria-label="Refresh data" onClick={refresh}><RefreshCw size={18}/></button>
            <button className="icon-button" aria-label="Notifications" onClick={() => setNotice('No new notifications.')}><Bell size={19}/></button>
            {user ? <button className="top-avatar" onClick={logout} title="Log out">{user.username[0].toUpperCase()}</button> : <button className="auth-top-button" onClick={() => setAuthOpen(true)}>Log in</button>}
          </div>
        </header>

        <div className="dashboard">
          {active === 'Game Client' ? (
            <section className="legacy-client-panel">
              <div className="legacy-client-toolbar">
                <div><strong>ChessMate Game Client</strong><span>Full original game features running inside the React workspace</span></div>
                <button onClick={() => { setActive('Overview'); setLegacyMode('') }}>← Back to Dashboard</button>
              </div>
              <iframe key={legacyMode || 'home'} title="ChessMate game client" src={`${LEGACY_GAME}${legacyMode ? `?mode=${encodeURIComponent(legacyMode)}` : ''}`} className="legacy-client-frame" allow="fullscreen" />
            </section>
          ) : active === 'Tournament' ? <TournamentPage user={user} token={token} onNotice={setNotice} /> :
           active === 'Clan' ? <ClanPage token={token} onNotice={setNotice} /> :
           active === 'Shop' ? <ShopPage token={token} onNotice={setNotice} /> : (
             <>
          {updateCountdown !== null && (
            <section className="homepage-update-timer" aria-live="polite">
              <div className="update-banner-main">
                <div className="update-banner-icon"><Zap size={23} /></div>
                <div className="update-banner-copy">
                  <span className="update-timer-label">CHESSMATE • RELEASE WINDOW</span>
                  <strong>
                    {updateRemainingMs === 0
                      ? 'UPDATE WINDOW REACHED'
                      : 'A NEW CHESSMATE UPDATE IS COMING'}
                  </strong>
                  <p className="update-timer-description">
                    {Array.isArray(updateConfig.description)
                      ? updateConfig.description.join(' • ')
                      : updateConfig.description || 'New features and improvements are on the way.'}
                  </p>
                </div>
              </div>
              <div className="update-banner-clock">
                <span>{updateRemainingMs === 0 ? 'RELEASE TIME' : 'GOING LIVE IN'}</span>
                <time>{updateCountdown}</time>
                <small>{updateConfig.date || 'PHILIPPINES TIME'}</small>
              </div>
              <div className="update-banner-track">
                <span style={{
                  width: `${Math.min(100, Math.max(0, updateRemainingMs / 180000 * 100))}%`
                }} />
              </div>
            </section>
          )}

          <section className="welcome-row">
            <div>
              <div className="eyebrow"><Sparkles size={14}/> THE NEXT MOVE STARTS HERE</div>
              <h1>Welcome{user ? `, ${user.username}` : ' to'} <span>ChessMate.</span></h1>
              <p>Your board. Your strategy. Your next victory.</p>
            </div>
            <div className="date-chip"><Clock3 size={15}/> YOUR CHESS JOURNEY</div>
          </section>

          <section className="premium-dashboard-features">
            <button className="diamond-shop-banner" onClick={() => setActive('Shop')}>
              <Gem size={30} />
              <div>
                <span>CHESSMATE PREMIUM</span>
                <h3>Diamond Shop</h3>
                <p>Explore diamonds, boards and exclusive cosmetics.</p>
              </div>
              <strong>OPEN SHOP →</strong>
            </button>

          </section>

          <section className="hero-panel">
            <div className="hero-glow"/>
            <div className="hero-content">
              <div className="hero-kicker"><Crown size={15}/> CHESS BEYOND LIMITS</div>
              <h2>Every move<br/>has a <em>purpose.</em></h2>
              <p>Sharpen your strategy, challenge your limits,<br className="desktop-break"/> and make every game count.</p>
              <button className="play-button" onClick={() => openLegacy()}>
                <Swords size={17}/> Open ChessMate <ExternalLink size={15}/>
              </button>
            </div>
            <div className="hero-art" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="hero-chess">♞</div><div className="hero-glass-label"><span/> STRATEGY IN MOTION</div></div>
            <div className="hero-bottom"><span>01 / PLAY</span><span>THINK. PLAN. WIN.</span></div>
          </section>

          <section className="section-heading">
            <div>
              <div className="eyebrow">YOUR NEXT CHALLENGE</div>
              <h2>Explore ChessMate</h2>
            </div>
            <span className="section-note">7 FEATURES <ArrowUpRight size={14}/></span>
          </section>

          <section className="premium-game-grid">
            <button className="premium-game-card" onClick={() => setActive('Tournament')}>
              <Trophy size={23}/>
              <span>CHAMPIONSHIP</span>
              <h3>Tournament</h3>
              <p>Compete for the clan championship.</p>
            </button>

            <button className="premium-game-card" onClick={() => openLegacy('ranked')}>
              <Crown size={23}/>
              <span>COMPETITIVE</span>
              <h3>Ranked</h3>
              <p>Challenge players worldwide.</p>
            </button>

            <button className="premium-game-card" onClick={() => openLegacy('ai')}>
              <Cpu size={23}/>
              <span>AI OPPONENT</span>
              <h3>Player vs Computer</h3>
              <p>Train against chess engine opponents.</p>
            </button>

            <button className="premium-game-card" onClick={() => openLegacy('friends')}>
              <Users size={23}/>
              <span>SOCIAL</span>
              <h3>Play with Friends</h3>
              <p>Create or join a private room.</p>
            </button>

            <button className="premium-game-card" onClick={() => setActive('Clan')}>
              <Shield size={23}/>
              <span>COMMUNITY</span>
              <h3>Clan</h3>
              <p>Create a team and invite players.</p>
            </button>

            <button className="premium-game-card" onClick={() => openLegacy('analysis')}>
              <ChartNoAxesCombined size={23}/>
              <span>IMPROVE</span>
              <h3>Board Analysis</h3>
              <p>Explore positions and moves.</p>
            </button>

            <button className="premium-game-card" onClick={() => openLegacy('local')}>
              <Swords size={23}/>
              <span>LOCAL PLAY</span>
              <h3>2 Player</h3>
              <p>Play chess on the same device.</p>
            </button>
          </section>

          <section className="bottom-grid">
            <div className="stats-panel">
              <div className="panel-heading"><div><div className="eyebrow">YOUR PERFORMANCE</div><h3>Chess overview</h3></div><ChartNoAxesCombined size={20}/></div>
              <div className="stats-grid">
                <div className="stat"><span>RATING</span><b>{user?.rating ?? '—'}</b><small>{user ? `Peak ${user.highestRating}` : 'Log in to view rating'}</small></div>
                <div className="stat"><span>GAMES PLAYED</span><b>{user ? (user.wins + user.losses + user.draws) : '—'}</b><small>{user ? `${user.wins} wins · ${user.losses} losses` : 'Account data unavailable'}</small></div>
                <div className="stat"><span>DIAMONDS</span><b>{user?.diamonds ?? '—'}</b><small>{user ? 'Account balance' : 'Log in to view balance'}</small></div>
              </div>
            </div>
            <div className="activity-panel">
              <div className="panel-heading"><div><div className="eyebrow">ACCOUNT</div><h3>{user ? 'Player account' : 'Get started'}</h3></div><Shield size={20}/></div>
              {user ? <><div className="account-line"><b>{user.username}</b><span>{user.role || (user.isAdmin ? 'ADMIN' : 'PLAYER')}</span></div><button onClick={logout}><LogOut size={18}/><span>Log out</span><ChevronRight size={16}/></button></> : <><p className="muted account-prompt">Sign in to load your rating, match history, and account information.</p><button onClick={() => { setAuthMode('login'); setAuthOpen(true) }}><LogIn size={18}/><span>Log in</span><ChevronRight size={16}/></button><button onClick={() => { setAuthMode('register'); setAuthOpen(true) }}><UserPlus size={18}/><span>Create account</span><ChevronRight size={16}/></button></>}
            </div>
          </section>

          <section className="data-panel" id="leaderboard">
            <div className="panel-heading"><div><div className="eyebrow">TOP PLAYERS</div><h3>Leaderboard</h3></div><Trophy size={20}/></div>
            {leaderboard.length ? <div className="data-table">{leaderboard.slice(0,8).map((player, i) => <div className="data-row" key={player.username}><b className="rank-number">{i+1}</b><span>{player.username}</span><strong>{player.rating} ELO</strong><small>{player.wins}W · {player.losses}L · {player.draws}D</small></div>)}</div> : <p className="muted">No leaderboard data available yet.</p>}
          </section>

          <section className="data-panel" id="history">
            <div className="panel-heading"><div><div className="eyebrow">YOUR RECENT GAMES</div><h3>Game history</h3></div><History size={20}/></div>
            {!user ? <p className="muted">Log in to view your match history.</p> : history.length ? <div className="data-table">{history.slice(0,8).map(game => <div className="data-row" key={game.id}><span>{game.white_name || 'White'} vs {game.black_name || 'Black'}</span><strong>{game.result}</strong><small>{game.mode}</small></div>)}</div> : <p className="muted">No completed games yet.</p>}
          </section>

             </>
           )}

          {notice && <div className="preview-notice" role="status">{notice}<button onClick={() => setNotice('')}>Dismiss</button></div>}
          <footer>CHESSMATE <span>•</span> THINK SMARTER. PLAY BETTER.</footer>
        </div>
      </main>

      {authOpen && <div className="auth-backdrop" onClick={() => setAuthOpen(false)}>
        <form className="auth-modal" onSubmit={authenticate} onClick={e => e.stopPropagation()}>
          <button type="button" className="auth-close" onClick={() => setAuthOpen(false)} aria-label="Close"><X size={19}/></button>
          <div className="brand-mark auth-mark"><Crown size={22}/></div>
          <div className="eyebrow">CHESSMATE ACCOUNT</div>
          <h2>{authMode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
          <p className="muted">{authMode === 'login' ? 'Log in to continue your chess journey.' : 'Choose a username and password to get started.'}</p>
          <label>Username<input autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} minLength={3} maxLength={18} required /></label>
          <label>Password<input type="password" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} minLength={authMode === 'login' ? 1 : 8} required /></label>
          <button className="play-button auth-submit" disabled={busy}>{busy ? 'Please wait…' : authMode === 'login' ? 'Log in' : 'Create account'}</button>
          <button type="button" className="auth-switch" onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}>{authMode === 'login' ? 'New to ChessMate? Create an account' : 'Already have an account? Log in'}</button>
        </form>
      </div>}
      {loadingData && <div className="loading-pill"><RefreshCw size={14}/> Syncing account data…</div>}
    </div>
  )
}

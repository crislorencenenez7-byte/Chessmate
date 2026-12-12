import { useEffect, useState } from 'react'
import {
  ChevronRight, ChartNoAxesCombined, Crown, Users, Cpu,
  LogIn, LogOut, Shield, Swords, Trophy, UserPlus,
  History, Diamond, Target, Sparkles, UserCircle
} from 'lucide-react'
import { api } from '../services/api.js'

const eloRank = rating => {
  const n = Number(rating) || 0
  return n >= 2600 ? 'Grandmaster' : n >= 2400 ? 'Master' :
    n >= 2000 ? 'Diamond' : n >= 1600 ? 'Platinum' :
    n >= 1200 ? 'Gold' : n >= 800 ? 'Silver' : 'Bronze'
}

const MODES = [
  { id:'ranked', title:'Ranked Match', desc:'Compete for rating and rank.', tag:'COMPETITIVE', icon:Trophy },
  { id:'friends', title:'Play with Friends', desc:'Create or join a private room.', tag:'SOCIAL', icon:Users },
  { id:'ai', title:'Play vs Computer', desc:'Train against Stockfish AI.', tag:'AI OPPONENT', icon:Cpu },
  { id:'local', title:'Two Players', desc:'Play together on one device.', tag:'LOCAL', icon:Swords },
  { id:'analysis', title:'Analysis Board', desc:'Study positions and moves.', tag:'IMPROVE', icon:ChartNoAxesCombined },
  { id:'leaderboard', title:'Leaderboard', desc:'See the top ChessMate players.', tag:'RANKINGS', icon:Target }
]

const dateText = value => {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date unavailable' :
    date.toLocaleDateString(undefined, { year:'numeric', month:'short', day:'numeric' })
}

export default function HomeDashboard({
  user, leaderboard = [], wallet, startGame, logout, openAuth, openSection
}) {
  const [player, setPlayer] = useState(null)
  const [profileLoading, setProfileLoading] = useState(false)

  useEffect(() => {
    let alive = true
    if (!user?.username) {
      setPlayer(null)
      return
    }

    setProfileLoading(true)
    api(`/players/${encodeURIComponent(user.username)}`, {}, '')
      .then(data => { if (alive) setPlayer(data.player || null) })
      .catch(() => { if (alive) setPlayer(null) })
      .finally(() => { if (alive) setProfileLoading(false) })

    return () => { alive = false }
  }, [user?.username])

  const totals = player?.totals
  const games = totals ? Number(totals.w || 0) + Number(totals.l || 0) + Number(totals.d || 0) :
    user ? Number(user.wins || 0) + Number(user.losses || 0) + Number(user.draws || 0) : null

  const latest = player?.recent?.[0]
  const opponent = latest
    ? latest.white === user?.username ? latest.black : latest.white
    : null

  const ratingChange = latest?.ratingChange
  const changeText = ratingChange == null ? 'Rating change unavailable' :
    `${Number(ratingChange) > 0 ? '+' : ''}${ratingChange} ELO`

  const openMode = id => {
    if (id === 'leaderboard') openSection?.('Leaderboard')
    else startGame(id)
  }

  return (
    <div className="dashboard royal-dashboard">
      <section className="welcome-row royal-welcome">
        <div>
          <div className="eyebrow">♢ THE NEXT MOVE STARTS HERE</div>
          <h1>Welcome{user ? `, ${user.username}` : ' to'} <span>ChessMate.</span></h1>
          <p>Your board. Your strategy. Your next victory.</p>
        </div>
        <div className="date-chip">● CHESS ARENA</div>
      </section>

      <section className="hero-panel royal-hero">
        <div className="hero-glow"/>
        <div className="hero-content">
          <div className="hero-kicker"><Crown size={16}/> CHESS BEYOND LIMITS</div>
          <h2>Every move<br/>has a <em>purpose.</em></h2>
          <p>Sharpen your strategy, challenge your limits,<br className="desktop-break"/> and make every game count.</p>
          <button className="play-button" onClick={() => startGame('ranked')}>
            <Swords size={17}/> Play Ranked <ChevronRight size={15}/>
          </button>
        </div>
        <div className="hero-art">
          <div className="orbit orbit-one"/>
          <div className="orbit orbit-two"/>
          <div className="hero-chess">♚</div>
          <div className="hero-glass-label">♟ STRATEGY IN MOTION</div>
        </div>
        <div className="hero-bottom">
          <span>PLAY · LEARN · COMPETE</span>
          <span>CHESSMATE ROYAL ARENA</span>
        </div>
        {user && <div className="royal-rank">
          <Crown size={17}/>
          <span>{eloRank(user.rating)}</span>
          <b>{user.rating ?? '—'} ELO</b>
        </div>}
      </section>

      <section className="section-heading royal-section-heading">
        <div>
          <div className="eyebrow">CHOOSE YOUR EXPERIENCE</div>
          <h2>Game Modes</h2>
        </div>
        <span className="section-note">SIX WAYS TO PLAY</span>
      </section>

      <section className="mode-grid royal-mode-grid">
        {MODES.map((mode, i) => (
          <button className="mode-card royal-mode-card" key={mode.id} onClick={() => openMode(mode.id)}>
            <div className="mode-top">
              <div className="mode-icon"><mode.icon size={21}/></div>
              <span className="mode-number">0{i + 1}</span>
            </div>
            <div className="mode-tag">{mode.tag}</div>
            <h3>{mode.title}</h3>
            <p>{mode.desc}</p>
            <div className="mode-footer">
              <span>{mode.id === 'leaderboard' ? 'View rankings' : 'Open game mode'}</span>
              <ChevronRight size={17}/>
            </div>
          </button>
        ))}
      </section>

      <section className="royal-deals">
        <div className="royal-deals-icon"><Diamond size={28}/></div>
        <div>
          <span>CHESSMATE COLLECTION</span>
          <h2>Exclusive Deals</h2>
          <p>Explore available boards, avatars and player cosmetics.</p>
        </div>
        <button onClick={() => openSection?.('Diamond Shop')}>
          Visit Diamond Shop <ChevronRight size={17}/>
        </button>
      </section>

      <section className="royal-lower-grid">
        <div className="stats-panel royal-stats">
          <div className="panel-heading">
            <div><div className="eyebrow">YOUR PERFORMANCE</div><h3>Your Stats</h3></div>
            <ChartNoAxesCombined size={21}/>
          </div>
          <div className="royal-stat-grid">
            <div className="royal-stat">
              <span>GAMES PLAYED</span>
              <b>{user ? (profileLoading ? '…' : games ?? '—') : '—'}</b>
              <small>Completed matches</small>
            </div>
            <div className="royal-stat">
              <span>WIN RATE</span>
              <b>{player?.winRate != null ? `${player.winRate}%` : '—'}</b>
              <small>{player ? 'Based on match records' : 'Player data unavailable'}</small>
            </div>
            <div className="royal-stat">
              <span>RATING</span>
              <b>{user?.rating ?? '—'}</b>
              <small>{user ? `${eloRank(user.rating)} rank` : 'Log in to view rating'}</small>
            </div>
          </div>
          {!user && <p className="royal-muted">Log in to view your personal statistics.</p>}
        </div>

        <div className="activity-panel royal-latest">
          <div className="panel-heading">
            <div><div className="eyebrow">RECENT ACTIVITY</div><h3>Latest Match</h3></div>
            <History size={21}/>
          </div>
          {latest ? (
            <div className="latest-match-content">
              <div className="latest-opponent">
                <div className="latest-opponent-avatar"><UserCircle size={23}/></div>
                <div><small>OPPONENT</small><b>{opponent || 'Unknown player'}</b></div>
              </div>
              <div className="latest-match-details">
                <span>RESULT</span><b>{latest.result || 'Result unavailable'}</b>
                <span>DATE</span><b>{dateText(latest.createdAt)}</b>
                <span>RATING CHANGE</span><b>{changeText}</b>
              </div>
            </div>
          ) : (
            <div className="royal-empty-match">
              <Swords size={27}/>
              <b>{user ? 'No recent match found' : 'Your matches will appear here'}</b>
              <span>{user ? 'Play a game to build your match history.' : 'Log in to see your latest match.'}</span>
            </div>
          )}
        </div>
      </section>

      <section className="data-panel royal-leaderboard" id="leaderboard">
        <div className="panel-heading">
          <div><div className="eyebrow">TOP PLAYERS</div><h3>Leaderboard</h3></div>
          <Trophy size={21}/>
        </div>
        {leaderboard.length ? (
          <div className="data-table">
            {leaderboard.slice(0, 5).map((p, i) => (
              <div className="data-row" key={p.username}>
                <b className="rank-number">{i + 1}</b>
                <span>{p.username}</span>
                <strong>{p.rating} ELO</strong>
                <small>{p.wins}W · {p.losses}L · {p.draws}D</small>
              </div>
            ))}
          </div>
        ) : <p className="muted">No leaderboard data available yet.</p>}
      </section>

      <section className="royal-account">
        <div>
          <div className="eyebrow">CHESSMATE ACCOUNT</div>
          <h3>{user ? `Signed in as ${user.username}` : 'Join the ChessMate Arena'}</h3>
          <p>{user ? 'Your account and player records are connected.' : 'Sign in to sync your rating, history and cosmetics.'}</p>
        </div>
        {user ? (
          <button onClick={logout}><LogOut size={17}/> Log out</button>
        ) : (
          <div>
            <button onClick={() => openAuth('login')}><LogIn size={17}/> Log in</button>
            <button onClick={() => openAuth('register')}><UserPlus size={17}/> Create account</button>
          </div>
        )}
      </section>
    </div>
  )
}

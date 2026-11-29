import { useEffect,useState } from 'react'
import { api,post } from '../services/api'
import { playAdminFinale } from '../components/effects/admin-royal-fx.js'
import './community.css'

export function CommunityPage({user,onNotice}){
 const [clan,setClan]=useState(null),[clanBoard,setClanBoard]=useState([]),[tournament,setTournament]=useState(null),[name,setName]=useState(''),[code,setCode]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const load=async()=>{try{const [mine,board,t]=await Promise.all([user?api('/clans/me'):Promise.resolve({clan:null}),api('/clans/leaderboard'),api('/tournament/entries')]);setClan(mine.clan);setClanBoard(board.clans||[]);setTournament(t)}catch(e){setError(e.message)}}
 useEffect(()=>{load()},[user])
 const action=async(path,body)=>{setBusy(true);setError('');try{await post(path,body);await load();onNotice?.('Community data updated.')}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <section className="community-page"><header><span className="eyebrow">CHESSMATE COMMUNITY</span><h1>Clans & Tournament</h1><p>Build a team, register your roster, and compete for the championship.</p></header>{error&&<div className="community-error">{error}</div>}<div className="community-grid"><article className="community-card"><h2>My Clan</h2>{clan?<><h3>{clan.name}</h3><p>Invite code: <b>{clan.inviteCode}</b></p><div className="clan-stats"><span>{clan.wins} Wins</span><span>{clan.losses} Losses</span><span>{clan.winRate}% Win rate</span></div><h4>Roster · {clan.members.length}/5</h4>{clan.members.map(m=><div className="community-row" key={m.username}><b>{m.username}</b><span>{m.rating} ELO</span></div>)}</>:<><p>You are not in a clan yet. Create one or join using an invite code.</p><label>Clan name<input value={name} onChange={e=>setName(e.target.value)} maxLength={24}/></label><button disabled={busy||!user} onClick={()=>action('/clans',{name})}>Create clan</button><label>Invite code<input value={code} onChange={e=>setCode(e.target.value)} maxLength={12}/></label><button disabled={busy||!user} onClick={()=>action('/clans/join',{code})}>Join clan</button>{!user&&<small>Log in to create or join a clan.</small>}</>}</article><article className="community-card"><h2>Clan Leaderboard</h2>{clanBoard.map((c,i)=><div className="community-row" key={c.id}><b>#{i+1} {c.name}</b><span>{c.wins}W · {c.losses}L · {c.win_rate}%</span></div>)}</article></div><article className="community-card tournament-card"><div className="tournament-heading"><div><span className="eyebrow">SIX-CLAN SINGLE ELIMINATION</span><h2>Clan Tournament</h2></div><button disabled={!user||busy||!clan} onClick={()=>action('/tournament/register',{})}>Register my clan</button></div><p>{tournament?.registeredCount||0}/6 clans registered · Clans need 3–5 players to qualify.</p>{tournament?.champion&&<h3>🏆 Champion: {tournament.champion}</h3>}<div className="tournament-entries">{(tournament?.entries||[]).map(e=><div key={e.id}><b>{e.name}</b><small>{e.roster?.map(p=>p.username).join(' · ')}</small></div>)}</div><div className="bracket-grid">{(tournament?.matches||[]).map(m=><div key={m.id}><small>{['','OPENING ROUND','SEMI-FINAL','CHAMPIONSHIP'][m.round]}</small><b>{m.clanA||'TBD'} vs {m.clanB||'TBD'}</b><span>{m.winner?`Winner: ${m.winner}`:m.status}</span>{m.boards?.map(b=><small key={b.rank}>{b.playerA} ({b.eloA}) vs {b.playerB} ({b.eloB})</small>)}</div>)}</div></article></section>
}

export function AdminPage({user,onNotice,onRefreshAccount}){
 const [message,setMessage]=useState(''),[announcement,setAnnouncement]=useState(null)
 const [startAt,setStartAt]=useState(''),[endAt,setEndAt]=useState(''),[eventStatus,setEventStatus]=useState('idle')
 const [brilliant,setBrilliant]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false),[version,setVersion]=useState(null)
 const [topups,setTopups]=useState([]),[tournament,setTournament]=useState({entries:[],matches:[]}),[rewardUser,setRewardUser]=useState(''),[rewardKey,setRewardKey]=useState('avatar_tournament_laurel')
 const [adminBoard,setAdminBoard]=useState(false)
 const localDateTime=value=>{if(!value)return '';const d=new Date(value);if(Number.isNaN(d.getTime()))return '';const offset=d.getTimezoneOffset();return new Date(d.getTime()-offset*60000).toISOString().slice(0,16)}
 const loadAdminData=async()=>{
  const [pending,bracket,ev,ann,wallet]=await Promise.all([api('/admin/economy/pending-topups'),api('/tournament/entries'),api('/event',{},''),api('/announcement',{},'').catch(e=>({announcement:null,announcementError:e.message})),api('/economy/me')])
  setTopups(pending.requests||[]);setTournament(bracket);setStartAt(localDateTime(ev.startAt));setEndAt(localDateTime(ev.endAt));setEventStatus(ev.status||'idle');setAnnouncement(ann.announcement||null);setAdminBoard(wallet.board==='board_admin_royal');if(ann.announcementError)setError(`Announcement service needs the latest API deployment: ${ann.announcementError}`)
 }
 useEffect(()=>{if(!user?.isAdmin)return;Promise.all([api('/admin/settings'),fetch(`${import.meta.env.BASE_URL}version.json`,{cache:'no-store'}).then(r=>r.ok?r.json():null),loadAdminData()]).then(([settings,v])=>{setBrilliant(settings.alwaysShowBrilliantMove===true);setVersion(v)}).catch(e=>setError(e.message))},[user])
 const act=async(path,body)=>{setBusy(true);setError('');try{await post(path,body);onNotice?.('Admin operation completed.');return true}catch(e){setError(e.message);return false}finally{setBusy(false)}}
 const refreshAdmin=async()=>{setBusy(true);setError('');try{await loadAdminData()}catch(e){setError(e.message)}finally{setBusy(false)}}
 const verifyTopup=async reference=>{if(!window.confirm(`Confirm that payment for ${reference} has been independently verified? This credits the requested Diamonds.`))return;if(await act('/admin/economy/verify-topup',{reference}))await refreshAdmin()}
 const submitResult=async(match,winnerClanId)=>{if(!winnerClanId)return;if(await act('/admin/tournament/result',{matchId:match.id,winnerClanId:Number(winnerClanId)}))await refreshAdmin()}
 const grantReward=async e=>{e.preventDefault();if(await act('/admin/tournament/reward',{username:rewardUser.trim(),key:rewardKey})){setRewardUser('');await refreshAdmin()}}
 const saveEvent=async()=>{
  if(!startAt||!endAt){setError('Set both event start and end dates.');return}
  const start=new Date(startAt),end=new Date(endAt)
  if(!Number.isFinite(start.getTime())||!Number.isFinite(end.getTime())||end<=start){setError('Event end must be later than event start.');return}
  if(await act('/admin/event',{action:'save',startAt:start.toISOString(),endAt:end.toISOString()}))await refreshAdmin()
 }
 const eventAction=async action=>{if(await act('/admin/event',{action}))await refreshAdmin()}
 const toggleBrilliant=async enabled=>{if(await act('/admin/settings/brilliant-move',{enabled}))setBrilliant(enabled)}
 const equipAdminBoard=async()=>{
  if(await act('/economy/equip',{key:'board_admin_royal'})){setAdminBoard(true);await onRefreshAccount?.();onNotice?.('Admin Royal Board equipped.')}
 }
 if(!user?.isAdmin)return <section className="community-page"><h1>Admin Dashboard</h1><p>Verified Admin access is required.</p></section>
 return <section className="community-page admin-page">
  <header className="admin-hero"><div><span className="eyebrow">CHESSMATE · CONTROL CENTER</span><h1>Admin Dashboard</h1><p>Manage announcements, event schedules, game settings and rewards.</p></div><div className="admin-identity"><span>SECURE SESSION</span><b>{user.role||'ADMIN'}</b><small>{user.username}</small></div></header>
  {error&&<div className="community-error" role="alert">{error}</div>}
  <div className="admin-overview">
   <div><span>RELEASE</span><b>v{version?.version||'—'}</b><small>Current build</small></div>
   <div><span>EVENT STATUS</span><b>{eventStatus==='running'?'RUNNING':eventStatus==='scheduled'?'SCHEDULED':eventStatus==='ended'?'ENDED':'OFF'}</b><small>Automatic start and end</small></div>
   <div><span>ANNOUNCEMENT</span><b>{announcement?.message?'PUBLISHED':'NONE'}</b><small>Persistent home banner</small></div>
  </div>
  <div className="admin-grid">
   <article className="admin-card admin-card-feature">
    <div className="admin-card-head"><span className="admin-icon">✦</span><div><span className="eyebrow">GLOBAL MESSAGE</span><h2>Announcement Center</h2></div></div>
    <textarea value={message} onChange={e=>setMessage(e.target.value)} maxLength={180} placeholder="Write an announcement for every player…" />
    <div className="admin-field-foot"><small>{message.length}/180 characters</small><button disabled={busy||!message.trim()} onClick={async()=>{setBusy(true);setError('');try{const result=await post('/admin/announcement',{message});setAnnouncement(result.announcement||null);setMessage('');onNotice?.('Announcement published.')}catch(e){setError(e.message)}finally{setBusy(false)}}}>Publish announcement ↗</button></div>
    {announcement?.message&&<div className="admin-current-announcement"><span>LIVE ANNOUNCEMENT</span><b>{announcement.message}</b><small>Posted by {announcement.username} · {announcement.role}</small></div>}
   </article>
   <article className="admin-card">
    <div className="admin-card-head"><span className="admin-icon">◷</span><div><span className="eyebrow">SCHEDULE CONTROL</span><h2>Event Start & End</h2></div></div>
    <p className="admin-description">Save the schedule first. The event stays OFF until you press Start. Press End to stop it immediately.</p>
    <label className="admin-label">EVENT START<input type="datetime-local" value={startAt} onChange={e=>setStartAt(e.target.value)}/></label>
    <label className="admin-label">EVENT END<input type="datetime-local" value={endAt} onChange={e=>setEndAt(e.target.value)}/></label>
    <button className="admin-primary" disabled={busy||!startAt||!endAt} onClick={saveEvent}>Save schedule</button><div className="admin-event-actions"><button className="admin-primary" disabled={busy||!endAt||eventStatus==='running'} onClick={()=>eventAction('start')}>▶ Start Event</button><button className="admin-danger" disabled={busy||eventStatus!=='running'} onClick={()=>eventAction('end')}>■ End Event</button></div><small className="admin-help">Times use your device's local timezone. Saving does not start the event.</small>
   </article>
   <article className="admin-card">
    <div className="admin-card-head"><span className="admin-icon">➤</span><div><span className="eyebrow">CHESS EXPERIENCE</span><h2>Game Settings</h2></div></div>
    <label className="admin-switch"><span><b>Always Show Brilliant Move</b><small>Show the suggested move direction arrow during supported games.</small></span><input type="checkbox" checked={brilliant} onChange={e=>toggleBrilliant(e.target.checked)}/></label>
   </article>
   <article className="admin-card">
    <div className="admin-card-head"><span className="admin-icon">♛</span><div><span className="eyebrow">ADMIN EXCLUSIVE</span><h2>Admin Royal Board</h2></div></div>
    <div className="admin-board-preview"><img src={`${import.meta.env.BASE_URL}themes/admin-royal-board.svg`} alt="Admin Royal Board"/></div>
    <p className="admin-description">Equip the gold-and-royal board on your account. This is restricted to verified Admin and Owner accounts.</p>
    <button className="admin-primary" disabled={busy||adminBoard} onClick={equipAdminBoard}>{adminBoard?'✓ Admin Board Equipped':'Equip Admin Royal Board'}</button>
    <button className="admin-secondary" disabled={busy} onClick={()=>playAdminFinale({glyph:'♛',checkmate:true,showHero:false,verdict:'ADMIN ROYAL',detail:'Finale preview',isValid:()=>true})}>Preview Royal Finale</button>
   </article>
   <article className="admin-card">
    <div className="admin-card-head"><span className="admin-icon">◇</span><div><span className="eyebrow">PLAYER SUPPORT</span><h2>Pending Diamond Top-ups</h2></div></div>
    <p className="admin-description">Only verify a payment after independently confirming receipt.</p><button className="admin-secondary" disabled={busy} onClick={refreshAdmin}>↻ Refresh requests</button>
    {topups.length?topups.map(t=><div className="admin-list-row" key={t.reference}><span><b>{t.username}</b><small>{t.reference} · ₱{t.php_amount} · {t.diamonds} Diamonds</small></span><button disabled={busy} onClick={()=>verifyTopup(t.reference)}>Verify paid</button></div>):<p className="admin-empty">No pending top-up requests.</p>}
   </article>
   <article className="admin-card admin-card-wide">
    <div className="admin-card-head"><span className="admin-icon">🏆</span><div><span className="eyebrow">COMPETITIVE OPERATIONS</span><h2>Tournament Results</h2></div></div>
    <p className="admin-description">Submit a verified clan match winner. The backend advances the bracket and grants champion rewards.</p>
    {(tournament.matches||[]).length?(tournament.matches||[]).map(m=><div className="admin-list-row" key={m.id}><span><b>{m.clanA||'TBD'} vs {m.clanB||'TBD'}</b><small>{m.status} · Round {m.round}</small></span>{m.status==='pending'&&m.clanA&&m.clanB?<select aria-label="Winning clan" defaultValue="" onChange={e=>submitResult(m,e.target.value)}><option value="" disabled>Select winner</option>{(tournament.entries||[]).filter(c=>c.id===m.a_id||c.id===m.b_id||c.name===m.clanA||c.name===m.clanB).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>:<b>{m.winner||'Waiting'}</b>}</div>):<p className="admin-empty">No tournament matches available.</p>}
   </article>
   <article className="admin-card">
    <div className="admin-card-head"><span className="admin-icon">✧</span><div><span className="eyebrow">PLAYER REWARDS</span><h2>Grant Tournament Cosmetic</h2></div></div>
    <form onSubmit={grantReward}><label className="admin-label">PLAYER USERNAME<input value={rewardUser} onChange={e=>setRewardUser(e.target.value)} required maxLength={18}/></label><label className="admin-label">REWARD<select value={rewardKey} onChange={e=>setRewardKey(e.target.value)}><option value="avatar_tournament_laurel">Tournament Laurel avatar</option><option value="board_tournament_slate">Slate Arena board</option></select></label><button className="admin-primary" disabled={busy||!rewardUser.trim()}>Grant reward</button></form>
   </article>
   <article className="admin-card">
    <div className="admin-card-head"><span className="admin-icon">↗</span><div><span className="eyebrow">RELEASE INFORMATION</span><h2>Version & Release</h2></div></div>
    <div className="admin-version"><span>Current version</span><b>{version?.version||'Not set'}</b></div><div className="admin-version"><span>Release note</span><b>{version?.message||'Full system upgrade'}</b></div>
    <small className="admin-help">Version metadata is updated with each project release.</small>
   </article>
  </div>
 </section>
}

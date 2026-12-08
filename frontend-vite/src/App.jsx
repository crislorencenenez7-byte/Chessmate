import { useCallback,useEffect,useRef,useState } from 'react'
import { io } from 'socket.io-client'
import { Crown,Film,Play,Pause,RotateCcw,Swords,Users,Cpu,ChartNoAxesCombined,Trophy,History,Bell,ChevronRight,Zap,Shield,Menu,X,LogIn,LogOut,UserPlus,RefreshCw,ShoppingBag,UserCircle,Castle,Diamond,BadgeCheck,HardDriveDownload } from 'lucide-react'
import ChessBoard from './components/board/ChessBoard.jsx'
import DiamondShop from './components/shop/DiamondShop.jsx'
import HomeDashboard from './pages/HomeDashboard.jsx'
import AdminRoyalAvatar from './components/admin/AdminRoyalAvatar.jsx'
import { AdminPage,CommunityPage } from './pages/CommunityAdmin.jsx'
import { api,post,readToken,saveToken } from './services/api.js'
import usePreferences from './hooks/usePreferences.js'
import FriendsPage from './pages/FriendsPage.jsx'
import FeedbackPage from './pages/FeedbackPage.jsx'
import SpectatePage from './pages/SpectatePage.jsx'
import SettingsPage from './pages/SettingsPage.jsx'
import AdminTools from './pages/AdminTools.jsx'
import UpdateCenter from './pages/UpdateCenter.jsx'
import ResourceCenter from './pages/ResourceCenter.jsx'
import { CATEGORY_LABEL,CATEGORY_CLOCK } from './utils/identity.js'
import './pages/features410.css'
import UpdateTimerBanner from './components/UpdateTimerBanner.jsx'
import './App.css'
import './components/effects/legacy-effects.css'

const API=window.CHESSMATE_API_URL||''
const announcementKey = a => String(a?.id ?? a?.announcement_id ?? a?.createdAt ?? a?.created_at ?? a?.publishedAt ?? a?.published_at ?? a?.timestamp ?? a?.message ?? '')
const readDismissedAnnouncement = key => { try { return !!key && localStorage.getItem(`cm_dismissed_announcement:${key}`) === '1' } catch { return false } }
function TacoRain(){useEffect(()=>{let timer=null;const play=()=>{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;try{const ctx=window.__cmTacoAudioContext||(window.__cmTacoAudioContext=new AC());if(ctx.state!=='running')return;[659.25,783.99,987.77,783.99].forEach((f,i)=>{const t=ctx.currentTime+i*.13,o=ctx.createOscillator(),g=ctx.createGain();o.type='triangle';o.frequency.setValueAtTime(f,t);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.075,t+.018);g.gain.exponentialRampToValueAtTime(.0001,t+.19);o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.2)})}catch{}};const unlock=()=>{const AC=window.AudioContext||window.webkitAudioContext;if(AC){const ctx=window.__cmTacoAudioContext||(window.__cmTacoAudioContext=new AC());ctx.resume().then(play).catch(()=>{})}if(!timer)timer=window.setInterval(play,1450)};window.addEventListener('pointerdown',unlock,{passive:true});return()=>{window.removeEventListener('pointerdown',unlock);if(timer)clearInterval(timer)}},[]);return <div className="taco-rain-layer" aria-hidden="true">{Array.from({length:24},(_,i)=><span key={i} style={{left:`${(i*37+11)%100}%`,animationDelay:`${(i%8)*-.8}s`,animationDuration:`${5+(i%5)}s`,fontSize:`${22+(i%4)*7}px`}}>🌮</span>)}</div>}

const MODES=[
 {id:'ranked',title:'Ranked Match',desc:'Challenge players near your rating',icon:Trophy,tag:'COMPETITIVE'},
 {id:'friends',title:'Play with Friends',desc:'Create or join a private room',icon:Users,tag:'SOCIAL'},
 {id:'ai',title:'Play vs Computer',desc:'Train against Stockfish-powered AI',icon:Cpu,tag:'AI OPPONENT'},
 {id:'local',title:'Two Players',desc:'Play on the same device',icon:Swords,tag:'LOCAL'},
 {id:'analysis',title:'Analysis Board',desc:'Explore positions and moves',icon:ChartNoAxesCombined,tag:'IMPROVE'},
]
const NAV=[['Overview',ChartNoAxesCombined],['Game Introduction',Film],['Friends',Users],['Spectate',Swords],['Feedback',Bell],['Updates',Zap],['Resources',HardDriveDownload],['Settings',Menu],['Leaderboard',Trophy],['Game History',History],['Diamond Shop',ShoppingBag],['Profile',UserCircle],['Clans & Tournament',Castle]]

export default function App(){
 const [active,setActive]=useState('Overview'),[menuOpen,setMenuOpen]=useState(false)
 const [user,setUser]=useState(null),[token,setToken]=useState(readToken),[authOpen,setAuthOpen]=useState(false),[authMode,setAuthMode]=useState('login')
 const [username,setUsername]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('')
 const [leaderboard,setLeaderboard]=useState([]),[history,setHistory]=useState([]),[loading,setLoading]=useState(false),[profile,setProfile]=useState(null)
 const [screen,setScreen]=useState('home'),[gameMode,setGameMode]=useState('local'),[online,setOnline]=useState(null)
 const [roomCode,setRoomCode]=useState(''),[createdCode,setCreatedCode]=useState(''),[queueStatus,setQueueStatus]=useState('')
 const [startupLoading,setStartupLoading]=useState(true)
 const [socketReady,setSocketReady]=useState(false),[wallet,setWallet]=useState(null),[eventActive,setEventActive]=useState(false),[eventInfo,setEventInfo]=useState(null),[announcement,setAnnouncement]=useState(null),[dismissedAnnouncementId,setDismissedAnnouncementId]=useState(''),[installPrompt,setInstallPrompt]=useState(null)
 const socketRef=useRef(null)
 const [introPlaying,setIntroPlaying]=useState(false)
 const [introSaveFailed,setIntroSaveFailed]=useState(false)
 const introVideoRef=useRef(null)
 const autoIntroVideoRef=useRef(null)
 const currentAnnouncementKey=announcementKey(announcement)
 const {prefs,setPref,status:prefsStatus,retry:retryPrefs}=usePreferences(user,token)
 const [invite,setInvite]=useState(null),[spectateCode,setSpectateCode]=useState('')
 const userRef=useRef(user)
 useEffect(()=>{userRef.current=user},[user])
 useEffect(()=>{
  if(user?.introSeen!==false)return
  const video=autoIntroVideoRef.current
  if(!video)return
  video.requestFullscreen?.().catch?.(()=>{})
  video.play().catch(()=>setNotice('Tap the video to start the introduction.'))
 },[user?.introSeen])

 const loadPublic=useCallback(async()=>{try{const d=await api('/leaderboard',{},'');setLeaderboard(d.players||[])}catch(e){setNotice(`Leaderboard: ${e.message}`)}},[])
 const loadAccount=useCallback(async t=>{if(!t){setUser(null);setHistory([]);setWallet(null);return}try{const [me,games,w]=await Promise.all([api('/me',{},t),api('/history',{},t),api('/economy/me',{},t)]);setUser(me.user);setHistory(games.matches||[]);setWallet(w)}catch(e){saveToken('');setToken('');setUser(null);setHistory([]);setNotice(e.message)}},[])
 useEffect(()=>{loadPublic()},[loadPublic]);useEffect(()=>{loadAccount(token)},[token,loadAccount])
 useEffect(()=>{const id=window.setTimeout(()=>setStartupLoading(false),850);return()=>window.clearTimeout(id)},[])
 useEffect(()=>{
  let alive=true
  const loadEvent=()=>api('/event',{},'').then(d=>{if(alive){setEventActive(d.active===true);setEventInfo(d)}}).catch(()=>{})
  loadEvent();const eventTimer=setInterval(loadEvent,15000)
  const loadAnnouncement=()=>api('/announcement',{},'').then(d=>{if(alive)setAnnouncement(d.announcement||null)}).catch(()=>{});loadAnnouncement();const announcementTimer=setInterval(loadAnnouncement,20000)
  const install=e=>{e.preventDefault();setInstallPrompt(e)}
  window.addEventListener('beforeinstallprompt',install)
  return()=>{alive=false;clearInterval(eventTimer);clearInterval(announcementTimer);window.removeEventListener('beforeinstallprompt',install)}
 },[])
 useEffect(()=>{if(!announcement?.message||!currentAnnouncementKey)return;const key=currentAnnouncementKey;if(readDismissedAnnouncement(key)){setDismissedAnnouncementId(key);return}setDismissedAnnouncementId('');const id=window.setTimeout(()=>{try{localStorage.setItem(`cm_dismissed_announcement:${key}`,'1')}catch{}setDismissedAnnouncementId(key)},7000);return()=>window.clearTimeout(id)},[currentAnnouncementKey,announcement?.message])
 useEffect(()=>{if(!token)return;const socket=io(API||undefined,{transports:['websocket','polling'],reconnection:true});socketRef.current=socket;socket.on('connect',()=>socket.emit('authenticate',token,res=>{if(res?.ok)setSocketReady(true);else setNotice(res?.error||'Socket authentication failed.')}));socket.on('disconnect',()=>setSocketReady(false));socket.on('connect_error',e=>setNotice(`Multiplayer connection: ${e.message}`));socket.on('opponent-left',()=>setNotice('Your opponent left the room.'));socket.on('notice',setNotice);socket.on('global-announcement',d=>{setAnnouncement(d);setNotice(`${d.username} · ${d.role}: ${d.message}`)});socket.on('event-state',d=>{setEventActive(d.active===true);setEventInfo(d)});socket.on('room-created',d=>{setCreatedCode(d.code);setQueueStatus(`Room ${d.code} created. Share the code with your friend.`)});const ready=d=>{setOnline({socket,code:d.code,color:d.players?.find(p=>p.username===userRef.current?.username)?.color||'white',players:d.players||[],boardTheme:d.boardTheme,category:d.category,clock:d.clock,timeControl:d.timeControl});setGameMode(d.ranked?'ranked':'friends');setScreen('game');setQueueStatus('')};socket.on('room-ready',ready);socket.on('ranked-matched',ready);socket.on('room-resume',d=>{setOnline({socket,code:d.code,color:d.color,players:d.players||[],boardTheme:d.boardTheme,category:d.category,clock:d.clock,timeControl:d.timeControl});setGameMode('friends');setScreen('game')});socket.on('queue-status',setQueueStatus);socket.on('friend-invite',setInvite);socket.on('payment-updated',d=>setNotice(`Payment ${d.reference} was ${d.status}.`));socket.on('account-updated',()=>api('/me',{},token).then(m=>setUser(m.user)).catch(()=>{}));return()=>{socket.disconnect();socketRef.current=null;setSocketReady(false)}},[token])
 const authenticate=async e=>{e.preventDefault();setBusy(true);setNotice('');try{const d=await post(`/${authMode==='login'?'login':'register'}`,{username:username.trim(),password},'');saveToken(d.token);setToken(d.token);setUser(d.user);setAuthOpen(false);setPassword('');setNotice(`Welcome, ${d.user.username}.`)}catch(e){setNotice(e.message)}finally{setBusy(false)}}
 const logout=()=>{socketRef.current?.disconnect();saveToken('');setToken('');setUser(null);setHistory([]);setWallet(null);setOnline(null);setScreen('home');setNotice('You have logged out.')}
 const refresh=async()=>{setLoading(true);await loadPublic();await loadAccount(token);setLoading(false);setNotice('ChessMate data refreshed.')}
 const go=name=>{setActive(name);setScreen('home');setMenuOpen(false);if(name==='Profile'&&user)api(`/profile/${encodeURIComponent(user.username)}`).then(d=>setProfile(d.profile)).catch(e=>setNotice(e.message))}
 const startGame=mode=>{if(mode==='spectate'){go('Spectate');return}if(mode==='friends'||mode==='ranked'){if(!user){setAuthOpen(true);setNotice('Log in to play online.');return}setGameMode(mode);setScreen('lobby');return}setGameMode(mode);setOnline(null);setScreen('game')}
 const createRoom=()=>{if(!socketRef.current||!socketReady){setNotice('Connecting to multiplayer server…');return}setCreatedCode('');socketRef.current.emit('create-room',{category:prefs.defaultCategory,allowSpectators:prefs.allowSpectators!==false})}
 const joinRoom=()=>{if(!socketRef.current||!socketReady){setNotice('Connecting to multiplayer server…');return}socketRef.current.emit('join-room',roomCode.trim().toUpperCase())}
 const rankedQueue=()=>{if(!socketRef.current||!socketReady){setNotice('Connecting to multiplayer server…');return}setQueueStatus('Searching for an opponent…');socketRef.current.emit('ranked-queue',{category:prefs.defaultCategory})}
 const cancelQueue=()=>{socketRef.current?.emit('cancel-queue');setQueueStatus('Search cancelled.')}
 const exitGame=()=>{if(online)online.socket.emit('leave-room',online.code);setOnline(null);setScreen('home');setActive('Overview')}

 const toggleIntroPlayback=()=>{
  const video=introVideoRef.current
  if(!video)return
  if(video.paused){
   video.play().catch(()=>setNotice('Unable to play the introduction video.'))
  }else video.pause()
 }
 const replayIntro=()=>{
  const video=introVideoRef.current
  if(!video)return
  video.currentTime=0
  video.play().catch(()=>setNotice('Unable to replay the introduction video.'))
 }

 if(startupLoading)return <div className="startup-screen"><div className="startup-emblem"><Crown size={42}/></div><b>CHESSMATE</b><span>THINK SMARTER. PLAY BETTER.</span><i/></div>
 return <div className="app-shell">
 {user?.introSeen===false&&<div style={{position:'fixed',inset:0,zIndex:99999,background:'#000',display:'flex',alignItems:'center',justifyContent:'center'}}>
  <video ref={autoIntroVideoRef} src={`${import.meta.env.BASE_URL}media/intro/ChessMate-Introduction-with-audio.mp4`} autoPlay playsInline preload="auto" onEnded={async()=>{
   try{
    await post('/intro/complete',{},token);
    setIntroSaveFailed(false);
    setUser(current=>current?{...current,introSeen:true}:current);
    setActive('Overview');setScreen('home');
    if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{});
   }catch(e){
    setIntroSaveFailed(true);
    setNotice('Could not save intro status: '+e.message);
   }
  }} style={{width:'100%',height:'100%',objectFit:'contain',aspectRatio:'16/9'}} />
  {introSaveFailed&&<button onClick={async()=>{
   try{
    await post('/intro/complete',{},token);
    setIntroSaveFailed(false);
    setUser(current=>current?{...current,introSeen:true}:current);
    setActive('Overview');setScreen('home');
    if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{});
   }catch(e){setNotice('Retry failed: '+e.message)}
  }} style={{position:'absolute',bottom:24,left:'50%',transform:'translateX(-50%)',padding:'12px 20px',zIndex:2}}>Retry and continue</button>}
 </div>}<aside className={`sidebar ${menuOpen?'sidebar-open':''}`}><div className="brand"><div className="brand-mark"><Crown size={23}/></div><span>Chess<b>Mate</b><small>PREMIUM CHESS</small></span><button className="mobile-close" onClick={()=>setMenuOpen(false)}><X/></button></div><div className="side-label">WORKSPACE</div><nav>{NAV.map(([label,Icon])=><button key={label} className={`nav-item ${active===label?'active':''}`} onClick={()=>go(label)}><Icon size={18}/><span>{label}</span>{active===label&&<i className="nav-indicator"/>}</button>)}</nav><div className="side-label tools-label">QUICK PLAY</div>{MODES.slice(0,3).map(m=><button className="nav-item" key={m.id} onClick={()=>startGame(m.id)}><m.icon size={18}/><span>{m.title}</span></button>)}{user?.isAdmin&&<button className="nav-item" onClick={()=>go('Admin Tools')}><Shield size={18}/><span>Admin Tools</span></button>}{user?.isAdmin&&<button className="nav-item" onClick={()=>go('Admin Dashboard')}><Shield size={18}/><span>Admin Dashboard</span></button>}<div className="sidebar-bottom"><div className="upgrade-card"><div className="upgrade-icon"><Zap size={19}/></div><b>ChessMate Collection</b><p>Unlock your signature board.</p><button onClick={()=>go('Diamond Shop')}>OPEN DIAMOND SHOP ↗</button></div><div className="profile-mini" data-pfx={(wallet?.board||user?.board)?.startsWith('board_')?(wallet?.board||user?.board).replace('board_',''):undefined}><div className="pf-fx">{Array.from({length:6},(_,i)=><i key={i} style={{'--x':`${12+i*14}%`,'--d':`${i*.37}s`,'--t':`${3.2+i*.22}s`,'--s':'.8'}}/>)}</div><div className={`avatar ${user?.isAdmin?'avatar-verified':''}`}>{user?.isAdmin?'♛':user?.username?.[0]?.toUpperCase()||'G'}</div><div className="profile-text"><b>{user?.username||'Guest Player'}</b><span>{user?`${user.rating} ELO`:'Not signed in'}</span></div>{user?<button className="mini-action" onClick={logout}><LogOut size={17}/></button>:<button className="mini-action" onClick={()=>setAuthOpen(true)}><LogIn size={17}/></button>}</div></div></aside>{menuOpen&&<div className="overlay" onClick={()=>setMenuOpen(false)}/>}<main className="main-content"><header className="topbar"><div className="top-left"><button className="menu-toggle" onClick={()=>setMenuOpen(true)}><Menu/></button><div className="breadcrumb">Workspace <ChevronRight size={14}/><b>{screen==='game'?'Game':screen==='lobby'?'Multiplayer Lobby':active}</b></div></div><div className="top-actions">{user&&<button className="diamond-top-button" onClick={()=>go('Diamond Shop')}><Diamond size={17}/><b>{wallet?.diamonds??user.diamonds??0}</b><span>SHOP</span></button>}<div className="online-status"><span/> {socketReady?'MULTIPLAYER READY':'API CONNECTED'}</div><button className="icon-button" onClick={refresh} title="Refresh"><RefreshCw size={18}/></button><button className="icon-button" onClick={()=>setNotice('No new notifications.')}><Bell size={19}/></button>{installPrompt&&<button className="auth-top-button" onClick={async()=>{await installPrompt.prompt();setInstallPrompt(null)}}>Install app</button>}{user?<button className="top-avatar" onClick={logout}>{user.username[0].toUpperCase()}</button>:<button className="auth-top-button" onClick={()=>setAuthOpen(true)}>Log in</button>}</div></header>
 <UpdateTimerBanner />
 {eventActive&&<div className="event-schedule-banner is-active"><span>🌮</span><div><b>LIVE EVENT · RAINING TACOS</b><p>The event was started by an Admin.</p><small>Live until an Admin ends it.</small></div></div>}
 {announcement?.message&&currentAnnouncementKey!==dismissedAnnouncementId&&!readDismissedAnnouncement(currentAnnouncementKey)&&<div className="global-announcement-banner"><div className="announcement-profile-ring"><div className="announcement-profile">{({avatar_knight:'♞',avatar_crown:'♛',avatar_dragon:'🐉',avatar_phoenix:'🔥',avatar_tournament_laurel:'🏅'})[announcement.avatar]||((announcement.role||'').toUpperCase()==='OWNER'?'♛':(announcement.username||'A').slice(0,1).toUpperCase())}</div></div><div className="announcement-content"><div className="announcement-author"><b className="announcement-name">{announcement.username||'ChessMate Admin'}</b><BadgeCheck size={18} aria-label="Verified"/><span className="announcement-role">{announcement.role||'ADMIN'}</span></div><p>{announcement.message}</p></div></div>}
 {screen==='home'&&active==='Game Introduction'&&<section className="page-panel introduction-panel">
  <span className="eyebrow">WELCOME TO CHESSMATE</span>
  <h1>Game Introduction</h1>
  <p>Watch the ChessMate introduction video.</p>
  <video
   ref={introVideoRef}
   className="introduction-video"
   src={`${import.meta.env.BASE_URL}media/intro/ChessMate-Introduction-with-audio.mp4`}
   controls
   playsInline
   preload="metadata"
   onPlay={()=>setIntroPlaying(true)}
   onPause={()=>setIntroPlaying(false)}
   onEnded={()=>setIntroPlaying(false)}
  />
  <div className="intro-controls">
   <button className="play-button" onClick={toggleIntroPlayback}>
    {introPlaying?<Pause size={17}/>:<Play size={17}/>}
    {introPlaying?'Pause':'Play'}
   </button>
   <button className="subtle-button" onClick={replayIntro}>
    <RotateCcw size={17}/> Replay
   </button>
  </div>
  <button className="subtle-button" onClick={()=>go('Overview')}>← Back to ChessMate</button>
 </section>}
 {screen==='game'&&<ChessBoard key={online?.code||gameMode} prefs={prefs} setPref={setPref} mode={gameMode} user={user} onExit={exitGame} initialTheme={online?.boardTheme||wallet?.board||user?.board||'classic'} online={online} alwaysShowBrilliantMove={Boolean(user?.isAdmin && prefs.brilliantMoveEnabled)} availableBoards={wallet?.owned||[]} />}
 {screen==='lobby'&&<section className="lobby-page"><span className="eyebrow">MULTIPLAYER ARENA</span><h1>{gameMode==='ranked'?'Ranked Matchmaking':'Play with Friends'}</h1><p>Secure server-authoritative games. Log in to create or join a room.</p><div className="lobby-cats" role="radiogroup" aria-label="Game mode">{Object.keys(CATEGORY_LABEL).map(c=><button key={c} role="radio" aria-checked={prefs.defaultCategory===c} className={prefs.defaultCategory===c?'on':''} onClick={()=>setPref('defaultCategory',c)}>{CATEGORY_LABEL[c]} · {CATEGORY_CLOCK[c]}</button>)}</div>{gameMode==='friends'?<div className="lobby-cards"><article><h2>Create private room</h2><p>Generate a room code and share it with your opponent.</p><button className="play-button" onClick={createRoom}>Create room</button>{createdCode&&<div className="room-code">{createdCode}<button onClick={()=>navigator.clipboard?.writeText(createdCode)}>Copy</button></div>}</article><article><h2>Join a room</h2><p>Enter the room code shared by your friend.</p><input value={roomCode} onChange={e=>setRoomCode(e.target.value.toUpperCase())} placeholder="ROOM CODE" maxLength={8}/><button className="play-button" onClick={joinRoom}>Join room</button></article></div>:<article className="ranked-card"><Trophy size={36}/><h2>Find a ranked opponent</h2><p>Players are matched within the server's rating range.</p><button className="play-button" onClick={rankedQueue}>Find match</button><button className="subtle-button" onClick={cancelQueue}>Cancel search</button></article>}{queueStatus&&<p className="lobby-status">{queueStatus}</p>}<button className="subtle-button" onClick={()=>setScreen('home')}>← Back to ChessMate</button></section>}
 {screen==='home'&&active==='Overview'&&<HomeDashboard user={user} leaderboard={leaderboard} wallet={wallet} startGame={startGame} logout={logout} openAuth={mode=>{setAuthMode(mode);setAuthOpen(true)}}/>}
 {eventActive&&screen==='home'&&active==='Overview'&&<TacoRain/>}
 {screen==='home'&&active==='Leaderboard'&&<section className="page-panel"><h1>Leaderboard</h1><div className="data-table">{leaderboard.map((p,i)=><div className="data-row" key={p.username}><b className="rank-number">{i+1}</b><span>{p.username}</span><strong>{p.rating} ELO</strong><small>{p.wins}W · {p.losses}L · {p.draws}D</small></div>)}</div></section>}
 {screen==='home'&&active==='Game History'&&<section className="page-panel"><h1>Match History</h1>{user?history.length?<div className="data-table">{history.map(g=><div className="data-row" key={g.id}><span>{g.white_name||'White'} vs {g.black_name||'Black'}</span><strong>{g.result}</strong><small>{g.mode}</small></div>)}</div>:<p>No completed games yet.</p>:<p>Log in to view your match history.</p>}</section>}
 {screen==='home'&&active==='Friends'&&<FriendsPage user={user} socket={socketReady?socketRef.current:null} prefs={prefs} onNotice={setNotice} onWatch={()=>{setSpectateCode('');go('Spectate')}}/>}
  {screen==='home'&&active==='Spectate'&&<SpectatePage user={user} socket={socketReady?socketRef.current:null} socketReady={socketReady} onNotice={setNotice} initialCode={spectateCode}/>}
  {screen==='home'&&active==='Feedback'&&<FeedbackPage user={user} socket={socketReady?socketRef.current:null} onNotice={setNotice}/>}
  {screen==='home'&&active==='Updates'&&<UpdateCenter/>}
  {screen==='home'&&active==='Resources'&&<ResourceCenter onNotice={setNotice} />}
  {screen==='home'&&active==='Settings'&&<SettingsPage user={user} prefs={prefs} setPref={setPref} status={prefsStatus} retry={retryPrefs}/>}
  {screen==='home'&&active==='Admin Tools'&&<AdminTools user={user} onNotice={setNotice}/>}
  {invite&&Date.now()<invite.expiresAt&&screen!=='game'&&<div className="modal-backdrop"><div className="modal invite-modal"><h3>{invite.from} invited you to play</h3><p>{CATEGORY_LABEL[invite.category]} · {CATEGORY_CLOCK[invite.category]} · unrated friendly</p><div className="f-actions"><button className="primary" onClick={()=>{socketRef.current?.emit('join-room',invite.code);setInvite(null)}}>Accept</button><button className="ghost" onClick={()=>setInvite(null)}>Decline</button></div></div></div>}
  {screen==='home'&&active==='Diamond Shop'&&<DiamondShop user={user} onNotice={setNotice} onWallet={setWallet} socket={socketRef.current}/>}
 {screen==='home'&&active==='Clans & Tournament'&&<CommunityPage user={user} onNotice={setNotice}/>}
 {screen==='home'&&active==='Profile'&&<section className="page-panel profile-page"><h1>Player Profile</h1>{user?<><div className="profile-identity">{user.isAdmin?<AdminRoyalAvatar glyph={user.username?.[0]?.toUpperCase()||'♛'} size={104}/>:<div className="profile-large">{({avatar_knight:'♞',avatar_crown:'♛',avatar_dragon:'🐉',avatar_phoenix:'🔥',avatar_tournament_laurel:'🏅'})[wallet?.avatar||user.avatar]||user.username?.[0]?.toUpperCase()}</div>}<div><h2 className={user.isAdmin?'verified-player-name':''}>{user.username} {user.isAdmin&&<BadgeCheck size={19} className="profile-verified-check"/>} {user.role&&<small>{user.role}</small>}</h2><p>{profile?.rating??user.rating} ELO · {user.wins} Wins · {user.losses} Losses · {user.draws} Draws</p></div></div><p>Diamonds: 💎 {wallet?.diamonds??user.diamonds??0}</p><p>Equipped board: <b>{(wallet?.board||profile?.board_key||user.board||'classic').replace('board_','').toUpperCase()}</b></p><button className="play-button" onClick={()=>go('Diamond Shop')}>Manage cosmetics</button></>:<button onClick={()=>setAuthOpen(true)}>Log in to view profile</button>}</section>}
 {screen==='home'&&active==='Admin Dashboard'&&<AdminPage user={user} prefs={prefs} setPref={setPref} onNotice={setNotice} onRefreshAccount={()=>loadAccount(token)}/>}
 {notice&&<div className="preview-notice" role="status">{notice}<button onClick={()=>setNotice('')}>Dismiss</button></div>}<footer>CHESSMATE <span>•</span> THINK SMARTER. PLAY BETTER.</footer></main>
 {authOpen&&<div className="auth-backdrop" onClick={()=>setAuthOpen(false)}><form className="auth-modal" onSubmit={authenticate} onClick={e=>e.stopPropagation()}><button type="button" className="auth-close" onClick={()=>setAuthOpen(false)}><X size={19}/></button><div className="brand-mark auth-mark"><Crown size={22}/></div><div className="eyebrow">CHESSMATE ACCOUNT</div><h2>{authMode==='login'?'Welcome back':'Create your account'}</h2><p className="muted">{authMode==='login'?'Log in to continue your chess journey.':'Choose a username and password to get started.'}</p><label>Username<input autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} minLength={3} maxLength={18} required/></label><label>Password<input type="password" autoComplete={authMode==='login'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)} minLength={authMode==='login'?1:8} required/></label><button className="play-button auth-submit" disabled={busy}>{busy?'Please wait…':authMode==='login'?'Log in':'Create account'}</button><button type="button" className="auth-switch" onClick={()=>setAuthMode(authMode==='login'?'register':'login')}>{authMode==='login'?'New to ChessMate? Create an account':'Already have an account? Log in'}</button></form></div>}{loading&&<div className="loading-pill"><RefreshCw size={14}/> Syncing account data…</div>}</div>
}

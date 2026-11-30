import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from '../../vendor/chess.js'
import { Engine } from '../../engine/stockfish.js'
import { classifyMove, CLASSES, whiteScore } from '../../engine/classify.js'
import { checkmateBurst, lightningStrike, resolveFx } from '../effects/legacy-themes.js'
import { playThemeMate } from '../effects/legacy-mate-fx.js'
import { playAdminFinale } from '../effects/admin-royal-fx.js'
import PlayerPanel from './PlayerPanel.jsx'
import { CATEGORY_LABEL } from '../../utils/identity.js'
import './chess-board.css'

const FILES = 'abcdefgh'
const BOOK_LINES = [['e4','e5','Nf3','Nc6','Bb5'],['e4','c5','Nf3','d6'],['d4','d5','c4','e6'],['d4','Nf6','c4','g6'],['e4','e6','d4','d5'],['e4','c6','d4','d5'],['Nf3','d5','g3','c5']]
function isBookPosition(history){return history.length>0&&history.length<=5&&BOOK_LINES.some(line=>history.every((san,i)=>line[i]===san))}

function squareCenter(square, orientation) {
  const file = FILES.indexOf(square[0])
  const rank = Number(square[1]) - 1
  const x = orientation === 'w' ? file : 7 - file
  const y = orientation === 'w' ? 7 - rank : rank
  return { x: (x + 0.5) * 12.5, y: (y + 0.5) * 12.5 }
}
const BOT_PROFILES = [
  { id:'beginner', name:'Beginner', rating:'800', level:0, avatar:'beginner' },
  { id:'club', name:'Club Player', rating:'1600', level:2, avatar:'club' },
  { id:'fischer', name:'Bobby Fischer', rating:'2800+', level:4, avatar:'fischer' },
  { id:'master', name:'Grandmaster', rating:'2400+', level:3, avatar:'master' },
  { id:'mittens', name:'Mittens', rating:'2200+', level:3, avatar:'mittens' },
  { id:'stockfish', name:'Stockfish 19 Lite', rating:'3000+', level:4, avatar:'stockfish' },
]

export default function ChessBoard({ mode='local', user, onExit, initialTheme='classic', online=null, alwaysShowBrilliantMove=false, prefs=null, setPref=null }) {
  const [game, setGame] = useState(() => new Chess())
  const [fen, setFen] = useState(() => game.fen())
  const [selected, setSelected] = useState('')
  const [targets, setTargets] = useState([])
  const [lastMove, setLastMove] = useState(null)
  const [history, setHistory] = useState([])
  const [orientation, setOrientation] = useState('w')
  const [theme, setTheme] = useState(()=>initialTheme || 'classic')
  const [moveBadge,setMoveBadge] = useState(null)
  const [aiReady,setAiReady]=useState(mode!=='ai')
  const [bot, setBot] = useState(()=>BOT_PROFILES.find(b=>b.id===prefs?.botId)||BOT_PROFILES[4])
  const [level, setLevel] = useState(()=>Number.isInteger(prefs?.aiLevel)?prefs.aiLevel:3)
  const [engineState, setEngineState] = useState('idle')
  const [thinking, setThinking] = useState(false)
  const [premove, setPremove] = useState(()=>prefs?.premove===true)
  const [premoveDraft,setPremoveDraft]=useState(null)
  const [analysisLines,setAnalysisLines]=useState([])
  const [reviewResults,setReviewResults]=useState([])
  const [reviewBusy,setReviewBusy]=useState(false)
  const [coachVoice,setCoachVoice]=useState(()=>prefs?.coachVoice===true)
  const [adminHint,setAdminHint]=useState(null)
  const [result, setResult] = useState(null)
  const [finaleReady,setFinaleReady]=useState(false)
  const [sound, setSound] = useState(()=>prefs?.sound!==false)
  const [clockSnap,setClockSnap]=useState(null),[postGame,setPostGame]=useState(null),[,setTick]=useState(0)
  const [promotion, setPromotion] = useState(null)
  const [evalText, setEvalText] = useState('0.0')
  const [evalPercent,setEvalPercent]=useState(50)
  const boardRef = useRef(null)
  const engineRef = useRef(null)
  const finaleRef = useRef('')
  const fx = resolveFx(theme)
  const isAi = mode === 'ai'
    const showEvaluation = true
  const isOver = game.isGameOver()

  // ---- Live match identity panels (4.1.0) -------------------------------------------------------
  // Online: identities + role + category rating come from the server's own account records.
  // Computer: the opponent is labelled as a computer and shows the profile's defined rating.
  const category = online?.category || prefs?.defaultCategory || 'rapid'
  const myRating = user?.ratings?.[category] ?? (category === 'rapid' ? user?.rating : undefined)
  const identities = useMemo(() => {
    if (mode === 'analysis') return null
    if (online?.players?.length) {
      const own = online.players.find(p => p.username === user?.username)
      const make = p => ({ ...p, isYou: !!own && p.username === own.username })
      const w = online.players.find(p => p.color === 'white'), b = online.players.find(p => p.color === 'black')
      return { white: w && make(w), black: b && make(b) }
    }
    const me = { username: user?.username || 'Guest', role: user ? (user.role || 'PLAYER') : 'GUEST', avatar: user?.avatar, rating: user ? myRating : undefined, category, isYou: true }
    if (isAi) return { white: { ...me, color: 'white' }, black: { username: bot.name, role: 'COMPUTER', botAvatar: bot.avatar, rating: bot.rating, ratingLabel: 'Engine', color: 'black', subtitle: 'Computer opponent' } }
    return { white: { ...me, color: 'white', subtitle: 'Player 1' }, black: { username: 'Player 2', role: 'GUEST', color: 'black', subtitle: 'Same device' } }
  }, [mode, online?.players, user?.username, user?.role, user?.avatar, myRating, category, isAi, bot])
  const clockFor = color => {
    if (!clockSnap) return null
    const { snap, at, frozen } = clockSnap
    let v = snap[color]
    if (!frozen && snap.running && snap.turn === color) v = Math.max(0, v - (Date.now() - at))
    return v
  }
  useEffect(() => { if (online?.clock) setClockSnap({ snap: online.clock, at: Date.now() }); setPostGame(null) }, [online?.code])
  useEffect(() => {
    if (!clockSnap || clockSnap.frozen) return undefined
    const id = setInterval(() => setTick(n => n + 1), 250)
    return () => clearInterval(id)
  }, [clockSnap])
  const persistReady = useRef(false)
  useEffect(() => {
    if (!persistReady.current) { persistReady.current = true; return }
    if (!setPref) return
    setPref('botId', bot.id); setPref('aiLevel', level); setPref('premove', premove); setPref('coachVoice', coachVoice); setPref('sound', sound)
  }, [bot, level, premove, coachVoice, sound])
  const bottomColor = orientation === 'w' ? 'white' : 'black'
  const panelFor = (color, position) => {
    const id = identities?.[color]
    if (!id) return null
    const activeTurn = !result && !isOver && (online ? clockSnap?.snap?.turn === color && !clockSnap?.frozen : (game.turn() === color[0]))
    return <PlayerPanel key={`${position}-${color}`} identity={id} position={position} isYou={id.isYou === true && !!online} clockMs={online ? clockFor(color) : null}
      active={activeTurn} online={online ? id.online : null}
      change={postGame && !postGame.unrated ? postGame.changes?.[color] : null}
      finalRating={postGame && !postGame.unrated ? postGame.after?.[color] : null} />
  }

  useEffect(()=>{setTheme(initialTheme || 'classic')},[initialTheme])

  useEffect(()=>{if(online?.color)setOrientation(online.color==='black'?'b':'w')},[online?.color])

  const squares = useMemo(() => {
    const rows = orientation === 'w' ? [...Array(8).keys()].reverse() : [...Array(8).keys()]
    const cols = orientation === 'w' ? [...Array(8).keys()] : [...Array(8).keys()].reverse()
    return rows.flatMap(row => cols.map(col => {
      const square = `${FILES[col]}${row+1}`
      return { square, piece: game.get(square), row, col }
    }))
  }, [fen, orientation, game])

  useEffect(() => {
    const engine = new Engine()
    engine.onState = setEngineState
    engineRef.current = engine
    engine.init().catch(() => setEngineState('failed'))
    return () => { engine.worker?.terminate(); engineRef.current = null }
  }, [])

  useEffect(() => {
    if (!isAi || isOver || game.turn() === 'w' || !engineRef.current?.ready) return
    let cancelled = false
    setThinking(true)
    engineRef.current.playMove(game.fen(), level).then(uci => {
      if (cancelled || !uci) return
      const next = new Chess(game.fen())
      const move = next.move({ from:uci.slice(0,2), to:uci.slice(2,4), promotion:uci[4] || 'q' })
      if (move) commit(next, move)
    }).catch(() => {}).finally(() => { if (!cancelled) setThinking(false) })
    return () => { cancelled = true }
  }, [fen, isAi, isOver, level, engineState])

  useEffect(()=>()=>{engineRef.current?.worker?.terminate();engineRef.current=null},[])

  const ensureEngine=async()=>{
    if(!engineRef.current){const engine=new Engine();engine.onState=setEngineState;engineRef.current=engine}
    if(!engineRef.current.ready) await engineRef.current.init()
    return engineRef.current
  }

  const runGameReview=async()=>{
    if(!history.length){setReviewResults([]);return}
    setReviewBusy(true);setReviewResults([])
    try{
      const engine=await ensureEngine();const cursor=new Chess();const rows=[];let previous=null
      for(let i=0;i<history.length;i++){
        const old=history[i],beforeFen=cursor.fen();const move=cursor.move({from:old.from,to:old.to,promotion:old.promotion||'q'});if(!move)continue
        const afterFen=cursor.fen();const terminal=cursor.isCheckmate()?'mate':cursor.isDraw()?'draw':null
        const before=await engine.analyze(beforeFen,{depth:10,multipv:2,movetime:550})
        const after=terminal?{lines:[]}:await engine.analyze(afterFen,{depth:10,multipv:2,movetime:550})
        const classification=classifyMove({before,after,move,fenBefore:beforeFen,prev:previous,terminal})
        rows.push({ply:i+1,san:move.san,color:move.color,key:classification?.key||'good',label:CLASSES[classification?.key||'good']?.label||'Good',glyph:CLASSES[classification?.key||'good']?.glyph||'•'})
        previous=move
        setReviewResults([...rows])
      }
      if(coachVoice&&'speechSynthesis'in window){const last=rows.filter(r=>r.color==='w').at(-1);if(last){const u=new SpeechSynthesisUtterance(`${last.label} move.`);u.lang='en-US';window.speechSynthesis.speak(u)}}
    }catch(e){setAdminHint(`Review unavailable: ${e.message}`)}finally{setReviewBusy(false)}
  }

  useEffect(()=>{
    if(!isAi||(!user?.isAdmin&&!alwaysShowBrilliantMove)||!engineRef.current?.ready||isOver)return
    let cancelled=false
    engineRef.current.analyze(fen,{depth:14,multipv:5,movetime:1100}).then(analysis=>{
      if(cancelled)return
      let brilliant=null,great=null,best=null,fallback=null
      for(const line of analysis.lines||[]){if(!line.move||line.move.length<4)continue;const from=line.move.slice(0,2),to=line.move.slice(2,4),promotion=line.move[4];try{const position=new Chess(fen);const move=position.move({from,to,promotion});if(!move)continue;const result=classifyMove({before:analysis,after:null,move,fenBefore:fen,prev:null,terminal:null});const item={from,to,result};if(!fallback)fallback=item;if(result?.key==='brilliant'&&!brilliant)brilliant=item;if(result?.key==='great'&&!great)great=item;if(result?.key==='best'&&!best)best=item}catch{}}
      setAdminHint(brilliant||great||best||fallback)
    }).catch(()=>{})
    return()=>{cancelled=true}
  },[fen,isAi,isOver,user?.isAdmin,alwaysShowBrilliantMove,engineState])

  useEffect(()=>{
    if(!showEvaluation || !engineRef.current?.ready || isOver) return
    let cancelled=false
    engineRef.current.analyze(fen,{depth:12,multipv:3,movetime:1000}).then(data=>{
      if(cancelled)return
      setAnalysisLines(data.lines||[])
      const best=data.lines?.[0]
      if(best){setEvalText(best.mate!==null?`M${best.mate}`:`${(best.cp/100).toFixed(1)}`);const ws=whiteScore(data);if(ws)setEvalPercent(ws.mate!==null?(ws.mate>0?100:0):Math.max(0,Math.min(100,50+ws.cp/40)))}
    }).catch(()=>{})
    return ()=>{cancelled=true}
  },[fen,showEvaluation,isOver,engineState])

  function commit(nextGame, move, remote=false) {
    const beforeFen = game.fen()
    const nextFen = nextGame.fen()
    setMoveBadge(null)
    ensureEngine().then(async engine => {
      try {
        const [before,after] = await Promise.all([engine.analyze(beforeFen,{depth:10,multipv:3,movetime:650}),engine.analyze(nextFen,{depth:10,multipv:3,movetime:650})])
        const classification = isBookPosition(nextGame.history())?{key:'book'}:classifyMove({before,after,move,fenBefore:beforeFen,prev:history.at(-1)||null,terminal:nextGame.isCheckmate()?'mate':nextGame.isDraw()?'draw':null})
        if (classification) setMoveBadge({square:move.to,key:classification.key,label:CLASSES[classification.key]?.label||'Good',glyph:CLASSES[classification.key]?.glyph||'•'})
      } catch {}
    }).catch(()=>{})
    setGame(nextGame); setFen(nextFen); setLastMove({ from:move.from, to:move.to })
    setHistory(nextGame.history({ verbose:true }))
    setSelected(''); setTargets([]); setPromotion(null)
    if (online && !remote) online.socket.emit('room-move',{code:online.code,move:{from:move.from,to:move.to,promotion:move.promotion}})
    if (nextGame.isCheckmate()) setResult({ title:'CHECKMATE', detail:`${nextGame.turn() === 'w' ? 'Black' : 'White'} wins`, reason:'checkmate' })
    else if (nextGame.isDraw()) setResult({ title:'DRAW', detail:'The game ended in a draw.', reason:'draw' })
    else if (nextGame.isCheck()) {
      const king = nextGame.board().flat().find(p => p?.type === 'k' && p.color === nextGame.turn())
      if (king) {
        const sq = nextGame.board().flatMap((rank,r)=>rank.map((p,c)=>p?.type==='k'&&p.color===nextGame.turn()?`${FILES[c]}${8-r}`:null)).find(Boolean)
        const el = sq && boardRef.current?.querySelector(`[data-square="${sq}"]`)
        if (fx === 'sapphire' && el) lightningStrike(el)
      }
    }
  }

  function doMove(from, to, promote='q') {
    const next = new Chess(game.fen())
    let move
    try { move = next.move({ from, to, promotion:promote }) } catch { move = null }
    if (!move) return false
    commit(next, move)
    return true
  }

  function chooseSquare(square) {
    if (isOver || thinking || promotion) return
    const myColor=online?.color==='black'?'b':'w'
    const canMove=!online || game.turn()===myColor
    const piece = game.get(square)
    if(!canMove && premove && piece?.color===myColor){const parts=game.fen().split(' ');parts[1]=myColor;const temp=new Chess(parts.join(' '));setSelected(square);setTargets(temp.moves({square,verbose:true}).map(m=>m.to));return}
    if(!canMove && premove && selected && targets.includes(square)){setPremoveDraft({from:selected,to:square});setSelected('');setTargets([]);return}
    if(!canMove)return
    if (selected && targets.includes(square)) {
      if(online && game.turn()!==(online.color==='white'?'w':'b') && premove){setPremoveDraft({from:selected,to:square});setSelected('');setTargets([]);return}
      const options = game.moves({ square:selected, verbose:true }).filter(m => m.to === square)
      if (options.some(m => m.flags.includes('p'))) { setPromotion({ from:selected, to:square }); return }
      doMove(selected, square); return
    }
    if (piece && piece.color === game.turn() && (!isAi || piece.color === 'w')) {
      setSelected(square)
      setTargets(game.moves({ square, verbose:true }).map(m => m.to))
    } else { setSelected(''); setTargets([]) }
  }

  useEffect(() => {
    if (!online?.socket) return undefined
    const applyRemote = move => {
      if(move?.clock)setClockSnap({snap:move.clock,at:Date.now()})
      const next = new Chess(game.fen())
      try { const made=next.move({from:move.from,to:move.to,promotion:move.promotion||'q'}); if(made) { commit(next,made,true); if(premoveDraft) { const queued=next.move({from:premoveDraft.from,to:premoveDraft.to,promotion:'q'}); if(queued) commit(next,queued,false); setPremoveDraft(null) } } } catch { setPremoveDraft(null) }
    }
    const sync = payload => {
      if (payload?.code !== online.code) return
      if(payload.clock)setClockSnap({snap:payload.clock,at:Date.now()})
      const next = new Chess()
      try { (payload.moves||[]).forEach(m=>next.move({from:m.from,to:m.to,promotion:m.promotion||'q'})); setGame(next);setFen(next.fen());setHistory(next.history({verbose:true}));setLastMove(payload.moves?.length?payload.moves[payload.moves.length-1]:null);setSelected('');setTargets([]) } catch {}
    }
    const finish = data => { if(data?.code===online.code){setPostGame(data.rated?{changes:data.changes,after:data.ratings?.after}:{unrated:true});setClockSnap(c=>c?{...c,frozen:true}:c)} if(data?.code===online.code) setResult({title:data.reason==='checkmate'?'CHECKMATE':data.result==='draw'?'DRAW':'GAME OVER',detail:`${data.result} · ${data.reason}`,reason:data.reason}) }
    const onClock=c=>setClockSnap({snap:c,at:Date.now()});online.socket.on('clock-sync',onClock);online.socket.on('opponent-move',applyRemote);online.socket.on('move-rejected',sync);online.socket.on('game-over',finish)
    return ()=>{online.socket.off('clock-sync',onClock);online.socket.off('opponent-move',applyRemote);online.socket.off('move-rejected',sync);online.socket.off('game-over',finish)}
  },[online,fen,premoveDraft])

  useEffect(() => {
    if (result?.reason !== 'checkmate' || finaleRef.current === fen) return
    finaleRef.current = fen
    const board = boardRef.current
    const kingSquare = game.board().flatMap((rank,r)=>rank.map((p,c)=>p?.type==='k'&&p.color===game.turn()?`${FILES[c]}${8-r}`:null)).find(Boolean)
    const kingEl = kingSquare && board?.querySelector(`[data-square="${kingSquare}"]`)
    setFinaleReady(false)
    if (board) checkmateBurst(board, fx || 'rosewood', kingEl)
    if (fx === 'sapphire' && kingEl) lightningStrike(kingEl)
    if (fx === 'admin') playAdminFinale({glyph:'♛',boardEl:board,kingEl,checkmate:true,showHero:false,verdict:'CHECKMATE',detail:'The King has fallen',isValid:()=>true}).then(()=>setFinaleReady(true))
    else if (['obsidian','aurora','forest','rosewood'].includes(fx)) { playThemeMate(fx); window.setTimeout(()=>setFinaleReady(true),2450) }
    else window.setTimeout(()=>setFinaleReady(true),1300)
  }, [result, fen, fx, game])

  function reset() {
    const fresh = new Chess()
    engineRef.current?.cancelQueued?.()
    setGame(fresh); setFen(fresh.fen()); setHistory([]); setLastMove(null); setResult(null)
    setSelected(''); setTargets([]); setThinking(false); setPromotion(null); setPremoveDraft(null);setAnalysisLines([]);setEvalText('0.0');setEvalPercent(50);setReviewResults([]);setAdminHint(null);finaleRef.current='';setFinaleReady(false)
  }

  const arrowFrom = isAi && (user?.isAdmin||alwaysShowBrilliantMove) && adminHint?.from
    ? squareCenter(adminHint.from, orientation) : null
  const arrowTo = isAi && (user?.isAdmin||alwaysShowBrilliantMove) && adminHint?.to
    ? squareCenter(adminHint.to, orientation) : null

  if (isAi && !aiReady) {
    return <section className="native-game ai-setup"><header className="game-topline"><button className="subtle-button" onClick={onExit}>← Back</button><div><span className="eyebrow">CHESSMATE ARENA</span><h1>VS Computer Setup</h1></div></header><div className="ai-setup-panel"><div className="ai-setup-heading"><span className="eyebrow">01 · CHOOSE YOUR OPPONENT</span><h2>Select your rival</h2><p>Pick an opponent and strength before the match begins.</p></div><div className="bot-choice-grid">{BOT_PROFILES.map(profile=><button type="button" key={profile.id} className={`bot-choice ${bot.id===profile.id?'selected':''}`} onClick={()=>{setBot(profile);setLevel(profile.level)}}><span className="bot-avatar">{({beginner:'♟',club:'♞',fischer:'♛',master:'♚',mittens:'🐈',stockfish:'⚙'})[profile.id]}</span><b>{profile.name}</b><small>{profile.rating} ELO</small><i>{bot.id===profile.id?'SELECTED':'SELECT'}</i></button>)}</div><label className="ai-level-label">ENGINE STRENGTH <strong>{['Beginner','Easy','Club','Master','Expert'][Math.max(0,Math.min(4,level))]}</strong><input type="range" min="0" max="4" value={level} onChange={e=>setLevel(Number(e.target.value))}/></label><button className="ai-start-button" onClick={()=>{reset();setAiReady(true)}}>♟ START MATCH</button></div></section>
  }

  return <section className={`native-game theme-${fx || 'classic'}`}>
    <header className="game-topline"><button className="subtle-button" onClick={onExit}>← Back</button><div><span className="eyebrow">CHESSMATE ARENA</span><h1>{mode === 'ai' ? 'Play vs Computer' : mode === 'analysis' ? 'Analysis Board' : mode === 'local' ? 'Two Players' : mode==='ranked'?'Ranked Match':'Play with Friends'}</h1></div><button className="subtle-button" onClick={()=>setOrientation(o=>o==='w'?'b':'w')}>⇅ Flip board</button></header>
    <span id="home-sound-toggle" aria-pressed={sound} hidden/>
    <div className="game-layout">
      <div className="board-column">
        <div className="identity-stack identity-top">{panelFor(bottomColor==='white'?'black':'white','top')}</div>
        <div className={`board-stage ${showEvaluation ? 'has-evaluation' : ''}`}>
          {showEvaluation && <aside className={`eval-rail eval-${theme.replace('board_','')}`} aria-label={`Position evaluation ${evalText}`}>
            <span className="eval-rail-label">BLACK</span>
            <div className="eval-rail-track">
              <span style={{height:`${evalPercent}%`}} />
            </div>
            <strong>{evalText}</strong>
            <span className="eval-rail-label">WHITE</span>
          </aside>}
          <div className="board-frame" ref={boardRef}>
          {['obsidian','aurora','forest'].includes(fx)&&<div className={`theme-particles ${fx}`} aria-hidden="true">{Array.from({length:18},(_,i)=><i key={i} style={{'--x':`${(i*41+7)%100}%`,'--delay':`${(i%9)*-.6}s`,'--duration':`${5+(i%5)}s`}}>{fx==='obsidian'?(i%3?'✦':'✧'):fx==='aurora'?(i%2?'❄':'✧'):(i%2?'🍃':'✦')}</i>)}</div>}
          <div className="board-coordinates top">{[...(orientation==='w'?FILES:[...FILES].reverse())].map(x=><span key={x}>{x}</span>)}</div>
          <div id="board" className="chess-board" role="grid" aria-label="Chess board" style={theme==='board_admin_royal'?{backgroundImage:`url(${import.meta.env.BASE_URL}themes/board-admin.svg)`,backgroundSize:'100% 100%'}:undefined}>
            {squares.map(({square,piece,row,col}) => {
              const light=(row+col)%2===1
              const isLast=lastMove&&(lastMove.from===square||lastMove.to===square)
              const checked=piece?.type==='k'&&piece.color===game.turn()&&game.isCheck()
              return <button key={square} data-square={square} role="gridcell" aria-label={`${square}${piece?` ${piece.color==='w'?'White':'Black'} ${piece.type}`:''}`} onClick={()=>chooseSquare(square)} draggable={!!piece} onDragStart={e=>{if(piece){e.dataTransfer.setData('text/plain',square);setSelected(square);setTargets(game.moves({square,verbose:true}).map(m=>m.to))}}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();chooseSquare(square)}} style={theme==='board_sapphire'?{backgroundImage:`url(${import.meta.env.BASE_URL}themes/board-sapphire.webp)`,backgroundSize:'800% 800%',backgroundPosition:`${(col/7)*100}% ${(orientation==='w'?(7-row):row)/7*100}%`}:theme==='board_obsidian'?{backgroundImage:`url(${import.meta.env.BASE_URL}themes/board-obsidian.webp)`,backgroundSize:'800% 800%',backgroundPosition:`${(col/7)*100}% ${(orientation==='w'?(7-row):row)/7*100}%`}:theme==='board_aurora'?{backgroundImage:`url(${import.meta.env.BASE_URL}themes/board-aurora.webp)`,backgroundSize:'800% 800%',backgroundPosition:`${(col/7)*100}% ${(orientation==='w'?(7-row):row)/7*100}%`}:theme==='board_forest'?{backgroundImage:`url(${import.meta.env.BASE_URL}themes/board-forest.webp)`,backgroundSize:'800% 800%',backgroundPosition:`${(col/7)*100}% ${(orientation==='w'?(7-row):row)/7*100}%`}:undefined} className={`square ${light?'light':'dark'} ${selected===square?'selected':''} ${targets.includes(square)?'target':''} ${isLast?'last-move':''} ${lastMove?.to===square?'move-impact':''} ${checked?'in-check':''}`}>
                {piece?.type==='k' && theme==='board_sapphire' && <i className={`king-ring ${piece.color==='w'?'kc-w':'kc-b'} ${result?.reason==='checkmate'?'kc-mated':''}`} aria-hidden="true"/>}{piece && <img draggable="false" className={`chess-piece ${lastMove?.to===square?'last-piece':''}`}  src={`${import.meta.env.BASE_URL}pieces/${piece.color}${piece.type.toUpperCase()}.svg`} alt={`${piece.color==='w'?'White':'Black'} ${piece.type}`} />}{moveBadge?.square===square&&<span className={`move-quality move-quality-${moveBadge.key}`} title={moveBadge.label}>{moveBadge.label}</span>}
                {col===0&&<span className="rank-label">{square[1]}</span>}{row===(orientation==='w'?0:7)&&<span className="file-label">{square[0]}</span>}
              </button>
            })}
            {arrowFrom && arrowTo && <svg className="brilliant-move-arrow" viewBox="0 0 100 100" preserveAspectRatio="none" aria-label={`Suggested move ${adminHint.from} to ${adminHint.to}`}>
              <defs>
                <marker id="brilliant-arrow-head" markerWidth="3.2" markerHeight="3.2" refX="2.8" refY="1.6" orient="auto" markerUnits="userSpaceOnUse">
                  <path d="M0 0 L3.2 1.6 L0 3.2 Z" />
                </marker>
              </defs>
              <path d={`M ${arrowFrom.x} ${arrowFrom.y} L ${arrowTo.x} ${arrowTo.y}`} />
            </svg>}
          </div>
          <div className="board-coordinates bottom">{[...(orientation==='w'?FILES:[...FILES].reverse())].map(x=><span key={x}>{x}</span>)}</div>
          {result && (result.reason!=='checkmate'||finaleReady) && <div className={`checkmate-overlay ${fx || 'classic'}`}><div className="finale-sparkles">{Array.from({length:26},(_,i)=><i key={i} style={{'--i':i}}>{['✦','✧','♛','❖','❄'][i%5]}</i>)}</div><div className="finale-content"><span>CHESSMATE ARENA</span><strong>{result.title}</strong><p>{result.detail}</p><button onClick={reset}>Play again</button></div></div>}
        </div>
        </div>
        <div className="identity-stack identity-bottom">{panelFor(bottomColor,'bottom')}</div>
      </div>
    </div>
    {promotion&&<div className="promotion-backdrop"><div className="promotion-panel"><h3>Promote pawn</h3>{['q','r','b','n'].map(p=><button key={p} onClick={()=>doMove(promotion.from,promotion.to,p)}>{p.toUpperCase()}</button>)}</div></div>}
    {thinking&&<div className="thinking-pill">Stockfish is calculating…</div>}
  </section>
}

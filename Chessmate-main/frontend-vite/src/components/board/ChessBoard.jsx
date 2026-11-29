import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from '../../vendor/chess.js'
import { Engine } from '../../engine/stockfish.js'
import { classifyMove, CLASSES, whiteScore } from '../../engine/classify.js'
import { checkmateBurst, lightningStrike, resolveFx } from '../effects/legacy-themes.js'
import { playThemeMate } from '../effects/legacy-mate-fx.js'
import { playAdminFinale } from '../effects/admin-royal-fx.js'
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

export default function ChessBoard({ mode='local', user, onExit, initialTheme='classic', online=null, alwaysShowBrilliantMove=false }) {
  const [game, setGame] = useState(() => new Chess())
  const [finishedPlayers, setFinishedPlayers] = useState(null)
  const [spectatorCount,setSpectatorCount]=useState(online?.spectatorCount||0)
  const [spectatorList,setSpectatorList]=useState(online?.spectators||[])
  const [spectatorChat,setSpectatorChat]=useState([])
  const [chatMessage,setChatMessage]=useState('')
  const [fen, setFen] = useState(() => game.fen())
  const [selected, setSelected] = useState('')
  const [targets, setTargets] = useState([])
  const [lastMove, setLastMove] = useState(null)
  const [history, setHistory] = useState([])
  const [orientation, setOrientation] = useState('w')
  const [theme, setTheme] = useState(()=>initialTheme || 'classic')
  const [moveBadge,setMoveBadge] = useState(null)
  const [aiReady,setAiReady]=useState(mode!=='ai')
  const [bot, setBot] = useState(BOT_PROFILES[4])
  const [level, setLevel] = useState(3)
  const [engineState, setEngineState] = useState('idle')
  const [thinking, setThinking] = useState(false)
  const [premove, setPremove] = useState(false)
  const [premoveDraft,setPremoveDraft]=useState(null)
  const [analysisLines,setAnalysisLines]=useState([])
  const [reviewResults,setReviewResults]=useState([])
  const [reviewBusy,setReviewBusy]=useState(false)
  const [coachVoice,setCoachVoice]=useState(false)
  const [adminHint,setAdminHint]=useState(null)
  const [result, setResult] = useState(null)
  const [finaleReady,setFinaleReady]=useState(false)
  const [sound, setSound] = useState(true)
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

  useEffect(()=>{setTheme(initialTheme || 'classic')},[initialTheme])

  useEffect(()=>{if(online?.color)setOrientation(online.color==='black'?'b':'w')},[online?.color])
  useEffect(()=>{if(!online?.spectator||!online.moves)return;const next=new Chess();try{online.moves.forEach(m=>next.move({from:m.from,to:m.to,promotion:m.promotion||'q'}));setGame(next);setFen(next.fen());setHistory(next.history({verbose:true}));setLastMove(online.moves.at(-1)||null)}catch{}},[online?.spectator,online?.code])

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
    if(online?.spectator)return false
    const next = new Chess(game.fen())
    let move
    try { move = next.move({ from, to, promotion:promote }) } catch { move = null }
    if (!move) return false
    commit(next, move)
    return true
  }

  function chooseSquare(square) {
    if (online?.spectator) return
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
      const next = new Chess(game.fen())
      try { const made=next.move({from:move.from,to:move.to,promotion:move.promotion||'q'}); if(made) { commit(next,made,true); if(premoveDraft) { const queued=next.move({from:premoveDraft.from,to:premoveDraft.to,promotion:'q'}); if(queued) commit(next,queued,false); setPremoveDraft(null) } } } catch { setPremoveDraft(null) }
    }
    const sync = payload => {
      if (payload?.code !== online.code) return
      const next = new Chess()
      try { (payload.moves||[]).forEach(m=>next.move({from:m.from,to:m.to,promotion:m.promotion||'q'})); setGame(next);setFen(next.fen());setHistory(next.history({verbose:true}));setLastMove(payload.moves?.length?payload.moves[payload.moves.length-1]:null);setSelected('');setTargets([]) } catch {}
    }
    const finish = data => { if(data?.code===online.code) { setFinishedPlayers({white:data.white,black:data.black,changes:data.changes,ranked:data.ranked}); setResult({title:data.reason==='checkmate'?'CHECKMATE':data.result==='draw'?'DRAW':'GAME OVER',detail:`${data.result} · ${data.reason}`,reason:data.reason}) } }
    const count=d=>{setSpectatorCount(d?.count||0);setSpectatorList(d?.spectators||[])};const chat=d=>setSpectatorChat(rows=>[...rows.slice(-39),d])
    online.socket.on('opponent-move',applyRemote);online.socket.on('move-rejected',sync);online.socket.on('game-over',finish);online.socket.on('spectator-count',count);online.socket.on('spectator-chat',chat)
    return ()=>{online.socket.off('opponent-move',applyRemote);online.socket.off('move-rejected',sync);online.socket.off('game-over',finish);online.socket.off('spectator-count',count);online.socket.off('spectator-chat',chat)}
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
    setGame(fresh); setFen(fresh.fen()); setHistory([]); setLastMove(null); setResult(null); setFinishedPlayers(null)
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
    <header className="game-topline"><button className="subtle-button" onClick={onExit}>← Back</button><div><span className="eyebrow">CHESSMATE ARENA</span><h1>{mode === 'ai' ? 'Play vs Computer' : mode === 'analysis' ? 'Analysis Board' : mode === 'local' ? 'Two Players' : mode==='ranked'?'Ranked Match':mode==='spectator'?'Spectating Live Match':'Play with Friends'}</h1></div><button className="subtle-button" onClick={()=>setOrientation(o=>o==='w'?'b':'w')}>⇅ Flip board</button></header>
    <span id="home-sound-toggle" aria-pressed={sound} hidden/>
    <div className="game-layout">
      <div className="board-column">
        {online?.spectator&&<div className="spectator-status"><b>LIVE SPECTATING</b><span>{spectatorCount} spectator{spectatorCount===1?'':'s'}{spectatorList.length?` · ${spectatorList.map(x=>x.username).join(', ')}`:''}</span></div>}
        {(() => {
          const onlinePlayers = finishedPlayers ? [finishedPlayers.white, finishedPlayers.black].filter(Boolean).map((p,i)=>({...p,color:i===0?'white':'black',ratingChange:finishedPlayers.changes?.[i===0?'white':'black']})) : (online?.players || [])
          const findOnline = color => onlinePlayers.find(p=>p.color===color)
          const localSelf = {id:user?.id,username:user?.username||'Player 1',rating:user?.rating,ratings:user?.ratings,role:user?.role||'PLAYER',avatar:user?.avatar||'avatar_knight',color:'white',isAdmin:user?.isAdmin}
          const botPlayer = {username:bot.name,rating:bot.rating,role:'COMPUTER',avatar:bot.avatar,color:'black',computer:true}
          const players = online ? {white:findOnline('white'),black:findOnline('black')} : isAi ? {white:localSelf,black:botPlayer} : {white:localSelf,black:{username:'Local Player 2',role:'PLAYER',avatar:'avatar_knight',color:'black'}}
          const topColor = orientation==='w'?'black':'white'
          const bottomColor = orientation==='w'?'white':'black'
          const PlayerPanel = ({player}) => {
            if(!player) return <div className="match-identity-panel identity-waiting"><span className="player-avatar">♟</span><div><b>Waiting for opponent</b><small>Player details appear when the match starts</small></div></div>
            const ratingMode = online?.ratingMode || 'rapid'
            const rating = player.ratings?.[ratingMode] ?? player.rating
            const role = player.role || (player.isAdmin ? 'ADMIN' : 'PLAYER')
            const icon = player.computer ? (player.avatar==='stockfish'?'⚙':'♟') : ({avatar_knight:'♞',avatar_crown:'♛',avatar_dragon:'🐉',avatar_phoenix:'🔥',avatar_tournament_laurel:'🏅',beginner:'♟',club:'♞',fischer:'♛',master:'♚',mittens:'🐈',stockfish:'⚙'})[player.avatar] || player.username?.[0]?.toUpperCase() || '♟'
            return <div className={`match-identity-panel ${player.color==='white'?'identity-white':'identity-black'}`}>
              <div className="player-avatar">{player.avatar?.startsWith('http')?<img src={player.avatar} alt=""/>:icon}</div>
              <div className="match-identity-main"><b>{player.username||'Player'}</b><small>{player.computer?`Computer · ${player.rating} ELO`:rating==null?'Local player · unrated':`${Number(rating).toLocaleString()} ELO · ${ratingMode.toUpperCase()}`}</small></div>
              <span className={`role-badge role-${String(role).toLowerCase()}`}>{role==='OWNER'?'OWNER':role==='ADMIN'?'ADMIN':role==='COMPUTER'?'COMPUTER':'PLAYER'}</span>
              <span className="color-badge">{player.color==='white'?'WHITE':'BLACK'}</span>
              {player.ratingChange!==undefined&&player.ratingChange!==null&&<strong className={`rating-change ${player.ratingChange>=0?'positive':'negative'}`}>{player.ratingChange>=0?'+':''}{player.ratingChange}</strong>}
            </div>
          }
          return <>
            <PlayerPanel player={players[topColor]}/>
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
            <PlayerPanel player={players[bottomColor]}/>
          </>
        })()}
      </div>
    </div>
    {online?.spectator&&<section className="spectator-chat"><h3>Spectator Chat · {spectatorCount} watching</h3><div className="spectator-chat-log">{spectatorChat.map((m,i)=><p key={`${m.createdAt}-${i}`}><b>{m.username}:</b> {m.message}</p>)}</div><form onSubmit={e=>{e.preventDefault();const message=chatMessage.trim();if(message){online.socket.emit('spectator-chat',{code:online.code,message});setChatMessage('')}}}><input value={chatMessage} onChange={e=>setChatMessage(e.target.value)} maxLength={240} placeholder="Message spectators…"/><button disabled={!chatMessage.trim()}>Send</button></form></section>}
    {promotion&&<div className="promotion-backdrop"><div className="promotion-panel"><h3>Promote pawn</h3>{['q','r','b','n'].map(p=><button key={p} onClick={()=>doMove(promotion.from,promotion.to,p)}>{p.toUpperCase()}</button>)}</div></div>}
    {thinking&&<div className="thinking-pill">Stockfish is calculating…</div>}
  </section>
}

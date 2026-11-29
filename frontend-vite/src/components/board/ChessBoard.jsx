import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from '../../vendor/chess.js'
import { Engine, LEVELS } from '../../engine/stockfish.js'
import { classifyMove, CLASSES, whiteScore } from '../../engine/classify.js'
import { checkmateBurst, lightningStrike, resolveFx } from '../effects/legacy-themes.js'
import { playThemeMate } from '../effects/legacy-mate-fx.js'
import { playAdminFinale } from '../effects/admin-royal-fx.js'
import './chess-board.css'

const FILES = 'abcdefgh'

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

export default function ChessBoard({ mode='local', user, onExit, initialTheme='classic', online=null }) {
  const [game, setGame] = useState(() => new Chess())
  const [fen, setFen] = useState(() => game.fen())
  const [selected, setSelected] = useState('')
  const [targets, setTargets] = useState([])
  const [lastMove, setLastMove] = useState(null)
  const [history, setHistory] = useState([])
  const [orientation, setOrientation] = useState('w')
  const [theme, setTheme] = useState(()=>mode==='ai'&&user?.isAdmin?'board_admin_royal':initialTheme)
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
  const isAnalysis = mode === 'analysis'
  const isOver = game.isGameOver()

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
    if (!isAi && !isAnalysis) return undefined
    const engine = new Engine()
    engine.onState = setEngineState
    engineRef.current = engine
    engine.init().catch(() => setEngineState('failed'))
    return () => { engine.worker?.terminate(); engineRef.current = null }
  }, [isAi,isAnalysis])

  useEffect(() => {
    if (!isAi || isOver || game.turn() === 'w' || !engineRef.current?.ready) return
    let cancelled = false
    setThinking(true)
    engineRef.current.playMove(game.fen(), level).then(uci => {
      if (cancelled || !uci) return
      const move = game.move({ from:uci.slice(0,2), to:uci.slice(2,4), promotion:uci[4] || 'q' })
      if (move) commit(game, move)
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
    if(!isAi||!user?.isAdmin||!engineRef.current?.ready||isOver)return
    let cancelled=false
    engineRef.current.analyze(fen,{depth:14,multipv:5,movetime:1100}).then(analysis=>{
      if(cancelled)return
      let brilliant=null,great=null,best=null,fallback=null
      for(const line of analysis.lines||[]){if(!line.move||line.move.length<4)continue;const from=line.move.slice(0,2),to=line.move.slice(2,4),promotion=line.move[4];try{const position=new Chess(fen);const move=position.move({from,to,promotion});if(!move)continue;const result=classifyMove({before:analysis,after:null,move,fenBefore:fen,prev:null,terminal:null});const item={from,to,result};if(!fallback)fallback=item;if(result?.key==='brilliant'&&!brilliant)brilliant=item;if(result?.key==='great'&&!great)great=item;if(result?.key==='best'&&!best)best=item}catch{}}
      setAdminHint(brilliant||great||best||fallback)
    }).catch(()=>{})
    return()=>{cancelled=true}
  },[fen,isAi,isOver,user?.isAdmin,engineState])

  useEffect(()=>{
    if(!isAnalysis || !engineRef.current?.ready || isOver) return
    let cancelled=false
    engineRef.current.analyze(fen,{depth:12,multipv:3,movetime:1000}).then(data=>{
      if(cancelled)return
      setAnalysisLines(data.lines||[])
      const best=data.lines?.[0]
      if(best){setEvalText(best.mate!==null?`M${best.mate}`:`${(best.cp/100).toFixed(1)}`);const ws=whiteScore(data);if(ws)setEvalPercent(ws.mate!==null?(ws.mate>0?100:0):Math.max(0,Math.min(100,50+ws.cp/40)))}
    }).catch(()=>{})
    return ()=>{cancelled=true}
  },[fen,isAnalysis,isOver,engineState])

  function commit(nextGame, move, remote=false) {
    const nextFen = nextGame.fen()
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
      const next = new Chess(game.fen())
      try { const made=next.move({from:move.from,to:move.to,promotion:move.promotion||'q'}); if(made) { commit(next,made,true); if(premoveDraft) { const queued=next.move({from:premoveDraft.from,to:premoveDraft.to,promotion:'q'}); if(queued) commit(next,queued,false); setPremoveDraft(null) } } } catch { setPremoveDraft(null) }
    }
    const sync = payload => {
      if (payload?.code !== online.code) return
      const next = new Chess()
      try { (payload.moves||[]).forEach(m=>next.move({from:m.from,to:m.to,promotion:m.promotion||'q'})); setGame(next);setFen(next.fen());setHistory(next.history({verbose:true}));setLastMove(payload.moves?.length?payload.moves[payload.moves.length-1]:null);setSelected('');setTargets([]) } catch {}
    }
    const finish = data => { if(data?.code===online.code) setResult({title:data.reason==='checkmate'?'CHECKMATE':data.result==='draw'?'DRAW':'GAME OVER',detail:`${data.result} · ${data.reason}`,reason:data.reason}) }
    online.socket.on('opponent-move',applyRemote);online.socket.on('move-rejected',sync);online.socket.on('game-over',finish)
    return ()=>{online.socket.off('opponent-move',applyRemote);online.socket.off('move-rejected',sync);online.socket.off('game-over',finish)}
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

  const arrowFrom = isAi && user?.isAdmin && adminHint?.from
    ? squareCenter(adminHint.from, orientation) : null
  const arrowTo = isAi && user?.isAdmin && adminHint?.to
    ? squareCenter(adminHint.to, orientation) : null

  return <section className={`native-game theme-${fx || 'classic'}`}>
    <header className="game-topline"><button className="subtle-button" onClick={onExit}>← Back</button><div><span className="eyebrow">CHESSMATE ARENA</span><h1>{mode === 'ai' ? 'Play vs Computer' : mode === 'analysis' ? 'Analysis Board' : mode === 'local' ? 'Two Players' : mode==='ranked'?'Ranked Match':'Play with Friends'}</h1></div><button className="subtle-button" onClick={()=>setOrientation(o=>o==='w'?'b':'w')}>⇅ Flip board</button></header>
    <span id="home-sound-toggle" aria-pressed={sound} hidden/>
    <div className="game-layout">
      <div className="board-column">
        <div className="player-strip"><div className="player-avatar">{isAi ? <img src={`${import.meta.env.BASE_URL}avatars/${bot.avatar}.svg`} /> : '♚'}</div><div><b>{isAi ? bot.name : online ? (online.players?.find(p=>p.color===(orientation==='w'?'black':'white'))?.username || (orientation==='w'?'Black Player':'White Player')) : (orientation==='w'?'Black Player':'White Player')}</b><small>{isAi ? `${bot.rating} rating · ${engineState==='ready'?'ENGINE READY':engineState.toUpperCase()}` : 'Opponent seat'}</small></div><span className="turn-pill">{game.turn()==='b'?'BLACK TO MOVE':'WHITE TO MOVE'}</span></div>
        <div className={`board-stage ${isAnalysis ? 'has-evaluation' : ''}`}>
          {isAnalysis && <aside className={`eval-rail eval-${theme.replace('board_','')}`} aria-label={`Position evaluation ${evalText}`}>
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
          <div id="board" className="chess-board" role="grid" aria-label="Chess board">
            {squares.map(({square,piece,row,col}) => {
              const light=(row+col)%2===1
              const isLast=lastMove&&(lastMove.from===square||lastMove.to===square)
              const checked=piece?.type==='k'&&piece.color===game.turn()&&game.isCheck()
              return <button key={square} data-square={square} role="gridcell" aria-label={`${square}${piece?` ${piece.color==='w'?'White':'Black'} ${piece.type}`:''}`} onClick={()=>chooseSquare(square)} draggable={!!piece} onDragStart={e=>{if(piece){e.dataTransfer.setData('text/plain',square);setSelected(square);setTargets(game.moves({square,verbose:true}).map(m=>m.to))}}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();chooseSquare(square)}} style={theme==='board_sapphire'?{backgroundImage:`url(${import.meta.env.BASE_URL}themes/board-sapphire.webp)`,backgroundSize:'800% 800%',backgroundPosition:`${(col/7)*100}% ${(orientation==='w'?(7-row):row)/7*100}%`}:theme==='board_obsidian'?{backgroundImage:`url(${import.meta.env.BASE_URL}themes/board-obsidian.webp)`,backgroundSize:'800% 800%',backgroundPosition:`${(col/7)*100}% ${(orientation==='w'?(7-row):row)/7*100}%`}:theme==='board_aurora'?{backgroundImage:`url(${import.meta.env.BASE_URL}themes/board-aurora.webp)`,backgroundSize:'800% 800%',backgroundPosition:`${(col/7)*100}% ${(orientation==='w'?(7-row):row)/7*100}%`}:theme==='board_forest'?{backgroundImage:`url(${import.meta.env.BASE_URL}themes/board-forest.webp)`,backgroundSize:'800% 800%',backgroundPosition:`${(col/7)*100}% ${(orientation==='w'?(7-row):row)/7*100}%`}:undefined} className={`square ${light?'light':'dark'} ${selected===square?'selected':''} ${targets.includes(square)?'target':''} ${isLast?'last-move':''} ${lastMove?.to===square?'move-impact':''} ${checked?'in-check':''}`}>
                {piece?.type==='k' && theme==='board_sapphire' && <i className={`king-ring ${piece.color==='w'?'kc-w':'kc-b'} ${result?.reason==='checkmate'?'kc-mated':''}`} aria-hidden="true"/>}{piece && <img draggable="false" className={`chess-piece ${lastMove?.to===square?'last-piece':''}`}  src={`${import.meta.env.BASE_URL}pieces/${piece.color}${piece.type.toUpperCase()}.svg`} alt={`${piece.color==='w'?'White':'Black'} ${piece.type}`} />}
                {col===0&&<span className="rank-label">{square[1]}</span>}{row===(orientation==='w'?0:7)&&<span className="file-label">{square[0]}</span>}
              </button>
            })}
            {arrowFrom && arrowTo && <svg className="brilliant-move-arrow" viewBox="0 0 100 100" preserveAspectRatio="none" aria-label={`Suggested move ${adminHint.from} to ${adminHint.to}`}>
              <defs>
                <marker id="brilliant-arrow-head" markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto">
                  <path d="M0 0 L7 3.5 L0 7 Z" />
                </marker>
              </defs>
              <path d={`M ${arrowFrom.x} ${arrowFrom.y} Q ${(arrowFrom.x+arrowTo.x)/2+4} ${(arrowFrom.y+arrowTo.y)/2-5} ${arrowTo.x} ${arrowTo.y}`} />
            </svg>}
          </div>
          <div className="board-coordinates bottom">{[...(orientation==='w'?FILES:[...FILES].reverse())].map(x=><span key={x}>{x}</span>)}</div>
          {result && (result.reason!=='checkmate'||finaleReady) && <div className={`checkmate-overlay ${fx || 'classic'}`}><div className="finale-sparkles">{Array.from({length:26},(_,i)=><i key={i} style={{'--i':i}}>{['✦','✧','♛','❖','❄'][i%5]}</i>)}</div><div className="finale-content"><span>CHESSMATE ARENA</span><strong>{result.title}</strong><p>{result.detail}</p><button onClick={reset}>Play again</button></div></div>}
        </div>
        </div>
        <div className="player-strip bottom-player"><div className="player-avatar">{isAi ? '♙' : '♟'}</div><div><b>{isAi ? (user?.username || 'You') : online ? (online.players?.find(p=>p.color===(orientation==='w'?'white':'black'))?.username || (orientation==='w'?'White Player':'Black Player')) : (orientation==='w'?'White Player':'Black Player')}</b><small>{isAi ? 'Your side · White' : 'Player seat'}</small></div><span className="turn-pill">{game.turn()==='w'?'WHITE TO MOVE':'BLACK TO MOVE'}</span></div>
      </div>
      <aside className="game-side-panel">
        <div className="game-control-card"><div className="panel-kicker">GAME STATUS</div><h3>{result?.title || (thinking?'Opponent thinking…':game.isCheck()?'King in check': 'Game in progress')}</h3><p>{result?.detail || `${history.length} half-moves played`}</p><div className="game-actions"><button onClick={reset} disabled={!!online}>↻ New game</button>{online&&<button onClick={()=>setPremove(v=>!v)} className={premove?'active':''}>⇢ Premove {premove?'On':'Off'}</button>}<button onClick={()=>setSound(v=>!v)}>{sound?'♫ Sound On':'♪ Sound Off'}</button></div></div>
        {isAi && <div className="game-control-card"><div className="panel-kicker">AI OPPONENT</div><label>Opponent<select value={bot.id} onChange={e=>{const next=BOT_PROFILES.find(b=>b.id===e.target.value)||BOT_PROFILES[4];setBot(next);setLevel(next.level)}}>{BOT_PROFILES.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label><label>Difficulty<select value={level} onChange={e=>setLevel(Number(e.target.value))}>{LEVELS.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label></div>}
        <div className="game-control-card"><div className="panel-kicker">BOARD COLLECTION</div><div className="theme-picker">{[...new Set(['classic',initialTheme])].map(t=><button key={t} onClick={()=>setTheme(t)} className={theme===t?'chosen':''} title={t.replace('board_','')}>{t==='classic'?'♟':t==='board_sapphire'?'💠':t==='board_obsidian'?'♛':t==='board_aurora'?'❄':'🍃'}</button>)}</div><p className="fine-print">Classic and your currently equipped board are available in this match.</p></div>

        {isAi&&user?.isAdmin&&adminHint&&<div className="game-control-card admin-coach-card"><div className="panel-kicker">ADMIN MOVE COACH</div><h3>{adminHint.result?.key?CLASSES[adminHint.result.key]?.label:'Recommended move'}</h3><p>Move {adminHint.from} → {adminHint.to}. Priority: Brilliant, Great, Best, then strongest available line.</p></div>}
        <div className="game-control-card review-card"><div className="panel-kicker">GAME REVIEW</div><label className="review-toggle"><span>AI Coach voice feedback</span><input type="checkbox" checked={coachVoice} onChange={e=>setCoachVoice(e.target.checked)}/></label><button onClick={runGameReview} disabled={reviewBusy||!history.length}>{reviewBusy?'Reviewing moves…':'Analyze game'}</button>{reviewResults.length>0&&<ol>{reviewResults.map(r=><li key={r.ply}><span>{r.ply}.</span> {r.san}<b className={`move-${r.key}`}>{r.glyph} {r.label}</b></li>)}</ol>}</div>
        <div className="game-control-card notation-card"><div className="panel-kicker">MOVE NOTATION</div>{history.length?<ol>{history.slice(-24).map((m,i)=><li key={`${m.from}-${m.to}-${i}`}><span>{m.color==='w'?`${Math.ceil((history.length-i)/2)}.`:''}</span>{m.san}</li>)}</ol>:<p className="fine-print">Your moves will appear here.</p>}</div>
        <button className="resign-button" onClick={()=>{if(online)online.socket.emit('resign',online.code);else setResult({title:'GAME ENDED',detail:'You resigned the game.',reason:'resign'})}}>Resign</button>
      </aside>
    </div>
    {promotion&&<div className="promotion-backdrop"><div className="promotion-panel"><h3>Promote pawn</h3>{['q','r','b','n'].map(p=><button key={p} onClick={()=>doMove(promotion.from,promotion.to,p)}>{p.toUpperCase()}</button>)}</div></div>}
    {thinking&&<div className="thinking-pill">Stockfish is calculating…</div>}
  </section>
}

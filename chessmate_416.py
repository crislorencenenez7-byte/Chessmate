from pathlib import Path
import json
import shutil
import re

root = Path.cwd()
app = root / "frontend-vite/src/App.jsx"
css = root / "frontend-vite/src/App.css"
video_src = root / "media/intro/final/ChessMate-Introduction-with-audio.mp4"
video_dst = root / "frontend-vite/public/media/intro/ChessMate-Introduction-with-audio.mp4"

if not app.exists() or not css.exists():
    raise SystemExit("ERROR: App.jsx or App.css not found.")
if not video_src.exists():
    raise SystemExit("ERROR: Source introduction video not found.")

source = app.read_text()
styles = css.read_text()

# Prepare App.jsx changes and verify every anchor first.
changes = [
    (
        "import { Crown,Swords,Users,Cpu,",
        "import { Crown,Film,Play,Pause,RotateCcw,Swords,Users,Cpu,"
    ),
    (
        "const NAV=[['Overview',ChartNoAxesCombined],",
        "const NAV=[['Overview',ChartNoAxesCombined],['Game Introduction',Film],"
    ),
    (
        " const socketRef=useRef(null)\n",
        " const socketRef=useRef(null)\n"
        " const [introPlaying,setIntroPlaying]=useState(false)\n"
        " const introVideoRef=useRef(null)\n"
    ),
    (
        " if(startupLoading)return",
        """ const toggleIntroPlayback=()=>{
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

 if(startupLoading)return"""
    ),
    (
        " {screen==='game'&&<ChessBoard",
        """ {screen==='home'&&active==='Game Introduction'&&<section className="page-panel introduction-panel">
  <span className="eyebrow">WELCOME TO CHESSMATE</span>
  <h1>Game Introduction</h1>
  <p>Watch the ChessMate introduction video.</p>
  <video
   ref={introVideoRef}
   className="introduction-video"
   src="/media/intro/ChessMate-Introduction-with-audio.mp4"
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
 {screen==='game'&&<ChessBoard"""
    )
]

for old, new in changes:
    count = source.count(old)
    if count != 1:
        raise SystemExit(f"ERROR: Expected one App.jsx anchor, found {count}: {old[:65]!r}")
    source = source.replace(old, new, 1)

css_addition = """
/* ChessMate 4.1.6 - Introduction video */
.introduction-panel{max-width:1000px}
.introduction-video{display:block;width:100%;max-height: min(68vh,650px);background:#080b12;border-radius:16px;object-fit:contain;margin:22px 0}
.intro-controls{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin:14px 0 20px}
.intro-controls button{display:inline-flex;align-items:center;justify-content:center;gap:8px}
"""

# Prepare version files.
version_paths = [
    root / "package.json",
    root / "package-lock.json",
    root / "frontend-vite/package.json",
    root / "frontend-vite/package-lock.json",
    root / "public/version.json",
    root / "frontend-vite/public/version.json",
]

prepared = {}
for path in version_paths:
    if not path.exists():
        raise SystemExit(f"ERROR: Version file missing: {path}")
    try:
        data = json.loads(path.read_text())
    except Exception as exc:
        raise SystemExit(f"ERROR: Invalid JSON in {path}: {exc}")

    if path.name == "package-lock.json":
        if "packages" not in data or "" not in data["packages"]:
            raise SystemExit(f"ERROR: Unexpected lockfile structure: {path}")
        data["version"] = "4.1.6"
        data["packages"][""]["version"] = "4.1.6"
    else:
        data["version"] = "4.1.6"

    prepared[path] = json.dumps(data, indent=2, ensure_ascii=False) + "\n"

# Back up files before writing.
backup_paths = [app, css] + version_paths
for path in backup_paths:
    backup = path.with_name(path.name + ".4.1.6.bak")
    if not backup.exists():
        shutil.copy2(path, backup)

# Apply changes.
app.write_text(source)
css.write_text(styles + "\n" + css_addition)
for path, content in prepared.items():
    path.write_text(content)

video_dst.parent.mkdir(parents=True, exist_ok=True)
shutil.copy2(video_src, video_dst)

print("\nSUCCESS: ChessMate 4.1.6 patch applied.")
print("Added: Game Introduction sidebar page")
print("Added: Video player with audio, Play/Pause and Replay")
print(f"Copied video: {video_dst}")
print("Updated: root and frontend versions to 4.1.6")
print("Backups: *.4.1.6.bak")

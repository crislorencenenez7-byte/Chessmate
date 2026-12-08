import { useCallback, useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Download, HardDriveDownload, PackageCheck, RefreshCw, ShieldCheck, Trash2, Wifi, WifiOff } from 'lucide-react'
import { RESOURCE_CACHE, RESOURCE_PACKS, formatBytes, isPackInstalled, packSize, resourceUrl } from '../services/resourcePacks.js'
import './ResourceCenter.css'

async function readAndCacheFile(file, cache, onProgress) {
  const url = resourceUrl(file.path)
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error(`Hindi ma-download ang ${file.path} (${response.status}).`)
  const reader = response.body?.getReader()
  let blob
  if (reader) {
    const chunks = []
    let loaded = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      loaded += value.byteLength
      onProgress(loaded)
    }
    blob = new Blob(chunks, { type: response.headers.get('content-type') || 'application/octet-stream' })
  } else {
    blob = await response.blob()
    onProgress(blob.size)
  }
  if (blob.size !== file.bytes) throw new Error(`Hindi tugma ang file size para sa ${file.path}.`)
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  const hash = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
  if (hash !== file.sha256) throw new Error(`Hindi pumasa sa integrity check ang ${file.path}. Pakisubukang muli.`)
  await cache.put(url, new Response(blob, { headers: { 'Content-Type': blob.type, 'Content-Length': String(blob.size), 'X-ChessMate-Verified': 'sha256' } }))
}

export default function ResourceCenter({ onNotice }) {
  const [installed, setInstalled] = useState({})
  const [progress, setProgress] = useState({})
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [online, setOnline] = useState(navigator.onLine)
  const [refreshing, setRefreshing] = useState(true)
  const total = useMemo(() => RESOURCE_PACKS.reduce((sum, pack) => sum + packSize(pack), 0), [])

  const refresh = useCallback(async () => {
    setRefreshing(true)
    try {
      const next = {}
      for (const pack of RESOURCE_PACKS) next[pack.id] = await isPackInstalled(pack)
      setInstalled(next)
    } catch (err) {
      setError(err.message || 'Hindi mabasa ang local resource storage.')
    } finally {
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    refresh()
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [refresh])

  const download = async pack => {
    if (!online) return setError('Walang internet connection. Kumonekta muna para mag-download.')
    setBusy(pack.id)
    setError('')
    setProgress({ [pack.id]: { loaded: 0, total: packSize(pack) } })
    try {
      if (!('caches' in window) || !('crypto' in window && crypto.subtle)) throw new Error('Hindi suportado ng browser ang verified offline resource storage.')
      const cache = await caches.open(RESOURCE_CACHE)
      let completed = 0
      for (const file of pack.files) {
        await readAndCacheFile(file, cache, loaded => {
          setProgress({ [pack.id]: { loaded: completed + loaded, total: packSize(pack) } })
        })
        completed += file.bytes
        setProgress({ [pack.id]: { loaded: completed, total: packSize(pack) } })
      }
      setInstalled(current => ({ ...current, [pack.id]: true }))
      onNotice?.(`${pack.title} downloaded at na-verify na.`)
    } catch (err) {
      setError(err.message || 'Hindi natapos ang download. Pakisubukang muli.')
      const cache = await caches.open(RESOURCE_CACHE).catch(() => null)
      if (cache) for (const file of pack.files) await cache.delete(resourceUrl(file.path))
      setInstalled(current => ({ ...current, [pack.id]: false }))
    } finally {
      setBusy('')
    }
  }

  const remove = async pack => {
    if (busy) return
    setBusy(pack.id)
    try {
      const cache = await caches.open(RESOURCE_CACHE)
      for (const file of pack.files) await cache.delete(resourceUrl(file.path))
      setInstalled(current => ({ ...current, [pack.id]: false }))
      onNotice?.(`${pack.title} removed sa offline storage.`)
    } catch (err) {
      setError(err.message || 'Hindi maalis ang resource pack.')
    } finally {
      setBusy('')
    }
  }

  return <div className="resource-center">
    <section className="resource-hero">
      <div className="resource-hero-icon"><HardDriveDownload size={26}/></div>
      <div className="resource-eyebrow">CHESSMATE · OFFLINE CONTENT</div>
      <h1>Download Resources</h1>
      <p>I-download lang ang kailangan mo. Nananatiling maliit ang initial app; ang bawat pack ay isi-save para magamit offline.</p>
      <div className={`resource-connection ${online ? 'is-online' : 'is-offline'}`}>{online ? <Wifi size={15}/> : <WifiOff size={15}/>} {online ? 'ONLINE · READY TO DOWNLOAD' : 'OFFLINE · DOWNLOADS PAUSED'}</div>
    </section>

    <section className="resource-summary">
      <div><span>RESOURCE PACKS</span><b>{RESOURCE_PACKS.filter(pack => installed[pack.id]).length} / {RESOURCE_PACKS.length}</b></div>
      <div><span>AVAILABLE DOWNLOAD</span><b>{formatBytes(total)}</b></div>
      <button type="button" onClick={refresh} disabled={refreshing || !!busy}><RefreshCw size={15} className={refreshing ? 'resource-spin' : ''}/> Verify</button>
    </section>

    <section className="resource-section-heading"><div><span className="resource-eyebrow">PACK LIBRARY</span><h2>Recommended and optional resources</h2></div><span className="resource-count">{RESOURCE_PACKS.length} PACK</span></section>
    {RESOURCE_PACKS.map(pack => {
      const done = !!installed[pack.id]
      const p = progress[pack.id]
      const percent = p?.total ? Math.min(100, Math.round(p.loaded / p.total * 100)) : 0
      const isBusy = busy === pack.id
      return <article className="resource-pack-card" key={pack.id}>
        <div className="resource-pack-top"><div className="resource-pack-icon"><PackageCheck size={22}/></div><div className="resource-pack-title"><span>{pack.category.toUpperCase()}</span><h3>{pack.title}</h3></div><span className={`resource-status ${done ? 'ready' : 'not-ready'}`}>{done ? 'VERIFIED' : 'NOT DOWNLOADED'}</span></div>
        <p>{pack.description}</p>
        <div className="resource-meta"><span>{formatBytes(packSize(pack))}</span><span>{pack.files.length} files</span><span><ShieldCheck size={14}/> SHA-256 verified</span></div>
        <div className="resource-feature-tags">{pack.requiredFor.map(item => <span key={item}>{item}</span>)}</div>
        {isBusy && <div className="resource-progress"><div><span>Downloading and verifying…</span><b>{percent}%</b></div><div className="resource-progress-track"><i style={{ width: `${percent}%` }}/></div><small>{formatBytes(p?.loaded || 0)} / {formatBytes(p?.total || packSize(pack))}</small></div>}
        <div className="resource-pack-actions">
          {done ? <div className="resource-ready-note"><CheckCircle2 size={17}/> Saved for offline use</div> : <button type="button" className="resource-download-button" onClick={() => download(pack)} disabled={!!busy || !online}><Download size={16}/>{isBusy ? 'Downloading…' : 'Download pack'}</button>}
          {done && <button type="button" className="resource-remove-button" onClick={() => remove(pack)} disabled={!!busy}><Trash2 size={15}/> Remove</button>}
        </div>
      </article>
    })}
    <section className="resource-basic-note"><CheckCircle2 size={19}/><div><b>Basic Chess is available without optional packs.</b><p>Kasama na sa ChessMate ang bundled Stockfish para sa Play vs Computer at engine analysis. Optional ang hiwalay na verified resource copy para sa offline resource storage.</p></div></section>
    {error && <div className="resource-error" role="alert">{error}<button type="button" onClick={() => setError('')}>Dismiss</button></div>}
    <p className="resource-storage-note">Ang mga na-download na file ay nasa browser storage ng device na ito. Maaaring mabura ang mga ito kapag nilinis ang site data o browser storage.</p>
  </div>
}

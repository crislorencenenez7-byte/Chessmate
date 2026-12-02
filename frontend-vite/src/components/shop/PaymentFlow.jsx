import { useCallback, useEffect, useRef, useState } from 'react'
import { api, post } from '../../services/api.js'
import { timeAgo } from '../../utils/identity.js'

const STATUS = { pending: ['Pending review', 'st-pending'], approved: ['Approved', 'st-ok'], rejected: ['Rejected', 'st-bad'] }
const STEPS = ['Package', 'Instructions', 'Details', 'Submit']

// Guided top-up: package -> instructions -> payer details + proof -> explicit "Submit Payment".
// Diamonds are credited only after an Admin approves; nothing here changes a balance.
export default function PaymentFlow({ packages, gcash, onNotice, onDone, socket }) {
  const [step, setStep] = useState(0), [pack, setPack] = useState(null)
  const [ref, setRef] = useState(''), [name, setName] = useState(''), [proof, setProof] = useState('')
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [list, setList] = useState([])
  const idem = useRef(crypto.randomUUID?.() || String(Date.now()))
  const loadList = useCallback(() => api('/economy/topups').then(d => setList(d.requests || [])).catch(() => {}), [])
  useEffect(() => { loadList(); const id = setInterval(loadList, 20000); return () => clearInterval(id) }, [loadList])
  useEffect(() => {
    if (!socket) return undefined
    const h = d => { onNotice?.(`Payment ${d.reference} was ${d.status}.`); loadList(); onDone?.() }
    socket.on('payment-updated', h); return () => socket.off('payment-updated', h)
  }, [socket, loadList, onNotice, onDone])

  const readProof = file => {
    setError('')
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return setError('Use a PNG, JPG or WebP screenshot.')
    if (file.size > 4 * 1024 * 1024) return setError('Screenshot must be 4 MB or smaller.')
    const r = new FileReader(); r.onload = () => setProof(String(r.result || '')); r.onerror = () => setError('Could not read the screenshot.'); r.readAsDataURL(file)
  }
  const refOk = /^[A-Za-z0-9]{6,32}$/.test(ref.trim())
  const submit = async () => {
    if (busy) return
    setBusy(true); setError('')
    try {
      const res = await post('/economy/topup', { php: pack.php, diamonds: pack.diamonds, payerReference: ref.trim(), payerName: name.trim(), proofDataUrl: proof, idempotencyKey: idem.current })
      onNotice?.(res.message || 'Payment submitted.')
      idem.current = crypto.randomUUID?.() || String(Date.now())
      setStep(0); setPack(null); setRef(''); setName(''); setProof(''); loadList(); onDone?.()
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  return <div className="pay-flow">
    <div className="pay-steps">{STEPS.map((s, i) => <span key={s} className={i === step ? 'on' : ''}>{i + 1}. {s}</span>)}</div>
    {step === 0 && <>{packages.map(x => <button key={x.php} className={pack?.php === x.php ? 'primary' : 'ghost'} onClick={() => setPack(x)}>{x.diamonds} 💎 · ₱{x.php}</button>)}
      <button disabled={!pack} onClick={() => setStep(1)}>Continue</button></>}
    {step === 1 && <>{gcash?.configured
      ? <p>Send <b>₱{pack.php}</b> by GCash to <b>{gcash.receiverName || 'the ChessMate account'}</b> · <b>{gcash.receiverNumber}</b>. Keep the receipt — you will need its reference number and a screenshot.</p>
      : <p className="muted">Payments are not open yet: the Admin has not configured the receiver account (GCASH_RECEIVER_NAME / GCASH_RECEIVER_NUMBER).</p>}
      <div className="f-actions"><button className="ghost" onClick={() => setStep(0)}>Back</button><button disabled={!gcash?.configured} onClick={() => setStep(2)}>I have paid</button></div></>}
    {step === 2 && <><label>Receipt reference number<input value={ref} onChange={e => setRef(e.target.value.toUpperCase())} maxLength={32} placeholder="e.g. 5012345678901" /></label>
      <label>Sender name (optional)<input value={name} onChange={e => setName(e.target.value)} maxLength={60} /></label>
      <label>Payment screenshot<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => readProof(e.target.files?.[0])} /></label>
      {proof && <img className="proof-preview" src={proof} alt="Payment proof preview" />}
      <div className="f-actions"><button className="ghost" onClick={() => setStep(1)}>Back</button><button disabled={!refOk || !proof} onClick={() => setStep(3)}>Review</button></div></>}
    {step === 3 && <><p>Package: <b>{pack.diamonds} 💎 for ₱{pack.php}</b><br />Reference: <b>{ref}</b></p><p className="muted">An Admin will check your payment. Diamonds are added only after approval.</p>
      <div className="f-actions"><button className="ghost" disabled={busy} onClick={() => setStep(2)}>Back</button><button className="primary" disabled={busy} onClick={submit}>{busy ? 'Submitting…' : 'Submit Payment'}</button></div></>}
    {error && <p className="shop-error" role="alert">{error}</p>}
    {list.length > 0 && <div><b>My payments</b>{list.slice(0, 5).map(x => { const [label, cls] = STATUS[x.status] || [x.status, '']; return <div className="f-row" key={x.reference}><div className="f-main"><span>₱{x.php_amount} → {x.diamonds} 💎</span><span className={`status ${cls}`}>{label}</span><small>{x.reference} · {timeAgo(x.created_at)}{x.review_note ? ` · ${x.review_note}` : ''}</small></div></div> })}</div>}
  </div>
}

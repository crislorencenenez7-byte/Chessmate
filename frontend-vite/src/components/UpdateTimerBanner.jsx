import { useEffect, useState } from 'react'

function parts(ms) {
  const total = Math.max(0, Math.floor(ms / 1000))
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60
  }
}

export default function UpdateTimerBanner() {
  const [config, setConfig] = useState(null)
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    let active = true
    fetch(`${import.meta.env.BASE_URL}update.json`, { cache: 'no-store' })
      .then(response => {
        if (!response.ok) throw new Error('Update schedule unavailable')
        return response.json()
      })
      .then(data => { if (active) setConfig(data) })
      .catch(() => { if (active) setConfig(null) })

    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  if (!config?.enabled || !config.scheduledAt) return null

  const target = new Date(config.scheduledAt).getTime()
  if (!Number.isFinite(target)) return null

  const remaining = target - now
  const time = parts(remaining)

  return (
    <section className="update-timer-banner" aria-live="polite">
      <div className="update-timer-copy">
        <span className="update-timer-eyebrow">♟ CHESSMATE UPDATE COUNTDOWN</span>
        <strong>{config.title || `Version ${config.version || ''} update`}</strong>
        <span className="update-timer-date">
          Scheduled: {new Date(target).toLocaleString('en-PH', {
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone: 'Asia/Manila'
          })} · Philippine time
        </span>
      </div>
      {remaining > 0 ? (
        <div className="update-timer-values">
          {[
            ['DAYS', time.days],
            ['HOURS', time.hours],
            ['MINUTES', time.minutes],
            ['SECONDS', time.seconds]
          ].map(([label, value]) => (
            <div className="update-timer-unit" key={label}>
              <b>{String(value).padStart(2, '0')}</b>
              <small>{label}</small>
            </div>
          ))}
        </div>
      ) : (
        <div className="update-timer-reached">UPDATE TIME REACHED</div>
      )}
    </section>
  )
}

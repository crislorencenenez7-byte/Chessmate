import './MaintenanceScreen.css'

export default function MaintenanceScreen() {
  return (
    <main className="maintenance-screen">
      <div className="maintenance-glow" />
      <section className="maintenance-card">
        <div className="maintenance-logo">♞</div>

        <div className="maintenance-status">
          <span className="maintenance-status-dot" />
          UNDER MAINTENANCE
        </div>

        <h1>ChessMate</h1>
        <h2>The app is temporarily closed</h2>

        <p>
          Because of changes, sorry for the inconvenience.
          Thanks for your patience.
        </p>

        <div className="maintenance-divider" />

        <span className="maintenance-footer">
          CHESSMATE • IMPROVING YOUR EXPERIENCE
        </span>
      </section>
    </main>
  )
}

// How points are earned, so the leaderboard makes sense to a first-time visitor.
export function PointsGuide() {
  return (
    <section className="card" aria-label="How points work">
      <h2>How points work</h2>
      <ul className="plain points-guide">
        <li><b>+10</b><span>You picked the right range for an over</span></li>
        <li><b>+3</b><span>You were one range away</span></li>
        <li><b>0</b><span>You missed</span></li>
      </ul>
      <p className="muted small">The table updates by itself at the end of every over. If two fans have the same points, the one with more right predictions ranks higher.</p>
    </section>
  );
}

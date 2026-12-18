import { useState, useEffect, useCallback } from 'react'

export default function ResultsPanel({ result, onTryAgain }) {
  const { score, label, verdict, strengths, improvements, suggestedSummary } = result

  const [displayScore, setDisplayScore] = useState(0)
  const [ringOffset, setRingOffset] = useState(null)

  const radius = 54
  const circumference = 2 * Math.PI * radius
  const targetOffset = circumference - (score / 100) * circumference

  // Animate ring draw
  useEffect(() => {
    const t = setTimeout(() => setRingOffset(targetOffset), 80)
    return () => clearTimeout(t)
  }, [targetOffset])

  // Count-up
  useEffect(() => {
    let raf
    const duration = 1400
    const start = performance.now()
    const run = (now) => {
      const p = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - p, 3)
      setDisplayScore(Math.round(eased * score))
      if (p < 1) raf = requestAnimationFrame(run)
    }
    raf = requestAnimationFrame(run)
    return () => cancelAnimationFrame(raf)
  }, [score])

  // Ripple helper
  const addRipple = useCallback((e) => {
    const btn = e.currentTarget
    const rect = btn.getBoundingClientRect()
    const el = document.createElement('span')
    el.className = 'ripple-effect'
    el.style.left = `${e.clientX - rect.left}px`
    el.style.top  = `${e.clientY - rect.top}px`
    btn.appendChild(el)
    el.addEventListener('animationend', () => el.remove())
  }, [])

  const scoreColor =
    score >= 85 ? 'var(--success)' :
    score >= 70 ? 'var(--teal)' :
    score >= 50 ? 'var(--warning)' :
    'var(--danger)'

  const verdictClass =
    verdict === 'accept' ? 'verdict-accept' :
    verdict === 'revise' ? 'verdict-revise' :
    'verdict-reject'

  const verdictText =
    verdict === 'accept' ? '✅ Report Accepted' :
    verdict === 'revise' ? '⚠️ Needs Revision' :
    '❌ Insufficient'

  const currentOffset = ringOffset ?? circumference

  return (
    <div id="results-panel">
      {/* Score Card */}
      <div className="card">
        <div className="card-header">
          <div className="card-icon">📊</div>
          <div>
            <div className="card-title">Your Results</div>
            <div className="card-subtitle">
              {result.evaluationSource === 'ai'
                ? 'AI-assisted feedback on your shift report'
                : 'Local heuristic feedback (AI endpoint unavailable)'}
            </div>
          </div>
        </div>

        <div className="score-display">
          <div className="score-ring">
            <svg viewBox="0 0 120 120" width="130" height="130">
              <circle cx="60" cy="60" r={radius} fill="none" stroke="var(--border)" strokeWidth="8" />
              <circle
                className="score-ring-arc"
                cx="60" cy="60" r={radius}
                fill="none" stroke={scoreColor} strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={currentOffset}
                transform="rotate(-90 60 60)"
                style={{
                  transition: 'stroke-dashoffset 1.4s cubic-bezier(0.16,1,0.3,1)',
                  filter: `drop-shadow(0 0 8px ${scoreColor})`,
                }}
              />
            </svg>
            <div className="score-number">
              {displayScore}
              <small>/ 100</small>
            </div>
          </div>

          <div className="score-label" style={{ color: scoreColor }}>{label}</div>

          <div className="score-bar-wrap">
            <div className="score-bar-track">
              <div
                className="score-bar-fill"
                style={{ width: `${score}%`, background: scoreColor, transition: 'width 1.4s cubic-bezier(0.16,1,0.3,1)' }}
              />
            </div>
          </div>

          <div className={`submit-verdict ${verdictClass}`} style={{ animation: 'popIn 0.5s cubic-bezier(0.16,1,0.3,1) 0.6s both' }}>
            {verdictText}
          </div>
        </div>
      </div>

      {/* Feedback Card */}
      <div className="card">
        <div className="card-header">
          <div className="card-icon">💬</div>
          <div>
            <div className="card-title">Detailed Feedback</div>
            <div className="card-subtitle">Specific observations about your report</div>
          </div>
        </div>

        {strengths.length > 0 && (
          <div className="feedback-section">
            <div className="feedback-section-title">✅ Strengths</div>
            <div className="feedback-list">
              {strengths.map((s, i) => (
                <div className="feedback-item success" key={i} style={{ '--i': i }}>
                  <span className="fi-icon">✓</span>
                  <span>{s}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {improvements.length > 0 && (
          <div className="feedback-section">
            <div className="feedback-section-title">📌 Areas for Improvement</div>
            <div className="feedback-list">
              {improvements.map((s, i) => (
                <div className="feedback-item warning" key={i} style={{ '--i': i + strengths.length }}>
                  <span className="fi-icon">→</span>
                  <span>{s}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {suggestedSummary && (
          <div className="feedback-section">
            <div className="feedback-section-title">💡 Suggested Summary</div>
            <div className="suggested-summary">{suggestedSummary}</div>
          </div>
        )}
      </div>

      {/* Actions */}
      <div id="results-actions" className="btn-row" style={{ justifyContent: 'center', marginTop: 8, gap: '16px' }}>
        <button className="btn btn-secondary btn-lg" onClick={(e) => { addRipple(e); window.print() }}>
          📥 Download PDF Report
        </button>
        <button className="btn btn-primary btn-lg" onClick={(e) => { addRipple(e); onTryAgain() }} id="try-again-btn">
          Try Another Scenario →
        </button>
      </div>
    </div>
  )
}

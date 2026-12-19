import { useState, useCallback } from 'react'

export default function LandingScreen({ onStart }) {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')

  const valid = firstName.trim().length >= 2 && lastName.trim().length >= 2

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

  return (
    <div className="landing" id="landing-screen">
      <div className="landing-logo">
        <span className="landing-badge">UREC</span>
      </div>
      <h1 className="landing-title">
        Shift Report <span>Simulator</span>
      </h1>
      <p className="landing-subtitle">
        Read the shift notes, check the desk clues, and write a handoff for the next supervisor.
      </p>
      <div className="landing-card">
        <h2>Who's training today?</h2>
        <div className="form-group" style={{ marginBottom: 14 }}>
          <label className="form-label" htmlFor="first-name-input">First Name<span className="required">*</span></label>
          <input
            className="form-input"
            type="text"
            placeholder="Enter your first name"
            value={firstName}
            onChange={e => setFirstName(e.target.value)}
            maxLength={40}
            id="first-name-input"
          />
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label" htmlFor="last-name-input">Last Name<span className="required">*</span></label>
          <input
            className="form-input"
            type="text"
            placeholder="Enter your last name"
            value={lastName}
            onChange={e => setLastName(e.target.value)}
            maxLength={40}
            id="last-name-input"
          />
        </div>
        <button
          className="btn btn-primary btn-lg"
          style={{ width: '100%', marginTop: 20 }}
          disabled={!valid}
          onClick={(e) => { addRipple(e); onStart(`${firstName.trim()} ${lastName.trim()}`) }}
          id="start-btn"
        >
          Start Training →
        </button>
        <div className="training-note">
          <strong>How it works:</strong> Use a practice name. After you submit, you’ll get a score out of 100 and suggestions for improving your report.
        </div>
      </div>
    </div>
  )
}

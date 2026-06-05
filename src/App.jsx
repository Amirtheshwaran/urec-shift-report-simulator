import { useState, useCallback, useEffect } from 'react'
import LandingScreen from './components/LandingScreen'
import ScenarioCard from './components/ScenarioCard'
import DeskClueCard from './components/DeskClueCard'
import ShiftReportForm from './components/ShiftReportForm'
import ResultsPanel from './components/ResultsPanel'
import { getRandomScenario } from './data/scenarios'
import { scoreLocally } from './utils/localScoring'

const STEP_LABELS = ['Start', 'Scenario', 'Clues', 'Report', 'Results']

export default function App() {
  const [step, setStep] = useState(0)
  const [highestStep, setHighestStep] = useState(0)
  const [traineeName, setTraineeName] = useState('')
  const [scenario, setScenario] = useState(null)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [theme, setTheme] = useState('light')

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme(t => t === 'light' ? 'dark' : 'light')
  }, [])

  const handleStart = useCallback((name) => {
    setTraineeName(name)
    setScenario(getRandomScenario())
    setStep(1)
    setHighestStep(1)
  }, [])

  const handleSubmit = useCallback(async (formData) => {
    setLoading(true)
    setStep(4)
    setHighestStep(4)

    try {
      const res = await fetch('/.netlify/functions/evaluate-shift-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ formData, scenario }),
      })

      if (!res.ok) throw new Error('API error')
      const data = await res.json()
      setResult(data)
    } catch {
      // Fallback to local scoring
      const localResult = scoreLocally(formData, scenario)
      setResult(localResult)
    } finally {
      setLoading(false)
    }
  }, [scenario])

  const handleTryAgain = useCallback(() => {
    setScenario(getRandomScenario())
    setResult(null)
    setStep(1)
    setHighestStep(1)
  }, [])

  const ThemeToggle = () => (
    <div className="theme-switch-container">
      <span className="theme-switch-icon" role="img" aria-label="Light mode">☀️</span>
      <label className="theme-switch" aria-label="Toggle theme">
        <input 
          type="checkbox" 
          checked={theme === 'dark'} 
          onChange={toggleTheme} 
        />
        <span className="theme-switch-slider"></span>
      </label>
      <span className="theme-switch-icon" role="img" aria-label="Dark mode">🌙</span>
    </div>
  )

  // Landing screen is full-page (no shell)
  if (step === 0) {
    return (
      <>
        <LandingScreen onStart={handleStart} />
        <ThemeToggle />
      </>
    )
  }

  return (
    <div className="app-shell">
      {/* Top Bar */}
      <header className="topbar">
        <div className="container topbar-inner">
          <div className="topbar-logo">
            <span className="logo-badge">UREC</span>
            <span className="topbar-title">Shift Report Simulator</span>
          </div>
          <span className="topbar-trainee">👤 {traineeName}</span>
        </div>
      </header>

      {/* Step Progress */}
      <nav className="step-bar" aria-label="Progress">
        <div className="container step-bar-inner">
          {STEP_LABELS.map((label, i) => (
            <span key={i}>
              {i > 0 && <span className="step-connector" />}
              <span
                className={`step-item${i === step ? ' active' : ''}${(i < step || (i <= highestStep && i !== step)) ? ' done' : ''}`}
                onClick={() => {
                  if (i > 0 && i <= highestStep && step !== 4 && step !== 0) {
                    setStep(i)
                  }
                }}
                style={{ cursor: (i > 0 && i <= highestStep && step !== 4 && step !== 0) ? 'pointer' : 'default' }}
              >
                <span className="step-num">{i < step || (i <= highestStep && i !== step) ? '✓' : i + 1}</span>
                <span className="step-label-text">{label}</span>
              </span>
            </span>
          ))}
        </div>
      </nav>

      {/* Main Content */}
      <main className="main-content">
        <div className="container">
          {step === 1 && scenario && (
            <ScenarioCard
              key="scenario"
              scenario={scenario}
              onContinue={() => { setStep(2); setHighestStep(prev => Math.max(prev, 2)); }}
            />
          )}

          {step === 2 && scenario && (
            <DeskClueCard
              key="clues"
              scenario={scenario}
              onContinue={() => { setStep(3); setHighestStep(prev => Math.max(prev, 3)); }}
              onBack={() => setStep(1)}
            />
          )}

          <div style={{ display: step === 3 ? 'block' : 'none' }}>
            {scenario && (
              <ShiftReportForm
                scenario={scenario}
                traineeName={traineeName}
                onSubmit={handleSubmit}
                onBack={() => setStep(2)}
              />
            )}
          </div>

          {step === 4 && loading && (
            <div className="card" style={{ textAlign: 'center' }}>
              <div className="loading-wrap">
                <div className="loading-dots">
                  <span /><span /><span />
                </div>
                <span>Analyzing your shift report…</span>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  AI reviewer is evaluating your responses
                </span>
              </div>
            </div>
          )}

          {step === 4 && !loading && result && (
            <ResultsPanel result={result} onTryAgain={handleTryAgain} />
          )}
        </div>
      </main>

      <ThemeToggle />
    </div>
  )
}

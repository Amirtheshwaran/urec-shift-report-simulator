import { scoreLocally } from './localScoring.js'

const VALID_VERDICTS = new Set(['accept', 'revise', 'reject'])

export function isValidEvaluationResult(data) {
  if (!data || typeof data !== 'object') return false
  if (typeof data.score !== 'number' || !Number.isFinite(data.score)) return false
  if (data.score < 0 || data.score > 100) return false
  if (typeof data.label !== 'string' || !data.label.trim()) return false
  if (!VALID_VERDICTS.has(data.verdict)) return false
  if (!Array.isArray(data.strengths) || !data.strengths.every((s) => typeof s === 'string')) return false
  if (!Array.isArray(data.improvements) || !data.improvements.every((s) => typeof s === 'string')) return false
  if (typeof data.suggestedSummary !== 'string') return false
  return true
}

export async function evaluateShiftReport(formData, scenario, fetchImpl = globalThis.fetch) {
  // Static Pages deployments have no scoring service. Keep reports in the browser.
  if (globalThis.location?.hostname?.endsWith('.github.io') || !fetchImpl) {
    return { ...scoreLocally(formData, scenario), evaluationSource: 'local' }
  }
  try {
    const res = await fetchImpl('/.netlify/functions/evaluate-shift-report', {
      method: 'POST',
      signal: AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ formData, scenario }),
    })

    if (!res || !res.ok) {
      throw new Error(`API error: ${res?.status ?? 'unknown'}`)
    }
    const data = await res.json()
    if (!isValidEvaluationResult(data)) {
      throw new Error('Invalid evaluation payload')
    }
    return { ...data, evaluationSource: 'ai' }
  } catch {
    return { ...scoreLocally(formData, scenario), evaluationSource: 'local-fallback' }
  }
}

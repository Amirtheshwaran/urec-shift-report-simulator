import test from 'node:test'
import assert from 'node:assert/strict'
import { getAllScenarios, getRandomScenario } from '../src/data/scenarios.js'
import { scoreLocally } from '../src/utils/localScoring.js'
import { evaluateShiftReport, isValidEvaluationResult } from '../src/utils/evaluateReport.js'
import handler from '../netlify/functions/evaluate-shift-report.js'

const sampleScenario = getAllScenarios()[0]

function makeCompleteForm(overrides = {}) {
  return {
    traineeName: 'Alex Jordan',
    date: '2026-09-10',
    clockIn: '06:00',
    clockOut: '12:00',
    staffLate: 'No',
    aedChecked: 'Yes',
    accidents: 'None',
    firstAidUsed: 'No',
    maintenanceIssues: 'Field 15 bench loose',
    summary:
      'Opened the complex on time, checked the AED, inspected fields and restrooms, and recorded all observations clearly. ' +
      'Submitted a maintenance work order for the loose bench and notified the supervisor by email for follow-up before the next shift. ' +
      sampleScenario.clues.join(' '),
    additionalComments: '',
    ...overrides,
  }
}

test('scenarios expose 12 unique entries across 3 facilities', () => {
  const all = getAllScenarios()
  assert.equal(all.length, 12)
  assert.equal(new Set(all.map((s) => s.id)).size, 12)

  const byFacility = new Map()
  for (const s of all) {
    byFacility.set(s.facilityShort, (byFacility.get(s.facilityShort) ?? 0) + 1)
    assert.ok(['Opening', 'Closing', 'Mid-Shift'].includes(s.shiftType))
    assert.ok(Array.isArray(s.clues) && s.clues.length > 0)
  }
  assert.equal(byFacility.get('NRFC'), 4)
  assert.equal(byFacility.get('Hayes'), 4)
  assert.equal(byFacility.get('Belk'), 4)
})

test('getRandomScenario selects valid bounds from Math.random', () => {
  const orig = Math.random
  try {
    Math.random = () => 0
    assert.equal(getRandomScenario().id, getAllScenarios()[0].id)
    Math.random = () => 0.9999
    assert.equal(getRandomScenario().id, getAllScenarios()[11].id)
  } finally {
    Math.random = orig
  }
})

test('scoreLocally rejects missing and minimal submissions', () => {
  for (const summary of ['', '   ', 'all good', 'Nothing to report', 'only three words']) {
    const res = scoreLocally({ summary }, sampleScenario)
    assert.equal(res.score, 0)
    assert.equal(res.verdict, 'reject')
    assert.equal(res.label, 'Insufficient')
  }
})

test('scoreLocally scores complete detailed submissions highly', () => {
  const res = scoreLocally(makeCompleteForm(), sampleScenario)
  assert.ok(res.score >= 85 && res.score <= 100, `expected >=85, got ${res.score}`)
  assert.equal(res.verdict, 'accept')
  assert.ok(res.strengths.length > 0)
  assert.ok(res.improvements.length > 0)
  assert.equal(typeof res.suggestedSummary, 'string')
})

test('scoreLocally penalizes casual language and missing required fields', () => {
  const clean = scoreLocally(makeCompleteForm(), sampleScenario)
  const casual = scoreLocally(
    makeCompleteForm({
      clockIn: '',
      clockOut: '',
      staffLate: '',
      aedChecked: '',
      accidents: '',
      summary:
        'lol idk stuff happened today gonna let someone know later maybe after the shift wraps up completely yeah things were kinda fine',
    }),
    sampleScenario,
  )
  assert.ok(casual.score < clean.score)
  assert.ok(casual.score >= 0 && casual.score <= 100)
})

test('evaluateShiftReport validates AI payloads and falls back gracefully', async () => {
  const form = makeCompleteForm()

  const fallbackNetwork = await evaluateShiftReport(form, sampleScenario, async () => {
    throw new Error('offline')
  })
  assert.equal(fallbackNetwork.evaluationSource, 'local-fallback')

  const fallbackHttp = await evaluateShiftReport(form, sampleScenario, async () => ({
    ok: false,
    status: 404,
  }))
  assert.equal(fallbackHttp.evaluationSource, 'local-fallback')

  const fallbackMalformed = await evaluateShiftReport(form, sampleScenario, async () => ({
    ok: true,
    json: async () => ({ score: 90, label: 'Excellent' }),
  }))
  assert.equal(fallbackMalformed.evaluationSource, 'local-fallback')

  const validAi = {
    score: 88,
    label: 'Excellent',
    verdict: 'accept',
    strengths: ['Clear summary'],
    improvements: ['Add exact count'],
    suggestedSummary: 'Sample summary.',
  }
  assert.equal(isValidEvaluationResult(validAi), true)
  const passedAi = await evaluateShiftReport(form, sampleScenario, async () => ({
    ok: true,
    json: async () => validAi,
  }))
  assert.equal(passedAi.evaluationSource, 'ai')
  assert.equal(passedAi.score, 88)
})

test('serverless handler enforces method, key, payload validation, and real form keys', async () => {
  const getRes = await handler(new Request('http://localhost/.netlify/functions/evaluate-shift-report', { method: 'GET' }))
  assert.equal(getRes.status, 405)

  const origNetlify = globalThis.Netlify
  const origFetch = globalThis.fetch
  try {
    globalThis.Netlify = { env: { get: () => undefined } }
    const noKeyRes = await handler(
      new Request('http://localhost/.netlify/functions/evaluate-shift-report', {
        method: 'POST',
        body: JSON.stringify({ formData: makeCompleteForm(), scenario: sampleScenario }),
      }),
    )
    assert.equal(noKeyRes.status, 500)

    globalThis.Netlify = { env: { get: () => 'test-key-placeholder' } }
    const badBodyRes = await handler(
      new Request('http://localhost/.netlify/functions/evaluate-shift-report', {
        method: 'POST',
        body: JSON.stringify({}),
      }),
    )
    assert.equal(badBodyRes.status, 400)

    let capturedPrompt = ''
    globalThis.fetch = async (_url, init) => {
      capturedPrompt = JSON.parse(init.body).contents[0].parts[0].text
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      score: 82,
                      label: 'Good',
                      verdict: 'accept',
                      strengths: ['Documented issue'],
                      improvements: ['Include follow-up owner'],
                      suggestedSummary: 'Concise model summary.',
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }

    const okRes = await handler(
      new Request('http://localhost/.netlify/functions/evaluate-shift-report', {
        method: 'POST',
        body: JSON.stringify({ formData: makeCompleteForm(), scenario: sampleScenario }),
      }),
    )
    assert.equal(okRes.status, 200)
    assert.ok(capturedPrompt.includes('Alex Jordan'))
    assert.ok(capturedPrompt.includes('Opened the complex on time'))
    assert.ok(capturedPrompt.includes('Field 15 bench loose'))
  } finally {
    globalThis.Netlify = origNetlify
    globalThis.fetch = origFetch
  }
})

test('GitHub Pages scores reports without sending trainee data', async (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'location')
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'location', previous)
    else delete globalThis.location
  })
  Object.defineProperty(globalThis, 'location', {
    configurable: true, value: new URL('https://example.github.io/training/'),
  })
  const request = t.mock.fn()
  const form = makeCompleteForm()
  const result = await evaluateShiftReport(form, sampleScenario, request)
  assert.equal(request.mock.callCount(), 0)
  assert.deepEqual(result, { ...scoreLocally(form, sampleScenario), evaluationSource: 'local' })
})

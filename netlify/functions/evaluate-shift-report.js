import { isValidEvaluationResult } from '../../src/utils/evaluateReport.js'

/**
 * Netlify serverless function: evaluate-shift-report
 * Uses Google Gemini to grade a shift report submission.
 */

export default async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const apiKey = globalThis.Netlify?.env?.get('GEMINI_API_KEY')
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'GEMINI_API_KEY not configured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  try {
    const payload = await req.json()
    const formData = payload?.formData
    const scenario = payload?.scenario
    if (
      !formData ||
      typeof formData !== 'object' ||
      !scenario ||
      typeof scenario !== 'object' ||
      !Array.isArray(scenario.clues)
    ) {
      return new Response(JSON.stringify({ error: 'Invalid request payload' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const field = (val) => (val !== undefined && val !== null && String(val).trim() !== '' ? String(val) : '(empty)')
    const prompt = `You are a professional UREC staff training evaluator. A trainee has just completed a shift report for a simulated scenario. Grade their report from 1-100 and provide specific, professional feedback.

SCENARIO:
Facility: ${field(scenario.facility)}
Shift Type: ${field(scenario.shiftType)}
Context: ${field(scenario.context)}
Key observations the trainee should have documented:
${scenario.clues.map((c, i) => `${i + 1}. ${c}`).join('\n')}

TRAINEE'S SHIFT REPORT:
Trainee: ${field(formData.traineeName)}
Date: ${field(formData.date)}
Clock In / Out: ${field(formData.clockIn)} / ${field(formData.clockOut)}
Staff Late: ${field(formData.staffLate)}
AED Checked: ${field(formData.aedChecked)}
Accidents / First Aid: ${field(formData.accidents)} / ${field(formData.firstAidUsed)}
Lost & Found: ${field(formData.lostFoundCount)} (${field(formData.lostFoundForm)})
Maintenance Issues: ${field(formData.maintenanceIssues)}
Damaged Equipment: ${field(formData.damagedEquipment)} ${field(formData.damagedEquipmentName)}
Keys Returned: ${field(formData.keysReturned)}
Summary of Shift: ${field(formData.summary)}
Additional Comments: ${field(formData.additionalComments)}

GRADING CRITERIA:
- Completeness (did they document most of the key observations?) - 30 pts
- Detail & Specificity (numbers, locations, names) - 30 pts (Note: Timestamps are NOT required, do not penalize for missing times)
- Professional Tone - 15 pts
- Action Items & Follow-Up (what they did, who they notified) - 15 pts
- Proper Use of Form Fields (information in right sections) - 10 pts

Please be lenient and encouraging. The trainee does not need to write a massive novel, just a clear summary of the events.

Respond ONLY with valid JSON in this exact format:
{
  "score": <number 1-100>,
  "label": "<Excellent|Good|Needs Improvement|Insufficient>",
  "verdict": "<accept|revise|reject>",
  "strengths": ["<strength 1>", "<strength 2>", ...],
  "improvements": ["<improvement 1>", "<improvement 2>", ...],
  "suggestedSummary": "<A model shift summary the trainee could learn from>"
}`

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 1024,
            responseMimeType: 'application/json',
          },
        }),
      }
    )

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Gemini API error: ${response.status} ${errorText}`)
    }

    const data = await response.json()
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text

    if (!text) throw new Error('Empty response from Gemini')

    const result = JSON.parse(text)
    if (!isValidEvaluationResult(result)) {
      throw new Error('Malformed evaluation JSON from Gemini')
    }

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('Evaluate function error:', error)
    return new Response(
      JSON.stringify({ error: 'Failed to evaluate report', details: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
}

export const config = {
  path: '/.netlify/functions/evaluate-shift-report',
}

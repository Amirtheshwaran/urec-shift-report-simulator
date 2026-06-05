/**
 * Local fallback scoring — used when the Gemini AI endpoint is unavailable.
 * Analyzes the shift report fields against the scenario's expected items.
 */

/**
 * @param {Object} formData - the submitted form values
 * @param {Object} scenario - the current scenario object
 * @returns {{ score: number, label: string, verdict: string, strengths: string[], improvements: string[], suggestedSummary: string }}
 */
export function scoreLocally(formData, scenario) {
  const strengths = []
  const improvements = []
  let points = 0
  const maxPoints = 100

  const summary = (formData.summary || '').toLowerCase()
  const allText = Object.values(formData).join(' ').toLowerCase()

  // 1. Summary length & detail (0-30 pts)
  const wordCount = summary.split(/\s+/).filter(Boolean).length

  // Instant fail condition:
  const minimalAnswers = ['n/a', 'na', 'nothing', 'none', 'all good', 'no', 'nothing to report', 'nothing happened']
  if (wordCount < 5 || minimalAnswers.includes(summary.trim())) {
    return {
      score: 0,
      label: 'Insufficient',
      verdict: 'reject',
      strengths: ['Report submitted.'],
      improvements: ['The summary is completely inadequate. You must provide details about your shift. Do not use "N/A" or minimal effort answers.'],
      suggestedSummary: `During the ${scenario.shiftType.toLowerCase()} shift at the ${scenario.facility}, the following was observed: ${scenario.clues.slice(0, 3).join('. ')}. Appropriate actions were documented and follow-up items noted for the next shift.`
    }
  }

  if (wordCount >= 40) {
    points += 30
    strengths.push('Detailed summary with good length and specificity.')
  } else if (wordCount >= 20) {
    points += 20
    strengths.push('Adequate summary length.')
    improvements.push('Add a bit more detail to your summary — aim for 40+ words to cover all events.')
  } else {
    points += 10
    improvements.push('Summary is too brief. Try to write at least 2-3 sentences covering the main events.')
  }

  // 2. Mentions specific scenario elements (0-35 pts)
  // Extract keywords from the scenario clues to check if they were mentioned
  const clueKeywords = scenario.clues.map(clue => {
    // Get significant words from the clue
    const words = clue.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(w => w.length > 3);
    return words;
  });

  let clueHits = 0;
  clueKeywords.forEach(words => {
    // If any significant word from the clue is found in the report, count it as a hit
    if (words.some(w => allText.includes(w))) {
      clueHits++;
    }
  });

  const hitRatio = clueKeywords.length > 0 ? clueHits / clueKeywords.length : 1;
  const elementPoints = Math.round(hitRatio * 35)
  points += elementPoints
  if (hitRatio >= 0.7) {
    strengths.push('Addressed key scenario elements well.')
  } else if (hitRatio >= 0.4) {
    improvements.push('Some details from the scenario were missed. Review what you observed and ensure notable events are documented.')
  } else {
    improvements.push('Several key scenario elements were not addressed. Re-read the scenario and clues carefully.')
  }

  // 4. Professional tone check (0-10 pts)
  const casualWords = ['lol', 'idk', 'ngl', 'tbh', 'bruh', 'smh', 'gonna', 'wanna', 'kinda', 'sorta', 'stuff', 'things']
  const hasCasual = casualWords.some(w => summary.includes(w))
  if (!hasCasual && wordCount > 10) {
    points += 10
    strengths.push('Professional tone maintained throughout.')
  } else if (hasCasual) {
    points += 3
    improvements.push('Avoid casual language (e.g., "gonna", "stuff"). Keep a professional tone.')
  } else {
    points += 5
  }

  // 5. Required fields filled (0-15 pts)
  const requiredFields = ['summary', 'clockIn', 'clockOut', 'staffLate', 'aedChecked', 'accidents']
  const filledRequired = requiredFields.filter(f => formData[f] && String(formData[f]).trim().length > 0)
  const fieldRatio = filledRequired.length / requiredFields.length
  points += Math.round(fieldRatio * 15)
  if (fieldRatio < 1) {
    improvements.push('Some required fields were left blank.')
  } else {
    strengths.push('All required fields completed.')
  }

  // 6. Action items / follow-up mentioned (0-10 pts)
  const actionKeywords = ['follow-up', 'follow up', 'notify', 'notified', 'submitted', 'work order', 'reported', 'contacted', 'emailed', 'called', 'requested', 'maintenance']
  const hasActions = actionKeywords.some(k => summary.includes(k))
  if (hasActions) {
    points += 10
    strengths.push('Included follow-up actions or escalation steps.')
  } else {
    improvements.push('Include follow-up actions: who you notified, what work orders were submitted, or what still needs attention next shift.')
  }

  // Clamp score
  const score = Math.min(Math.max(Math.round(points), 0), maxPoints)

  // Label & verdict
  let label, verdict
  if (score >= 85) {
    label = 'Excellent'
    verdict = 'accept'
  } else if (score >= 70) {
    label = 'Good'
    verdict = 'accept'
  } else if (score >= 50) {
    label = 'Needs Improvement'
    verdict = 'revise'
  } else {
    label = 'Insufficient'
    verdict = 'reject'
  }

  // Ensure at least one item in each category
  if (strengths.length === 0) strengths.push('Report was submitted on time.')
  if (improvements.length === 0) improvements.push('Continue writing detailed, professional reports.')

  // Generate a suggested summary
  const suggestedSummary = `During the ${scenario.shiftType.toLowerCase()} shift at the ${scenario.facility}, the following was observed: ${scenario.clues.slice(0, 3).join('. ')}. Appropriate actions were documented and follow-up items noted for the next shift.`

  return { score, label, verdict, strengths, improvements, suggestedSummary }
}

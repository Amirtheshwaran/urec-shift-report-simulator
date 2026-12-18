# UREC Shift Report Simulator

Web-based training simulator for University Recreation student staff practicing operational shift reports.

## Why it exists

New student supervisors often learn shift reporting on the job across different recreation facilities, where missing details (equipment issues, AED checks, lost-and-found counts, follow-up actions) make handoffs between shifts harder. This app gives trainees synthetic facility scenarios to practice writing clear, structured reports before submitting them in real operations.

## How it works

1. **Scenario and desk clues:** Randomly selects one of 12 synthetic scenarios across three facilities (4 each for NRFC, Hayes Field Complex, and Belk Gymnasium), covering 6 Opening, 3 Closing, and 3 Mid-Shift exercises.
2. **Dynamic form:** Renders one of 6 facility/shift form variants modeled after Connect2-style shift reports.
3. **Evaluation with offline fallback:**
   - When deployed on Netlify with `GEMINI_API_KEY` set, the client posts `{ formData, scenario }` to `netlify/functions/evaluate-shift-report.js`, which calls `gemini-2.0-flash` requesting structured JSON feedback (`score`, `label`, `verdict`, `strengths`, `improvements`, `suggestedSummary`).
   - When the serverless endpoint is unavailable (such as on GitHub Pages or local Vite dev without Netlify CLI), returns an error, or emits malformed JSON, the client falls back cleanly to `scoreLocally()` (`src/utils/localScoring.js`) and labels the results panel accordingly.

Local heuristic scoring weights (0 to 100):
- Summary length and detail: 30 points
- Scenario clue keyword match: 35 points
- Tone check: 10 points
- Required form fields completed: 15 points
- Action items and follow-up language: 10 points

## Architecture

- **Frontend:** React `18.3.1`, Vite `5.4.10`, vanilla CSS with theme variables (`src/App.jsx`, `src/components/*`, `src/data/scenarios.js`, `src/utils/localScoring.js`, `src/utils/evaluateReport.js`).
- **Serverless backend:** Netlify Functions v2 (`netlify/functions/evaluate-shift-report.js`, `netlify.toml`), calling the Gemini REST API with no additional SDK dependency.

## Local development and testing

```bash
npm install
npm run dev
```

To test the serverless function locally with the Netlify CLI, copy `.env.example` to `.env`, set `GEMINI_API_KEY`, and run `netlify dev`.

Run unit tests (zero external dependencies, uses Node's built-in test runner):

```bash
npm test
```

Production build:

```bash
npm run build
```

## Known limitations

- `vite.config.js` sets `base: '/urec-shift-report-simulator/'` for GitHub Pages hosting, where the Netlify Function endpoint does not exist (so the Pages build always uses local heuristic scoring). Netlify root deployments require adjusting `base` to `'/'`.
- `src/data/referenceSamples.js` is present as sample reference data but is not currently wired into the UI.
- The `SUBMIT LATER` button in `ShiftReportForm.jsx` is a visual placeholder without persistence.
- `eslint.config.js` is committed, though ESLint packages are not listed in `package.json`.
- Scenarios and desk clues are synthetic practice examples and do not contain real staff names, student IDs, or real incident records.

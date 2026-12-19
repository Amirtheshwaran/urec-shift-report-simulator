# UREC Shift Report Simulator

A ball pump and two soccer balls are missing at closing. What does the next shift need to know?

University Recreation staff can practice writing a handoff using 12 fictional scenarios across three facilities. Read the scenario, check the desk clues, then submit a report for feedback. Scoring runs locally when the Gemini service is unavailable.

[Try a practice shift](https://amirtheshwaran.github.io/urec-shift-report-simulator/) · The demo scores reports locally in your browser.

![Practice scenario showing a closing shift at the Northeast Recreational Field Complex](docs/closing-shift.jpg)

## How it works

- The simulator picks an opening, mid-shift, or closing scenario and loads the matching report form.
- On Netlify, the [evaluation function](netlify/functions/evaluate-shift-report.js) sends the scenario and report to Gemini for feedback and a suggested summary.
- If the request fails, takes longer than 15 seconds, or returns malformed data, the [local scorer](src/utils/localScoring.js) grades the report in the browser. The results panel shows which scorer ran.

Local heuristic scoring weights (0 to 100):
- Summary length and detail: 30 points
- Scenario clue keyword match: 35 points
- Tone check: 10 points
- Required form fields completed: 15 points
- Action items and follow-up language: 10 points

## Local development and testing

Run the React app with Vite. You can complete a practice shift without an API key.

```bash
npm ci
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

### Check the full practice flow

After building, run the static site in headless Chromium with Python 3.12 and Playwright. The test serves the build from disk, blocks external requests and checks that scoring never posts trainee data.

```bash
python -m pip install playwright==1.62.0
python -m playwright install chromium
python tests/practice.py
```

The first six scenarios run at 390px and the remaining six at 1240px. Each run checks that reviewing clues preserves the draft and starting another shift clears it.

## Known limitations

- `vite.config.js` sets `base: '/urec-shift-report-simulator/'` for GitHub Pages hosting, where the Netlify Function endpoint does not exist (so the Pages build always uses local heuristic scoring). Netlify root deployments require adjusting `base` to `'/'`.
- `src/data/referenceSamples.js` is present as sample reference data but is not currently wired into the UI.
- Drafts stay in memory while you review clues. Starting another shift or refreshing the page clears them.
- `eslint.config.js` is committed, though ESLint packages are not listed in `package.json`.
- Scenarios and desk clues are synthetic practice examples and do not contain real staff names, student IDs, or real incident records.

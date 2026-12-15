# Stride 21

A free, offline-capable web app (PWA) that takes a runner from 10 km to the half marathon (21.1 km).
Arabic, right-to-left, mobile-first. All data stays in the browser (localStorage); no accounts, no tracking.

- `plan.js` builds the plan from the runner's inputs (current long run, runs per week, race date, optional 10K time).
- `content.js` holds the Arabic workout texts, strength routines and tips.
- `app.js` is the UI; `sw.js` caches the app for offline use.

Hosting: GitHub Pages from the `main` branch, root folder. Live address: https://raefmelehy-crypto.github.io/stride21/

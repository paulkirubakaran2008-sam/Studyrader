# StudyRadar

Exam-survival planner. Add subjects, exam dates and units with a confidence score, and StudyRadar builds a day-by-day schedule of study sessions plus spaced revision (2 days, 6 days, and a final pass the day before the exam). Miss a day? **Replan missed** rebuilds everything unfinished around today.

## Problem
Students cram because plain to-do lists and calendars do not know that a weak, hard unit needs more time, that revision must be spaced, or that a missed day shifts everything after it.

## Features
- Time per unit scales with difficulty and low confidence
- Earliest exam first, hardest unit first
- Spaced revision passes with a final pass before each exam
- Daily hour cap with overload warnings
- One-click replan of missed sessions (finished work is kept)
- Export to calendar (.ics), JSON backup/import
- Installable PWA, works offline, data stays in your browser

## Run locally
No build step. `npx serve .` or open `index.html` through any static server.

## Deploy (Vercel)
1. Push this folder to GitHub (`studyradar`).
2. vercel.com → Add New Project → import the repo.
3. Framework Preset: **Other**. Build command: empty. Output directory: empty (root).
4. Deploy.

## Stack
Vanilla HTML, CSS, JavaScript. No dependencies.

## Roadmap
AI syllabus import, shared study groups, streaks, Tamil UI.

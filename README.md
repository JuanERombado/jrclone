# JRClone Autofill

Local-first Chrome extension MVP for broad job-application autofill.

## Feasibility

**Broad coverage is feasible. Truly universal coverage is not.**

What is realistic:
- one generic engine for common HTML forms
- heuristics based on labels, placeholders, names, and nearby text
- local profile + custom answer memory
- site-specific adapters later for Workday, Greenhouse, Lever, ICIMS, Taleo, etc.

What is not realistic for v1:
- perfectly handling every job site with zero tuning
- safely auto-submitting every form
- reliably solving custom widgets, uploads, or multi-step flows without adapters

## Current MVP

- Chrome Manifest V3 extension
- popup with **Start applying** button
- options page for local profile data and custom Q/A pairs
- content script that scans visible inputs / textareas / selects
- built-in field matching for common job-application questions
- summary of filled / skipped / unknown / errors
- local-only storage via `chrome.storage.local`

## Load locally

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select this repo folder
5. Open the extension options page and fill in your profile
6. Visit a job-application page and click **Start applying**

## Recommended architecture going forward

### Phase 1: Generic engine
- improve label extraction
- support radios / checkboxes / combobox widgets
- better unknown-question capture
- confidence scoring

### Phase 2: Site adapters
- Workday
- Greenhouse
- Lever
- ICIMS
- Taleo / Oracle
- SmartRecruiters

### Phase 3: Better feedback loop
- one-click "save this answer"
- per-site rules
- export / import profile
- resume-aware answers
- page run history

## Repo notes

This is intentionally plain HTML/CSS/JS so you can pull it onto your main machine and iterate fast in VS Code.

# harness

Rules for any AI agent working in this repo. AGENTS.md and CLAUDE.md point here.

## What this is

Stray is a small personal app for quickly capturing random thoughts, bugs, ideas, features, and feedback, organizing them, and leaving the thinking and action to me.

Full scope is in `v1.md`.

## Read first

- `v1.md`: what's in scope and what isn't
- `plumbing.md`: what's stored, how the Markdown is structured, and where the source of truth lives

## Stack

- App stack: Electron 44 (plain HTML/CSS/JS, no framework)
- Data: one Markdown file, `feedback.md`
- Database: none

## Where things live

- This repo: `stray/`
- Source of truth: `feedback.md` in the repo root
- Database: none
- `main/feedback-file.js`: parses and appends to `feedback.md` (all Markdown logic lives here)
- `main/main.js`: Electron main process, global hotkey, windows, file watching
- `window/`: the review window (`main.*`) and the capture window (`capture.*`)
- `test/`: tests for the Markdown logic

## Commands

- Install: `npm install`
- Run: `npm start`
- Test: `npm test`

## Rules

- Do not expand the product beyond `v1.md`.
- Do not add features because they seem useful or conventional.
- Do not turn this into a general-purpose feedback management system.
- Do not introduce a database in v1.
- Do not create duplicate storage for data already represented in the Markdown source of truth.
- Markdown is the source of truth. The UI is a view over it.
- Keep the Markdown format simple, human-readable, and manually understandable.
- Valid tags in v1 are only `bug`, `idea`, `feature`, and `feedback`.
- `bug`, `feature`, and `feedback` must belong to a project.
- `idea` may stand alone or belong to a project.
- Project names are plain text in v1.
- Do not automatically add capture dates. I enter the date manually in `M/D` format.
- Do not automatically summarize, interpret, prioritize, rewrite, merge, or act on captured information.
- Do not use an LLM on captured information unless I explicitly initiate that action.
- Do not automatically archive resolved feedback.
- Stray only holds unresolved feedback. I manually remove an item after I act on it.
- Do not add IDs, embeddings, hidden AI metadata, structured project objects, dedicated bug-reproduction records, or automatic timestamps in v1.
- Bug reproduction/context stays in the original note rather than a separate field.
- If the Markdown is malformed or a decision would require changing its structure, do not silently rewrite or redesign it.
- Preserve the original captured note as closely as possible.
- Do not make product decisions for me. The app organizes the information; I do the thinking.

## Don't build

- Anything under Won't do or Later in `v1.md`.

## When unsure

- Stop and ask.

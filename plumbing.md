# plumbing

## What this stores

Stray stores the note I captured, its tag, the date I entered, and whether it belongs to an existing project or stands alone as an idea.

The original note should stay as close as possible to what I entered.

## Sources of truth

- One Markdown file is the source of truth.
- The Markdown file lives inside the `stray` folder.
- The app reads from and writes to that file.
- There is no separate database copy.
- If the UI and Markdown ever disagree, the Markdown file wins.

## Tables

There is no database table in v1. The Markdown structure acts as the schema.

### feedback_item

One item is one captured thought.

| Field | Type | Required | Notes |
|---|---|---|---|
| date | text | yes | Entered manually in `M/D` format, like `10/4` |
| note | text | yes | The original captured thought |
| tag | enum | yes | `bug`, `idea`, `feature`, or `feedback` |
| project | text | conditional | Required for bug, feature, and feedback; optional for idea |

## Markdown structure

The file uses headings and bullet lists for structure.

Example:

```md
# Stray

## Ideas

- 10/4 — Build a tiny way to capture feedback from anywhere.

## my-app

### Bugs

- 10/4 — Save button clips on smaller windows.

### Features

- 10/4 — Add a way to export the list as plain text.

### Feedback

- 10/5 — The settings page is hard to find.

### Ideas

- 10/5 — Maybe add a dark mode.
```

The Markdown structure does most of the work:

- `## Ideas` holds standalone ideas.
- `## project-name` represents a project.
- `### Bugs`, `### Features`, `### Feedback`, and `### Ideas` represent tags inside a project.
- Each bullet is one feedback item.

## Relationships

- A project can have many feedback items.
- A bug belongs to one project.
- A feature belongs to one project.
- Feedback belongs to one project.
- An idea can belong to one project or exist without a project.
- Project names are plain text in v1.

## Rules

- Every feedback item must have exactly one tag.
- Valid tags are only:
  - `bug`
  - `idea`
  - `feature`
  - `feedback`
- Bugs must belong to a project.
- Features must belong to a project.
- Feedback must belong to a project.
- Ideas may stand alone or belong to a project.
- The capture date is entered manually.
- The app does not automatically add the date.
- Bug context stays inside the original note.
- There is no separate bug reproduction field in v1.
- When capturing a bug, I should describe what happened and where well enough that I can try to recreate it later.
- The app does not automatically interpret, summarize, rewrite, prioritize, merge, or act on a note.
- The app does not use an LLM on a note unless I explicitly tell it to.
- Stray only holds unresolved feedback.
- Once I act on an item, I manually remove it from the Markdown file.
- If an item caused a code change, I may preserve the original feedback in the commit message.
- Nothing is automatically archived.

## Computed, not stored

- Whether an item belongs to a project is determined by where it lives in the Markdown.
- The item's tag is determined by the Markdown section it lives under.
- Counts of bugs, ideas, features, or feedback are calculated when needed.
- Project groupings are calculated from the Markdown headings.
- UI sorting and grouping are derived from the file rather than saved separately.

## Won't store

- Database records.
- Separate IDs.
- Automatic timestamps.
- Structured project objects.
- Dedicated bug reproduction records.
- Resolved or archived feedback.
- Hidden LLM summaries.
- Embeddings.
- AI-generated metadata.
- Duplicate copies of the Markdown data.
- Custom tags in v1.

## Decisions

- The Markdown file is `feedback.md` in the repo root.
- If the file is malformed, the app lists the lines it can't read and blocks saving until I fix them by hand. It never rewrites the file.
- When I explicitly save into a project or tag section that doesn't exist yet, the app appends that `## project` / `### Tag` heading. New tag sections go in Bugs, Features, Feedback, Ideas order. That is the only structural change the app makes.
- New items are appended to the end of their section as `- M/D — note`.
- A multi-line note is stored as the bullet plus continuation lines indented two spaces. Blank lines inside a note are dropped.

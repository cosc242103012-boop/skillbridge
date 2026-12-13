# Course content

Course content lives here, separate from application code.

- `authoring/*.course.md` are the files you edit.
- `courses/*.json` are generated from them by `npm run content:build` (run inside `backend`) and are what the database seed loads.
- Once the app is running, admins can also edit every course from the browser (Admin dashboard, "Courses & lessons").

## File format
Sections start with a line beginning `:::`. Lesson text is ordinary Markdown, so code and quotes need no escaping.

```
:::course              slug, title, category, summary, difficulty, hours, badge, cover, roadmap (key: value lines)
:::overview            free text; a blank line starts a new paragraph
:::objectives          lines starting "- "
:::prereqs             lines starting "- "
:::module Title        optional first line "summary: ..."
:::lesson Title | 12   Markdown body; minutes after the bar
:::code python | Title code attached to the lesson above
:::exercise            the task text
:::starter             starter code for that exercise (optional)
:::hint                hint or solution note (optional)
:::quiz                questions for the stage:   Q: text / - wrong option / * correct option / > explanation
:::exam                same format, for the final exam
:::project mini|final | Title   brief text, then "- " lines for deliverables
:::resource docs | Title | https://...
```

Rules checked on build: every lesson needs 20+ characters, every question needs exactly one `*` option, at most one final project, URLs must be valid.
Markdown supported in lessons: headings, paragraphs, bold, `inline code`, links (http/https only), bullet and numbered lists, fenced code, and `> **Tip:**`, `> **Note:**`, `> **Warning:**` callouts. Raw HTML is shown as plain text.

## Skill assessments
`assessments/*.assessment.md` build into `assessment-data/*.json` with `npm run content:build` (inside `backend`), and the seed loads them.

```
:::assessment     slug, title, skill, description, minutes, pass (percent), course (recommended course slug)
:::questions
T: Topic name     applies to the questions below it (used for the per-topic breakdown)
Q: text           single choice: "- wrong" and "* correct" options, "> explanation"
QM: text          select all that apply: mark each correct option with "*"
QS: text          practical typed answer: accepted answers on lines starting "= "
| code line       optional code shown above the question
```
Typed answers are compared ignoring case and spaces, so list each genuinely different accepted form (for example `22` and `"22"`).

## Enrichment layer (Phase 9)
`content/enrichment/<course-slug>.json` maps an **exact lesson title** to extra Markdown (deeper explanation, common mistakes, self-check
questions) that `npm run content:build` appends to that lesson when it writes `content/courses/<slug>.json`. The authoring `.course.md`
files are never changed, the build is repeatable, and a title that matches no lesson fails the build. All 128 lessons (15 courses) are enriched.
Videos: set a lesson's video link in the admin lesson editor (YouTube, Vimeo or a direct https .mp4/.webm). Existing databases are not
refreshed by the seed (it skips existing courses).

## Updating an existing database (Phase 10)
`npm run content:refresh` (from the project root) prints which lessons would be updated and changes nothing. `npm run content:refresh -- --apply` performs it. Only lessons whose text is still the untouched starter text are rewritten; lessons an administrator edited are skipped and listed; progress, enrolments and certificates are never touched. `npm run content:check-videos` checks every lesson video link against YouTube/Vimeo (needs network); no lesson has a video yet.

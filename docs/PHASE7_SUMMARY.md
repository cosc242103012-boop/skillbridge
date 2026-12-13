# Phase 7 Summary: Candidate search, moderation, verification, AI assistant and skill recommendations

Scope as instructed by the owner. (The plan spreadsheet and the Phase 6 status file listed the AI features under Phase 8; they were moved into Phase 7 on request.)

## Employer verification (feature 23)
- Employers complete their company profile (name, website, description), then submit evidence. One open request at a time (enforced by a unique database key as well as in code), at most 3 requests in 30 days.
- Admins work a queue, oldest first, with evidence: whether the contact email's domain matches the company website, a warning for free mailboxes (gmail and similar), and a flag if the profile changed after the request was sent. They approve, or reject with a reason the employer sees. Two admins acting at once: the second gets a clear 409.
- Admins can also verify an employer directly, or remove the badge, always with a written reason; both leave an audit record and notify the employer.
- **Changing the company name or website of a verified company removes the badge** until an admin reviews it again. Employers cannot set the badge themselves.
- The badge shows next to listings. Unverified employers can still post, with an "Unverified" label (decision kept from Phase 6; see Open decisions).

## Admin job listings moderation (feature 24)
- Students can report a listing (scam, misleading, discriminatory, duplicate, other). One report per student per listing, 10 reports a day per student. Admins are alerted when a listing reaches 3 open reports.
- Admins see all listings (reported first), the reports, and can **remove** (hidden from the public like a draft, applications kept), **close**, or **restore**, or **dismiss** reports. Removing or closing needs a written reason the employer receives. Reports are resolved automatically when an admin acts.
- A removed listing cannot be reopened by the employer (closing then reopening does not get around it); the employer can still edit it, and sees the moderator's note.
- Removed listings disappear from search, detail pages, applying, saving, and from the assistant's and recommender's data.

## Employer candidate search (feature 16)
- **Consent first:** students appear only after switching on "Let verified employers find me" (off by default). Suspended accounts never appear. Turning it off removes the student from search, saved lists and new invitations at once.
- **Verified employers only,** enforced in the service (losing the badge ends access immediately).
- Filters: keywords, must-have skills (all required, aliases understood: "HTML" finds "HTML & CSS"), minimum level, assessed-skills-only, location, education, open to work; optional ranking by fit with one of the employer's own listings. At most 24 per page and 20 pages, and a rate limit, to prevent bulk harvesting.
- **No email or contact detail is ever returned.** Employers contact students by invitation: 20+ characters, optionally about one of their open listings, one per student per 14 days, 20 a day per employer. The student gets a notification and an Invitations tab where they can mark read or dismiss.
- Candidate detail page, saved candidates with private notes.

## AI career assistant (feature 18)
See `AI_SETUP.md`. Free by default (built-in guidance), optional OpenAI-compatible provider (Ollama or any free tier you choose). Conversations are saved per student, deletable, labelled by source. Daily and burst limits. Crisis messages are never sent to a provider. Text from other users goes into prompts only as flattened single lines with angle brackets removed, inside a data block the model is told to treat as data.

## AI-based skill recommendations (feature 19)
An explainable engine, not a black box: demand in open listings, skills that appear next to skills the student already has, the core skills of a chosen (or closest-fitting) role, and low self-rated skills that listings ask for. Each suggestion lists its reasons, the match improvement it would give on real listings, and only courses and assessments that exist. For skills with no SkillBridge course (Git, TypeScript, Figma, design systems) it says so and suggests a practice project instead of inventing a course. A test proves every skill-to-course link is backed by the course text.

## Also changed
Dashboards: admin gets Employers and moderation panels; employer gets a Verification panel and live candidate search; student gets live recommendations, assistant, invitations, discoverability controls and a report button on listings. Dashboard links with `#section` now scroll to the section. `VerifyRes` (Phase 5) type made narrowable.

## Database changes
New: `ListingReport`, `EmployerVerification`, `CandidateInvite`, `SavedCandidate`; new fields on `Opportunity` (moderation), `StudentProfile` (discoverable), `AiConversation` (updatedAt); enums for moderation, reports, verification, invitations. All additions to existing tables are optional or have defaults, so the migration is safe on a database that has data. See DATABASE_SETUP.md.

## Open decisions for you
1. Hold listings from unverified employers until approved, or keep showing them with a label? (Unchanged: label.)
2. Should the admin be able to edit an employer's listing text? (Not built on purpose: admins remove, close or restore.)
3. Do you want a real provider connected for the assistant, and which? (Nothing is connected by default.)

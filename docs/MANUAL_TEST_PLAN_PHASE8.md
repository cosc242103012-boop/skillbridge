# Manual test plan: Phase 8

Run after the migration and `npm run db:seed`. Use the admin account (email and password from your `.env`) and the demo student (student@skillbridge.local, password `SEED_DEMO_PASSWORD`). Each step says what you should see; tell me anything that differs.

## A. Home page tiles
1. Open the home page, scroll to the feature strip. Hover each tile: the first five lift and highlight; **Community** is a plain tile.
2. Click **AI Career Assistant** while logged out: you are sent to log in; after logging in as the student you can reach `/student/assistant`. Check the other four: Skill Assessments, Learning Roadmap (courses), Portfolio Builder, Job & Internship. Tab through the strip with the keyboard: each linked tile shows a focus ring.

## B. Assistant labels (no provider configured)
1. Student, AI assistant: banner says **Built-in guidance**. Ask "What should I learn next?": the answer carries the "Built-in guidance" badge and no provider note.

## C. Admin AI panel without a provider
1. Admin dashboard, **AI assistant** (left menu). It says "Built-in guidance only", lists the four supported providers, **Test connection** is disabled with an explanation. Usage shows the student's question and zero provider answers; the daily chart has one bar per day of the period. Switch the period to 14 and 30 days.

## D. Connecting a provider and fallback (needs Ollama or a free key; see docs/AI_SETUP.md)
1. Set `AI_PROVIDER`, `AI_MODEL` (and key or address if needed), restart the backend. Panel says "Provider connected", shows the model, **Healthy**. Press **Test connection**: success with a response time. Press it 7 times quickly: the 7th says to wait a minute.
2. Student: ask a question. Badge says **AI answer**.
3. Break the provider (stop Ollama, or set a wrong model or key) and ask 3 questions: each is answered with **Built-in guidance** plus a short sentence ("could not answer"). Ask a 4th: answered **instantly**, with "paused for a minute". The chat banner mentions the pause; the admin panel shows **Paused, retry in N s** and a failure count.
4. Wait a minute, fix the provider, ask again: **AI answer** returns; the panel says Healthy. Usage shows the failures with their reasons and a failure rate.
5. Confirm in the browser network tab that **no response contains your API key or provider address**.
6. Send a message about wanting to die: fixed supportive answer, built-in label, and the provider is not called (check the provider's log or the panel's AI-answer count).

## E. Assessment editor (Admin dashboard, "Skill assessments")
1. The 8 seeded assessments are listed with status, question count, attempts. **New assessment**: leave things empty and press Create: highlighted errors appear next to the exact fields (and "at least 5 questions" if you delete some). Fill it in with 5 questions of each type: single choice (select one answer), multiple select (tick 2 or more but not all), short answer (accepted answers one per line). Create: it is a **draft** and not visible to students at `/assessments`.
2. Reopen it, reorder questions with the arrows, duplicate one, delete one, add an option, remove an option (the correct marks stay on the right options). Type in a question field for a while: the cursor must not jump or the field lose focus.
3. Publish: it appears for students. Take it as the student; the result and the skill level work as for other assessments.
4. Edit a published assessment that has an attempt: a yellow note explains that past results are kept. Reword a question and save; the student's history is unchanged. Try to change the address: the field is disabled.
5. Delete: the button is missing for assessments with attempts ("archive instead"). Archive it: it disappears for students. Delete a draft with no attempts: it is removed.
6. Make a draft with a related course address that does not exist: error on that field. Try to publish a draft with fewer than 5 questions: refused with highlighted fields.

## F. Access control
1. As a student or an employer, open `/admin`: redirected. API (network tab or curl with a student cookie): `GET /api/admin/ai/status`, `POST /api/admin/ai/test`, `GET /api/admin/assessments` all return 403; logged out they return 401.
2. Admin dashboard left menu: all 9 items scroll to their panels, including Skill assessments and AI assistant.

## G. Responsive and motion
At 360, 768 and 1280 px: the AI panel (tiles wrap, chart readable), the assessment editor (question fields stack, the sticky save bar does not cover the last question), the home tiles (1, 2 and 3 columns). Keyboard only through the editor (arrows, options, save). Reduced-motion setting on: nothing essential depends on animation.

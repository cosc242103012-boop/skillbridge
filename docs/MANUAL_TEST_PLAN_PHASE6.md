# Manual test plan: Phase 6

Run after `npm install` (backend and frontend), the migration, and `npm run db:seed`. Use three browser profiles (or a private window) for student, employer and logged-out. Each step says what you should see; tell me anything that differs.

## A. Browsing (logged out)
1. `/jobs`: 5 listings from "Demo Company", a category chip row, search, work-mode and sort selectors. `/internships`: 3 listings.
2. Type `react` in search: only matching listings remain after a short pause; the URL gains `?q=react`. Reload: the filter is kept. Clear filters returns all.
3. Choose "Remote": only remote roles. Sort "Closing soonest" reorders. Sort has no "Best skill match" option when logged out.
4. Open a listing: details, skills, "Log in to apply". The "Verified employer" label shows (the demo employer is verified).
5. Open `/jobs/not-a-real-id`: a friendly "does not exist" message, not a crash.
6. `/projects`: shows the demo portfolio's two projects; technology chips filter them; the home page "Selected student work" shows them too.
7. `/portfolio/demo-student`: public page with skills, projects, no email anywhere.

## B. Student applies (student@skillbridge.local)
1. `/jobs` now offers "Best skill match"; cards show a match percentage; bookmark a listing (it fills in). Reload: still saved.
2. Open "Junior Frontend Developer": your matching skills are highlighted green, missing ones are listed. Write a note, keep "share my portfolio" ticked, Apply. Confirmation appears and the panel now shows "Submitted".
3. Apply again (second tab): refused with "already applied". Open `/student/applications`: the application shows a progress bar; "Saved" tab lists your bookmark.
4. Withdraw it (confirm). Status becomes Withdrawn. Open the listing: you can apply again.

## C. Employer (employer@skillbridge.local)
1. Bell icon: "New application" notification (and one for the withdrawal). Dashboard → "Manage listings".
2. Open applicants for the listing: the applicant card shows skill match, email, your note, a "View portfolio" link, status filter counts.
3. Move the application to Shortlisted with a private note. The student's bell shows "was shortlisted"; the note is **not** visible to the student.
4. Try moving Shortlisted → Offered directly: not offered in the list (Interview first). Move to Interview, then Offered; after "Offer made" no further moves are offered.
5. New listing: submit empty (field errors); internship without duration (error); a deadline in the past (error); valid one with "Save as draft": it is not on `/jobs`. Publish it: it appears. Close it: it disappears from `/jobs` but stays in your list; Reopen.
6. A listing with applications shows no Delete button (close instead). One without can be deleted.
7. Log in as a second employer account (register one): you cannot see the first employer's listings; opening their applicants URL shows "not found".

## D. Portfolio builder (student)
1. `/student/portfolio`: strength bar and checklist. Settings: change the address to one that is taken (use `demo-student` from another account) → "That address is taken". Use an invalid one like `A B` → format message.
2. Add a project with `javascript:alert(1)` as the live link → rejected. Add a valid one with technologies `React, react, Node`: shows `React · Node` (duplicates merged).
3. Feature 3 projects; the 4th is refused. Reorder with the arrows; reload keeps the order.
4. If you finished a course project, "Import a finished course project" lists it; import once; it no longer appears; importing is refused a second time.
5. Skills: add, change levels, save. A skill earned by an assessment shows "assessed" and cannot be edited or removed.
6. Untick "Publish": `/portfolio/<slug>` in a private window → "does not exist or is not public"; in your own session you see a banner "Only you can see this page". The project disappears from `/projects`.
7. With the portfolio private, apply to a listing with "share my portfolio" ticked: the employer's "View portfolio" link opens it. Apply to another listing with it unticked: the employer sees "No portfolio shared" and the direct URL gives 404 to that employer.

## E. Responsive and motion (the part never run)
1. At 360 px, 768 px and 1280 px: jobs grid (1 → 2 columns), detail page (apply panel moves below), builder forms (single column), applicants cards, project action buttons wrap without overflow.
2. Keyboard only: tab through filters, cards, the apply form, the builder's project actions (all have names), and the pager. Focus is always visible.
3. Turn on "reduce motion" in your OS: cards and reveals still appear, without sliding.
4. Slow network (browser devtools "Slow 3G"): skeletons show while loading; an error message appears, not a blank page, if the API is stopped.

## F. API spot checks (browser network tab or curl with your cookie)
1. `GET /api/opportunities?pageSize=500` → 400. `?type=volunteer` → 400.
2. Logged out, `POST /api/opportunities/<id>/apply` → 401. As an employer → 403.
3. As student: `PATCH /api/employer/applications/<id>` → 403.
4. `GET /api/portfolio/public/<private slug>` logged out → 404 with the same body as a slug that does not exist.

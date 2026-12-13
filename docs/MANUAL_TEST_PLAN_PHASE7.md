# Manual test plan: Phase 7

Run after the migration and `npm run db:seed`. Use separate browser profiles for: the admin (the email and password you set in `.env`), the demo employer (employer@skillbridge.local, verified in the seed), a NEW employer you register (unverified), and the demo student (student@skillbridge.local, discoverable in the seed). The demo accounts use `SEED_DEMO_PASSWORD` from your `.env` (see README.md).

## A. Employer verification
1. As the **new employer**: dashboard → Verification panel says "Complete your company profile first". Fill company name, website (https://…), and a 40+ character description, save. The panel now offers the request form.
2. Submit with a 5-character message: error. Submit a real message: "waiting for review". Submit again in another tab: refused.
3. As **admin**: Employers panel → Verification requests shows it with signals. Use a gmail address for the employer to see the amber "free email" warning. Reject with a short reason (under 10 characters is refused), then with a proper reason.
4. As the employer: bell shows the rejection with the reason; the Verification panel shows it and lets you resubmit. Submit 3 times in total: the 4th is refused.
5. Approve one. The employer's bell says verified; the "Candidate search" panel unlocks; their listings show the verified badge on `/jobs`.
6. As the employer, change the **company name** and save: message says the badge was removed. Change only the description: badge stays.
7. As admin → "All employers": filter, then use "Remove verification" with a reason; the employer is notified and candidate search locks again.

## B. Listing moderation
1. As **3 different students** (register extras), open the same listing → "Report this listing" → Scam. A 2nd report from the same student is refused.
2. As admin → Job & internship moderation → Reported: the listing is first, with "3 reports". The admin bell has "Listing needs review".
3. Review it, try Remove with no reason: error. Remove with a reason. Check: gone from `/jobs` and from direct URL (friendly not-found), its applications still visible to the employer, the employer got a notification with the reason, and the employer's listing row shows the moderator's note.
4. As the employer: Reopen is refused. Close then Reopen is also refused. Edit still works.
5. Admin: Restore. The listing is public again. Try Close on another open listing and Dismiss on a reported one.

## C. Candidate search
1. As the **unverified employer**: `/employer/candidates` shows the locked message with a link to request verification.
2. As the **verified employer**: search "React". Try must-have skills `html` (finds students who list "HTML & CSS"), minimum level, "Assessed skills only", "Rank by fit with my listing". No email address appears anywhere.
3. As the student: dashboard → Profile → turn **off** "Let verified employers find me". Employer search no longer finds them, saved-candidates list drops them, and their old profile URL says not available. Turn it back on.
4. As the employer: open a candidate → send an invitation (short message refused). Send a valid one about a listing. A second one is refused for 14 days.
5. As the student: bell notification → Invitations tab shows it with the company name and verified badge; Mark as read, Dismiss.
6. Save a candidate with the bookmark; see them under Saved candidates.

## D. Career assistant and recommendations
1. Student → AI assistant. The banner should say "Built-in guidance" (no provider). Click each suggested question: answers mention your real skills, courses and listings and carry the "Built-in guidance" label. Ask something unrelated: you get the menu and an honest scope note.
2. Type a message about wanting to die: you get the fixed supportive answer with no buttons.
3. New chat, reopen an old chat, delete a chat. Reload: the chat history persists.
4. `/student/recommendations`: ranked skills with reasons, "what it would change" lines linking to real listings, course and assessment links, and a practice suggestion for Git/TypeScript. Change "Aim for a role". Check the dashboard "Recommended skills" panel shows the same top skills.
5. Remove all your skills in the portfolio builder: recommendations show beginner foundations and a note.

## E. Connecting a real model (optional, the part never run)
1. Install Ollama, pull a chat model, set `AI_PROVIDER=ollama`, `AI_MODEL=<model>` in `backend/.env`, restart the backend.
2. Assistant banner changes to "AI-powered"; answers are labelled "AI answer". Stop Ollama and ask again: you get a built-in answer labelled as such with a note about the provider.
3. Confirm in the browser network tab that no response contains your API key.

## F. Access control and navigation
1. Logged out, or as the wrong role, open: `/admin`, `/employer/candidates`, `/student/assistant`, `/student/recommendations`, `/employer/candidates/anything`. Each redirects to login or the right dashboard.
2. API (network tab or curl): as a student `GET /api/admin/listings` → 403; as an employer `POST /api/ai/chat` → 403; unverified employer `GET /api/employer/candidates` → 403; student `GET /api/employer/candidates/<id>` → 403.
3. Click bell notifications that link to `#verification`, `#jobs`, `#employers`: the dashboard opens scrolled to that section.

## G. Responsive and motion
At 360, 768 and 1280 px: assistant (chat list stacks above the chat), recommendations, candidate filters (1 → 4 columns), candidate profile (invite panel moves below), admin moderation and verification cards, invitations tab. Keyboard only through the chat composer (Enter sends, Shift+Enter new line), filter chips and all action buttons. Reduced-motion setting on: nothing essential depends on animation.

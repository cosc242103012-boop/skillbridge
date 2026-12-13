:::course
slug: full-stack-development
title: Full Stack Development
category: Development
summary: Ship complete products from database to browser.
difficulty: advanced
hours: 30
cover: https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=900&q=70
roadmap: Four stages: architecture and planning, connecting frontend and API, authentication and data, then deployment and a capstone product.
:::overview
Full stack developers take a feature from idea to production. This path assumes you know the basics of frontend and backend and focuses on what connects them: architecture, data flow, authentication, quality and deployment.
:::objectives
- Plan an application's data, API and screens before coding
- Connect a React frontend to an Express and PostgreSQL backend
- Implement secure authentication with roles
- Handle errors, loading states and validation across both sides
- Deploy and configure an application for production
- Deliver a complete capstone product
:::prereqs
- JavaScript, React and Node.js basics
- Basic SQL

:::module Architecture and Planning
summary: Turn an idea into data models, routes and screens.
:::lesson From idea to plan | 14
Start with users and their goals. Write user stories ("As a student I can resume my course"), then list the **data** (entities and relationships), the **API** (routes and who may call them) and the **screens**. Choose the smallest version that delivers value, called the minimum viable product, and decide what to leave out.
:::exercise
Pick an app idea. Write five user stories, then sketch its tables, ten API routes and the main screens.
:::lesson Project structure and conventions | 14
Use a monorepo with `frontend` and `backend` folders, a shared naming style, and one README that explains setup. Keep layers separate: routes call services, services call the database. Use the same validation rules on both sides where you can, and agree on a single JSON error shape.
:::code text | A clear structure
my-app/
  backend/
    prisma/schema.prisma
    src/routes/  src/services/  src/middleware/
  frontend/
    src/pages/  src/components/  src/lib/api.ts
  README.md
:::exercise
Create the folder structure for your app and write a README with the steps to run both parts.
:::quiz
Q: What is a minimum viable product?
* The smallest version that delivers real value
- A product with every feature
- A prototype drawing
> MVP focuses effort on what matters first.

Q: What should you design first?
* The data and who can do what
- The colors
- The logo
> Data and permissions shape everything else.

Q: Why keep routes, services and data access separate?
* Each layer can change and be tested independently
- It makes files longer
- Frameworks require it
> Separation reduces coupling.

:::module Frontend and API Integration
summary: One typed API client, consistent states and error handling.
:::lesson A single API client | 14
Wrap `fetch` in one function that sends cookies, sets headers, parses JSON and turns failures into one error type. Every screen then handles loading, success and error the same way. In development, proxy `/api` to the backend so the browser sees one origin and cookies work without CORS trouble.
:::code typescript | An API helper
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function api<T>(path: string, body?: unknown, method = "GET"): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: body !== undefined && method === "GET" ? "POST" : method,
    credentials: "include",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? "Something went wrong");
  return data as T;
}
:::exercise
Add a useApi hook on top of the helper that returns data, error, loading and a reload function.
:::lesson Forms, validation and optimistic updates | 14
Validate on the client for quick feedback and on the server for safety, and show server field errors next to the fields. For actions like marking a lesson complete, you can **update the screen optimistically** and roll back if the request fails, which feels instant to users.
:::exercise
Implement a Mark complete button that updates immediately and reverts with a message if the API call fails.
:::quiz
Q: Why proxy /api to the backend in development?
* The browser sees one origin, so cookies work without CORS issues
- It makes the app faster
- It encrypts requests
> A proxy avoids cross-origin complications.

Q: What is an optimistic update?
* Updating the screen before the server confirms, and reverting on failure
- Ignoring errors
- Caching forever
> It makes interfaces feel fast.

Q: Where should server validation errors be shown?
* Next to the fields they belong to
- Only in the console
- In an alert for every field
> Clear placement helps users fix them.

:::module Authentication, Data and Security
summary: Sessions, roles, data ownership and safe defaults.
:::lesson Sessions, roles and protected routes | 14
Use an httpOnly session cookie, a `/me` endpoint to learn who is signed in, and a `ProtectedRoute` component on the frontend. The frontend guard only improves the experience; the **backend must enforce** every rule. Return 401 when logged out and 403 when the role is wrong.
:::code jsx | A protected route
function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}
:::exercise
Add an admin-only page and prove with a request from outside the browser that the API also rejects a student.
:::hint
Log in as a student, copy the cookie, and call the admin endpoint with curl. You should get a 403.
:::lesson Data ownership and safe defaults | 14
Every query for private data must include the owner, such as `where: { userId }`. Select only the fields you need so you never return password hashes. Rate-limit login, limit request sizes, set security headers and keep dependencies updated.

Write the owner check once in a helper and reuse it everywhere, so no route can forget it. Log security events such as failed logins, but never log passwords or tokens.
:::code javascript | Scoped query
const application = await prisma.application.findFirst({
  where: { id, opportunity: { employerId: req.employer.id } },
  select: { id: true, status: true, user: { select: { fullName: true } } },
});
if (!application) return res.status(404).json({ error: "Not found" });
:::exercise
Review three of your routes and list which user fields each one returns. Remove anything not needed.
:::quiz
Q: Who enforces authorization rules?
* The backend, on every request
- The frontend only
- The database client
> Frontend guards are convenience only.

Q: What should a query for private data always include?
* The owner's id in the filter
- A random number
- A sort order
> Scoping prevents one user reading another's data.

Q: Which fields should an API never return?
* Password hashes
- Display names
- Course titles
> Select only what the client needs.

:::module Deployment and Capstone
summary: Prepare for production and deliver a finished product.
:::lesson Preparing for production | 14
Move all settings to environment variables. Build the frontend into static files and serve them from a CDN or static host; run the backend on a host that supports Node.js. Run migrations before starting the new version, enable HTTPS, set `secure` cookies, add logging and a health check, and keep a backup of the database.
:::code bash | A release checklist
npm run build
npx prisma migrate deploy
NODE_ENV=production node dist/server.js
curl https://your-api.example/api/health
:::exercise
Write a deployment checklist for your app, including environment variables, migrations and a rollback plan.
:::lesson Delivering the capstone | 20
Build the capstone in slices: one complete user flow at a time, from database to screen. After each slice test it as a real user, fix issues and commit. Finish with a README, seeded demo data, screenshots and a short write-up of the decisions you made and what you would improve.
:::exercise
List the first three vertical slices of your capstone and the acceptance test for each.
:::quiz
Q: When should database migrations run during a release?
* Before the new version starts serving requests
- Never
- After deleting the database
> The code expects the new schema.

Q: What is a vertical slice?
* One complete flow from database to screen
- Only the frontend
- Only the styling
> Slices deliver usable value early.

Q: Which cookie flag requires HTTPS?
* Secure
- HttpOnly
- Path
> Secure cookies are sent only over HTTPS.

:::project mini | Authenticated notes app
Build a small app where users sign up, log in and manage their own private notes through a React interface and an Express API.
- Signup, login and logout
- Notes scoped to the signed-in user
- Loading, error and empty states
:::project final | Capstone product
Design, build and deploy a complete product of your choice with at least two user roles, a relational database, secure authentication and a responsive interface.
- A written plan with data model, routes and screens
- Role-based authorization enforced on the backend
- Migrations and seed data
- Automated tests for key logic
- A live deployment and a README
:::resource docs | The Twelve-Factor App | https://12factor.net/
:::resource docs | Prisma documentation | https://www.prisma.io/docs
:::resource docs | OWASP Top Ten | https://owasp.org/www-project-top-ten/
:::exam
Q: Where must authorization rules be enforced?
* On the backend
- Only in the browser
- Nowhere
> The backend is the source of truth.

Q: What does a /me endpoint do?
* Returns the currently signed-in user
- Deletes the user
- Lists all users
> The frontend uses it to restore the session.

Q: Why use environment variables for settings?
* So secrets and settings stay out of the code
- To slow the app
- They are required by React
> Different environments need different values.

Q: What is the benefit of building in vertical slices?
* You get a working flow early and can test it
- You write less code
- You skip planning
> Early feedback reduces risk.


:::course
slug: backend-development
title: Backend Development
category: Development
summary: Design APIs, services and secure server-side logic.
difficulty: intermediate
hours: 16
cover: https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=900&q=70
roadmap: Four stages: servers and Express, REST API design and validation, authentication and security, then databases, testing and deployment.
:::overview
Backend developers build the part of an application users never see: the API, the business rules, the data storage and the security. This path uses Node.js, Express and PostgreSQL to build a real, secure API.
:::objectives
- Explain what happens between a request and a response
- Build routes and middleware with Express
- Design RESTful APIs with validation and clear errors
- Implement authentication and role-based authorization safely
- Use a relational database from code
- Test and deploy an API
:::prereqs
- JavaScript fundamentals
- Basic SQL knowledge helps

:::module Servers and Express
summary: How requests flow through a server and how Express organises them.
:::lesson The request and response cycle | 12
A server listens on a port and turns each **request** (method, URL, headers, body) into a **response** (status code, headers, body). Express routes requests by method and path and runs **middleware** functions in order. Each middleware can read the request, change it, end the response or call `next()`.
:::code javascript | Routes and middleware
import express from "express";
const app = express();

app.use(express.json());
app.use((req, res, next) => {
  console.log(req.method, req.url);
  next();
});

app.get("/api/health", (req, res) => res.json({ status: "ok" }));

app.listen(4000);
:::exercise
Add a middleware that measures how long each request takes and logs it with the route.
:::hint
Record Date.now() at the start and listen for the response's finish event to log the difference.
:::lesson Project structure and configuration | 12
Separate routes, business logic and data access so each can change independently. Read configuration from **environment variables** and validate them when the app starts, so a missing secret stops the server immediately instead of failing later. Never commit secrets.
:::code javascript | Validated configuration
const required = ["DATABASE_URL", "SESSION_SECRET"];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing environment variable: ${key}`);
    process.exit(1);
  }
}
:::exercise
Create a config module that reads PORT (default 4000) and DATABASE_URL and fails fast when DATABASE_URL is missing.
:::quiz
Q: What does middleware do in Express?
* Runs between the request and the final handler and can call next()
- Stores data in the database
- Renders HTML only
> Middleware forms a pipeline.

Q: Where should secrets be stored?
- In source code
* In environment variables
- In the README
> Keep secrets out of the repository.

Q: Why validate configuration at startup?
* To fail fast if something important is missing
- To speed up requests
- To hide errors
> Early failure is easier to diagnose.

:::module REST API Design and Validation
summary: Resources, methods, status codes and validating every input.
:::lesson Designing RESTful endpoints | 12
Name endpoints after **resources** (nouns): `/courses` and `/courses/42`. Use GET to read, POST to create, PUT or PATCH to update and DELETE to remove. Return meaningful status codes: 200 OK, 201 Created, 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 409 Conflict. Return errors as JSON in one consistent shape.
:::code javascript | A consistent error shape
function notFound(res, what) {
  return res.status(404).json({ error: `${what} not found` });
}

app.get("/api/courses/:id", async (req, res) => {
  const course = await findCourse(req.params.id);
  if (!course) return notFound(res, "Course");
  res.json(course);
});
:::exercise
Design the endpoints for a library API: books, members and loans. List the method, path and status codes for each.
:::lesson Validating input | 12
Never trust data from the client. Validate type, length, format and allowed values on the server, and return a 400 with field-level messages. A schema library such as Zod makes this short and keeps rules in one place. Reject unknown fields so clients cannot set values you did not expect.
:::code javascript | Schema validation with Zod
import { z } from "zod";

const createCourse = z.object({
  title: z.string().trim().min(3).max(120),
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]),
}).strict();

app.post("/api/courses", (req, res) => {
  const result = createCourse.safeParse(req.body);
  if (!result.success) return res.status(400).json({ error: "Invalid data", fields: result.error.flatten().fieldErrors });
  res.status(201).json(result.data);
});
:::exercise
Add validation to a signup route: email format, password length of at least 8, and a name of 2 to 100 characters.
:::quiz
Q: Which status code means a resource was created?
- 200
* 201
- 204
> 201 Created is the standard response to a successful POST.

Q: Why validate on the server even if the form validates?
* Anyone can send requests without using your form
- Servers are stricter
- It is optional
> Server validation protects your data.

Q: Which is a good REST path?
- /getCourses
* /courses
- /doCourseListing
> Use nouns and let the HTTP method express the action.

:::module Authentication and Security
summary: Hash passwords, manage sessions and enforce roles.
:::lesson Passwords and sessions | 14
Store only **salted hashes** made with a slow algorithm (scrypt, bcrypt or argon2). On login, compare the password with the hash, then create a **session**: a long random token. Store only a hash of the token on the server and send the token in an `httpOnly`, `SameSite` cookie so page scripts cannot read it. Return the same error for a wrong password and an unknown email.
:::code javascript | Hashing with Node's scrypt
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export function hashPassword(password) {
  const salt = randomBytes(16);
  const key = scryptSync(password, salt, 64);
  return `${salt.toString("hex")}:${key.toString("hex")}`;
}

export function verifyPassword(password, stored) {
  const [saltHex, keyHex] = stored.split(":");
  const key = scryptSync(password, Buffer.from(saltHex, "hex"), 64);
  return timingSafeEqual(key, Buffer.from(keyHex, "hex"));
}
:::exercise
Write a login route that returns the same message for a wrong password and an unknown email.
:::lesson Authorization and common attacks | 14
**Authorization** answers "what may this user do?" Check the role and ownership on the server for every protected route, for example that an employer can only see their own applicants. Defend against common attacks: use parameterized queries to stop SQL injection, rate-limit login attempts, and restrict cross-origin requests with CORS and an origin check.
:::code javascript | Role check middleware
export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: "Please log in." });
  if (!roles.includes(req.user.role)) return res.status(403).json({ error: "Not allowed." });
  next();
};

app.get("/api/admin/users", requireRole("ADMIN"), listUsers);
:::exercise
Write a query that fetches an application only if it belongs to the logged-in employer's own listing.
:::hint
Include the employer id in the WHERE clause or join, and return 404 when no row matches.
:::quiz
Q: How should a session token be sent to the browser?
* In an httpOnly cookie
- In localStorage
- In the page URL
> httpOnly cookies cannot be read by scripts.

Q: What stops SQL injection?
* Parameterized queries
- Longer passwords
- HTTPS alone
> Parameters keep data separate from SQL code.

Q: What is the difference between 401 and 403?
* 401 means not logged in, 403 means logged in but not allowed
- They are the same
- 403 means the page is missing
> Authentication versus authorization.

:::module Databases, Testing and Deployment
summary: Persist data, test the API and ship it.
:::lesson Using PostgreSQL from code | 14
Use a connection pool and an ORM or query builder such as Prisma. Keep database access in one layer so routes stay thin. Use **transactions** when several writes must succeed together, and add indexes for columns you filter on. Use migrations so every environment has the same schema.
:::code javascript | A transaction with Prisma
const [order] = await prisma.$transaction([
  prisma.order.create({ data: { userId, total } }),
  prisma.product.update({ where: { id: productId }, data: { stock: { decrement: 1 } } }),
]);
:::exercise
Write a function that enrolls a student and increments a course's student count in one transaction.
:::lesson Testing and deploying | 14
Test business logic with fast unit tests and the API with a few integration tests against a test database. Keep tests independent. To deploy: set environment variables on the host, run migrations, use HTTPS, turn on logging, and add a health route that checks the database.
:::code javascript | A health route
app.get("/api/health", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", database: "connected" });
  } catch {
    res.status(503).json({ status: "error", database: "unreachable" });
  }
});
:::exercise
Write two tests for a function that calculates course progress, including an empty course.
:::quiz
Q: Why use database migrations?
* So every environment gets the same schema changes
- To delete data
- To speed up the browser
> Migrations make schema changes repeatable.

Q: When should a transaction be used?
* When several writes must all succeed or all fail
- For every read
- Never
> Transactions keep data consistent.

Q: What is a health route for?
* Letting monitors check the app and database are working
- Rendering the homepage
- Logging users in
> Monitoring depends on a simple, reliable check.

:::project mini | Todo REST API
Build an API for todos with create, list, update and delete, input validation and correct status codes.
- Express routes with Zod validation
- Consistent JSON error shape
- A health route
:::project final | Learning platform API
Build a secured API with signup and login, roles (student and admin), courses CRUD for admins, and enrollment for students, backed by PostgreSQL.
- Password hashing and httpOnly session cookie
- Role-based authorization on every route
- Migrations and seed data
- Tests for authentication and authorization
- A README with setup steps
:::resource docs | Express guide | https://expressjs.com/en/guide/routing.html
:::resource docs | Node.js learning guides | https://nodejs.org/en/learn
:::resource docs | OWASP Cheat Sheet Series | https://cheatsheetseries.owasp.org/
:::exam
Q: Which HTTP method should update part of a resource?
* PATCH
- GET
- TRACE
> PATCH applies partial updates.

Q: What is the safest way to store a password?
* A salted hash from a slow algorithm
- Plain text
- Base64
> Hashing is one-way and slow hashes resist guessing.

Q: What should an API do with invalid input?
* Reject it with a 400 and clear field errors
- Accept it anyway
- Crash
> Validate and explain what is wrong.

Q: Why must authorization be enforced on the server?
* Clients cannot be trusted
- Servers are faster
- Browsers forbid it
> Anything in the browser can be changed.


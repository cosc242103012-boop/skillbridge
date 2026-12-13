:::assessment
slug: backend-api-security
title: Backend APIs and Security
skill: Backend & APIs
description: HTTP and REST, Express middleware, authentication and common security practices.
minutes: 15
pass: 60
course: backend-development
:::questions
T: HTTP and REST
Q: Which status code means a resource was created?
- 200
* 201
- 204
- 301
> 201 Created is the standard response to a successful POST that creates something.

Q: Which HTTP method should be used to read data without changing it?
* GET
- POST
- PUT
- DELETE
> GET is safe and should not change data.

Q: Which status code means the user is logged in but not allowed to do this?
- 401
* 403
- 404
- 500
> 401 means not authenticated; 403 means authenticated but forbidden.

T: Security
Q: How should passwords be stored?
- Encrypted with a key kept in the app
- As plain text
- As a fast hash such as MD5
* As salted hashes from a slow algorithm such as bcrypt or scrypt
> Slow, salted hashes resist guessing and cannot be reversed.

Q: Where should a session token be kept so page scripts cannot read it?
- localStorage
- A JavaScript variable
* An httpOnly cookie
- The page URL
> httpOnly cookies are not visible to JavaScript, which limits the damage from XSS.

QM: Which of these help prevent SQL injection? (select all that apply)
* Parameterized queries
* An ORM or query builder that parameterizes values
- Concatenating user input into the SQL string
- Hiding error messages only
> Keeping data separate from the SQL text is what prevents injection.

T: Node and Express
Q: In Express middleware, what does calling next() do?
* Passes control to the next handler
- Ends the response
- Restarts the server
- Logs the request
> Without next() or a response, the request hangs.

Q: What does express.json() do?
- Sends JSON to the client
* Parses JSON request bodies into req.body
- Validates JSON
- Compresses responses
> It is middleware that reads JSON bodies.

T: Practical
QS: Which HTTP status code should an API return when the request body is invalid? (number only)
= 400
> 400 Bad Request tells the client the input was wrong.

QS: What value does the handler send for the request GET /api/users/42?
| app.get("/api/users/:id", (req, res) => res.send(req.params.id));
= 42
= "42"
> :id captures the segment of the URL as text.

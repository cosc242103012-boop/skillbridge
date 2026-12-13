:::course
slug: web-development
title: Web Development
category: Development
summary: Learn modern web development from HTML and CSS to React, Node.js and PostgreSQL.
difficulty: beginner
hours: 12
badge: Bestseller
cover: https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=70
roadmap: Eight stages take you from how the web works to publishing a full-stack project: HTML, CSS, JavaScript, React, backend, database, then portfolio projects.
:::overview
Web development is the craft of building websites and web applications. In this path you learn the three core browser languages (HTML, CSS and JavaScript), then a modern interface library (React), then the server side (Node.js and Express) and the database layer (PostgreSQL).

Every stage has short lessons in plain language, code you can run, exercises, and a quiz. You finish by building a portfolio and a full-stack project you can show to employers.
:::objectives
- Explain how a browser, a server and a database work together
- Build structured, accessible pages with HTML and style them with CSS
- Make pages interactive with JavaScript and the DOM
- Build a component-based interface with React
- Create a REST API with Node.js and Express
- Design tables and run CRUD queries in PostgreSQL
- Publish a portfolio and a full-stack project
:::prereqs
- A computer with a modern browser
- Basic comfort with files and folders
- No programming experience required

:::module Introduction to Web Development
summary: What the web is, how pages reach your screen, and the tools you will use.
:::lesson How websites work | 8
When you type an address into a browser, a conversation starts between two computers.

1. Your browser (the **client**) looks up the server's address using DNS.
2. It sends an **HTTP request**, such as "GET /index.html".
3. The **server** replies with a response: a status code (200 means OK, 404 means not found) and the content.
4. The browser reads the HTML, then asks for the CSS, JavaScript and images the page needs, and draws the page.

> **Tip:** Open your browser's developer tools (F12) and look at the Network tab to watch these requests happen on any site.
:::code http | A request and response
GET /about HTTP/1.1
Host: example.com

HTTP/1.1 200 OK
Content-Type: text/html

<h1>About us</h1>
:::exercise
Open any website, press F12, open the Network tab, reload the page and write down three different file types the browser requested.
:::hint
You should see HTML (document), CSS (stylesheet), JavaScript (script) and usually images or fonts.
:::lesson Frontend, backend and your tools | 8
**Frontend** is everything the user sees and touches in the browser: layout, colors, buttons. It is built with HTML, CSS and JavaScript. **Backend** is the code on the server that stores data, checks passwords and sends back results. A **full stack** developer works on both.

You need three tools to begin: a code editor (VS Code is free), a modern browser, and Node.js, which lets you run JavaScript outside the browser. Check your install in a terminal.
:::code bash | Check that Node.js is installed
node --version
npm --version
:::exercise
Install VS Code and Node.js, then run the two commands above and note the version numbers you see.
:::quiz
Q: Which part of a web application runs in the user's browser?
- The database
* The frontend
- The web server operating system
> The frontend (HTML, CSS and JavaScript) is downloaded and runs in the browser.

Q: What does HTTP status code 404 mean?
- The server crashed
- The request was successful
* The requested page was not found
> 404 means the server could not find what was asked for.

Q: What does a full stack developer work on?
- Only visual design
* Both frontend and backend
- Only databases
> Full stack means working across the browser side and the server side.

:::module HTML
summary: Structure content with elements, links, images, lists, tables, forms and semantic tags.
:::lesson Elements, headings, links and images | 10
HTML describes the **structure** of a page using elements. An element usually has an opening tag, content and a closing tag, such as `<p>Hello</p>`. Headings go from `<h1>` (the main title, use one per page) to `<h6>`. Paragraphs use `<p>`.

Links use `<a href="...">` and images use `<img src="..." alt="...">`. The `alt` text describes the image for screen readers and shows if the image fails to load, so always write it.
:::code html | A small page
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>My first page</title>
  </head>
  <body>
    <h1>Hello, web!</h1>
    <p>Read more on <a href="https://developer.mozilla.org">MDN</a>.</p>
    <img src="photo.jpg" alt="A student coding on a laptop">
  </body>
</html>
:::exercise
Create index.html with a title, one heading, two paragraphs, a link to a website you like, and an image with meaningful alt text.
:::starter
<!DOCTYPE html>
<html lang="en">
  <head><title></title></head>
  <body>
    <!-- your content here -->
  </body>
</html>
:::hint
Check that every opening tag has a closing tag and that the img element has both src and alt attributes.
:::lesson Lists, tables, forms and semantic HTML | 12
Use `<ul>` for bullet lists, `<ol>` for numbered lists and `<li>` for each item. Tables show data in rows and columns with `<table>`, `<tr>`, `<th>` and `<td>`. Do not use tables for page layout.

**Forms** collect input. Every field needs a `<label>` linked by `for` and `id`. **Semantic** elements such as `<header>`, `<nav>`, `<main>`, `<section>`, `<article>` and `<footer>` tell browsers and assistive technology what each part of the page is, which also helps search engines.
:::code html | An accessible form
<form action="/subscribe" method="post">
  <label for="email">Email</label>
  <input id="email" name="email" type="email" required>
  <button type="submit">Subscribe</button>
</form>
:::exercise
Build a contact form with name, email and message fields, each with a label, and wrap the page in header, main and footer elements.
:::hint
Use input type="email" for the email and a textarea for the message. Each label's for must match its field's id.
:::quiz
Q: Why should every img element have an alt attribute?
- It makes the image load faster
* It describes the image for screen readers and when loading fails
- It sets the image size
> Alt text is an accessibility requirement and a fallback.

Q: Which element is the best choice for the main navigation links?
- <div>
- <section>
* <nav>
> Semantic elements such as nav communicate purpose.

Q: How do you connect a label to its input?
* The label's for attribute matches the input's id
- Put the label after the input
- Give both the same class
> The for and id pair links them so clicking the label focuses the field.

:::module CSS
summary: Style pages with selectors, the box model, Flexbox, Grid and responsive design.
:::lesson Selectors, colors, typography and the box model | 12
CSS controls how HTML looks. A rule has a **selector** and declarations: `h1 { color: #3478f6; }`. Common selectors target an element (`p`), a class (`.card`) or an id (`#hero`). Prefer classes for styling.

Every element is a **box**: content, then padding, then border, then margin. Add `box-sizing: border-box` so that width includes padding and border, which makes sizing predictable. Set fonts with `font-family`, `font-size` and `line-height`.
:::code css | A card style
*, *::before, *::after { box-sizing: border-box; }

.card {
  max-width: 320px;
  padding: 16px;
  margin: 24px auto;
  border: 1px solid #d0d7e2;
  border-radius: 12px;
  font-family: system-ui, sans-serif;
  line-height: 1.5;
}
:::exercise
Style the page you built earlier: set a readable font, a max-width for the content, padding, and a distinct color for links.
:::lesson Flexbox, Grid and responsive design | 14
**Flexbox** lays items out in one direction. Put `display: flex` on the parent, then use `gap`, `justify-content` and `align-items`. **Grid** lays out rows and columns together with `display: grid` and `grid-template-columns`.

**Responsive design** makes one page work on any screen. Add `<meta name="viewport" content="width=device-width, initial-scale=1">` and use **media queries** to change the layout at a width where the design breaks. Design for small screens first.
:::code css | A responsive card grid
.grid {
  display: grid;
  gap: 16px;
  grid-template-columns: 1fr;
}
@media (min-width: 700px) {
  .grid { grid-template-columns: repeat(3, 1fr); }
}
:::exercise
Create a row of three cards that stack in one column on phones and sit side by side at 700px and wider.
:::hint
Use the grid above, put the viewport meta tag in the head, and test by resizing the browser window.
:::quiz
Q: What does box-sizing: border-box do?
* Width includes padding and border
- Removes the border
- Makes the box a circle
> It makes sizes easier to reason about.

Q: Which CSS feature is best for placing items in a single row with equal spacing?
- float
* Flexbox
- position: fixed
> Flexbox is designed for one-dimensional layout.

Q: What is a media query used for?
- Playing video
* Applying styles only at certain screen sizes or conditions
- Loading images
> Media queries power responsive layouts.

:::module JavaScript
summary: Variables, conditions, loops, functions, arrays, objects, the DOM and events.
:::lesson Variables, types, conditions, loops and functions | 14
JavaScript makes pages interactive. Store values with `const` (cannot be reassigned) or `let` (can be). Core types are string, number, boolean, `null`, `undefined`, array and object.

Use `if / else` for decisions and `for` or `while` for repetition. Compare with `===`, which checks type as well as value. A **function** packages reusable steps and can return a value.
:::code javascript | Conditions, loops and a function
const prices = [10, 25, 8];

function total(list) {
  let sum = 0;
  for (const p of list) sum += p;
  return sum;
}

const result = total(prices);
if (result > 40) {
  console.log("Free delivery:", result);
} else {
  console.log("Add more items:", result);
}
:::exercise
Write a function isEven(n) that returns true for even numbers, then print the even numbers from 1 to 20 using a loop.
:::starter
function isEven(n) {
  // your code here
}
:::hint
Use the remainder operator: n % 2 === 0 means n is even.
:::lesson Arrays, objects, the DOM and events | 14
**Arrays** hold ordered lists and have helpful methods such as `map`, `filter` and `find`. **Objects** hold named properties: `{ name: "Sara", age: 21 }`.

The **DOM** is the live tree of elements the browser builds from your HTML. Select an element with `document.querySelector`, change it, and react to user actions with `addEventListener`.
:::code javascript | A click counter
const button = document.querySelector("#counter");
let count = 0;

button.addEventListener("click", () => {
  count += 1;
  button.textContent = `Clicked ${count} times`;
});
:::exercise
Build a to-do list: an input and an Add button that appends the typed text as a list item, and clears the input.
:::hint
Create the li with document.createElement("li"), set textContent (not innerHTML) and append it to the ul.
:::quiz
Q: What is the difference between const and let?
* const cannot be reassigned, let can
- const is only for numbers
- There is no difference
> Prefer const unless you need to reassign.

Q: Which operator compares value and type?
- ==
* ===
- =
> Strict equality avoids surprising type conversions.

Q: What does document.querySelector("#save") return?
- All elements named save
* The first element with id save
- A new element
> It finds the first match for the CSS selector.

:::module React
summary: Build interfaces from components with props, state, hooks, routing and API calls.
:::lesson Components, props and state | 14
React builds interfaces from small reusable **components**, which are functions that return markup (JSX). **Props** pass data into a component. **State** is data that changes over time; when state changes React re-renders the component.

Use the `useState` hook: it returns the current value and a function to update it. Never change state directly; always use the setter.
:::code jsx | A counter component
import { useState } from "react";

function Counter({ label }) {
  const [count, setCount] = useState(0);
  return (
    <button onClick={() => setCount(count + 1)}>
      {label}: {count}
    </button>
  );
}

export default function App() {
  return <Counter label="Likes" />;
}
:::exercise
Create a Greeting component that takes a name prop, and a toggle button that shows or hides it using state.
:::lesson Hooks, routing and API integration | 14
`useEffect` runs code after render, such as fetching data. Pass a dependency array so it runs only when needed. A **router** (React Router) maps URLs to components so a single-page app can have many pages.

To call an API, use `fetch`, store the result in state, and show loading and error states so users are never left guessing.
:::code jsx | Fetching data
import { useEffect, useState } from "react";

function Posts() {
  const [posts, setPosts] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/posts")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Failed"))))
      .then(setPosts)
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <p>{error}</p>;
  return <ul>{posts.map((p) => <li key={p.id}>{p.title}</li>)}</ul>;
}
:::exercise
Fetch a list from any public JSON API and render it with a loading message and an error message.
:::hint
Keep three pieces of state (data, loading, error) and always set loading to false in a finally block.
:::quiz
Q: What is the purpose of props?
* To pass data from a parent component into a child
- To store data inside the database
- To style components
> Props flow downward from parent to child.

Q: When does React re-render a component?
- Only when the page reloads
* When its state or props change
- Every second
> State and prop changes trigger a re-render.

Q: Why give list items a key?
- To style them
* So React can track items efficiently between renders
- To make them clickable
> Stable keys help React update lists correctly.

:::module Backend Development
summary: Run JavaScript on the server with Node.js and Express, design REST APIs and protect them.
:::lesson Node.js, Express and REST APIs | 14
**Node.js** runs JavaScript on a server. **Express** is a small framework for handling requests. A **REST API** exposes resources at URLs and uses HTTP methods: GET reads, POST creates, PUT or PATCH updates, DELETE removes. Send JSON and use correct status codes (201 for created, 400 for bad input, 404 for missing).
:::code javascript | A tiny Express API
import express from "express";

const app = express();
app.use(express.json());

const todos = [];

app.get("/api/todos", (req, res) => res.json(todos));

app.post("/api/todos", (req, res) => {
  if (!req.body.title) return res.status(400).json({ error: "Title is required" });
  const todo = { id: todos.length + 1, title: req.body.title };
  todos.push(todo);
  res.status(201).json(todo);
});

app.listen(4000, () => console.log("API on http://localhost:4000"));
:::exercise
Add DELETE /api/todos/:id that removes an item and returns 404 when the id does not exist.
:::hint
Read req.params.id, convert it to a number, find its index, and use splice to remove it.
:::lesson Authentication and database integration | 14
**Authentication** proves who the user is. Never store plain passwords: store a salted hash made with a slow algorithm such as bcrypt, scrypt or argon2. After login, keep the user signed in with a session or token stored in an **httpOnly cookie**, so page scripts cannot read it.

**Authorization** decides what a signed-in user may do, for example "only admins can delete courses". Always check on the server; hiding a button is not security. Validate all input and use parameterized queries when talking to the database.
:::code javascript | Protecting a route
function requireRole(role) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "Log in first" });
    if (req.user.role !== role) return res.status(403).json({ error: "Not allowed" });
    next();
  };
}

app.delete("/api/courses/:id", requireRole("ADMIN"), deleteCourse);
:::exercise
Write a middleware that rejects requests without a valid session with status 401, and apply it to one route.
:::quiz
Q: Which HTTP method is normally used to create a new resource?
- GET
* POST
- DELETE
> POST creates; GET only reads.

Q: How should passwords be stored?
- Encrypted with a key kept in the browser
- As plain text
* As salted hashes from a slow algorithm such as bcrypt or scrypt
> Hashing is one-way, and slow hashes resist guessing.

Q: Why must authorization be checked on the server?
- Browsers are slow
* Users can bypass anything that only runs in the browser
- Servers are faster
> Client-side checks are only for convenience.

:::module Database
summary: Model data in tables, relate them, and use SQL and PostgreSQL for CRUD operations.
:::lesson SQL, PostgreSQL and tables | 12
A **relational database** stores data in tables of rows and columns. **PostgreSQL** is a powerful free database. Each table has a **primary key** that uniquely identifies a row. Choose proper column types (text, integer, boolean, timestamp) and add constraints such as `NOT NULL` and `UNIQUE`.
:::code sql | Create a table
CREATE TABLE students (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);
:::exercise
Create a courses table with an id, a unique title, a level and a created_at timestamp.
:::lesson Relationships and CRUD operations | 14
A **foreign key** links one table to another, such as an enrollment row pointing to a student and a course. CRUD means Create (`INSERT`), Read (`SELECT`), Update (`UPDATE`) and Delete (`DELETE`). Always include a `WHERE` clause on updates and deletes, or you will change every row. Use `JOIN` to combine related tables.
:::code sql | Insert, read and join
INSERT INTO students (email, full_name) VALUES ('sara@example.com', 'Sara Ali');

SELECT s.full_name, c.title
FROM enrollments e
JOIN students s ON s.id = e.student_id
JOIN courses  c ON c.id = e.course_id
WHERE c.title = 'Web Development';

UPDATE students SET full_name = 'Sara A. Khan' WHERE email = 'sara@example.com';
:::exercise
Create an enrollments table that references students and courses, insert two rows, and list every student with their course title.
:::hint
Add REFERENCES students(id) and REFERENCES courses(id) on the foreign key columns, then use two JOINs.
:::quiz
Q: What does a primary key do?
* Uniquely identifies each row in a table
- Encrypts the table
- Sorts the table
> Every row can be found by its key.

Q: What happens if you run UPDATE without a WHERE clause?
- Nothing
* Every row is updated
- Only the first row is updated
> Always double-check your WHERE clause.

Q: What is a foreign key?
- A key that opens the database
* A column that references a row in another table
- A duplicate primary key
> Foreign keys connect related tables.

:::module Projects and Portfolio
summary: Put everything together by building and publishing real projects.
:::lesson Build a portfolio and a responsive website | 20
A portfolio proves your skills better than a list of courses. Plan three sections: an introduction, three projects with a short description and links, and a contact method. Keep the design simple, readable and responsive. Write about what you built, what problem it solved and what you learned.

Check your work with a checklist: semantic HTML, alt text on images, a visible keyboard focus style, good contrast, and no horizontal scrolling on a phone.
:::exercise
Build your portfolio page and test it at 375px, 768px and 1280px widths. Fix anything that overflows.
:::hint
Use the browser's responsive mode in developer tools and check each width.
:::lesson Build and publish a full-stack project | 25
Plan a small full-stack app, for example a notes app. Start with the data (a notes table), then the API (list, create, update, delete), then the React screens that call it. Add validation, loading states and error messages.

To publish, push your code to a Git repository and deploy the frontend and backend to a free hosting service. Never commit passwords or secret keys; keep them in environment variables and add a README that explains how to run the project.
:::exercise
List the tables, API routes and screens for your project on paper before writing code, then build the smallest working version first.
:::quiz
Q: What should never be committed to a public repository?
- A README
* Passwords and secret keys
- Source code
> Keep secrets in environment variables.

Q: Which is the best order for building a full-stack feature?
* Data model, API, then screens
- Colors, then everything else
- Deployment first
> Build from the data outward and test each layer.

Q: What makes a portfolio project convincing?
- A long list of technologies only
* A clear description, working demo and source code
- Many screenshots with no explanation
> Show the problem, your solution and the result.

:::project mini | Personal portfolio website
Build a responsive portfolio page with an introduction, three project cards and a contact form. It must be accessible and look good on a phone.
- Semantic HTML with alt text on images
- Responsive layout using Flexbox or Grid
- At least one interactive JavaScript feature
:::project final | Full-stack notes application
Build a notes app where users sign up, log in, and create, edit and delete their own notes. Use React for the interface, Express for the API and PostgreSQL for storage, then publish it.
- A React interface with loading and error states
- A REST API with validation and authentication
- A PostgreSQL schema with a foreign key from notes to users
- A README with setup steps and a live link
:::resource docs | MDN Learn Web Development | https://developer.mozilla.org/en-US/docs/Learn
:::resource docs | React documentation | https://react.dev/learn
:::resource docs | Node.js learning guides | https://nodejs.org/en/learn
:::resource docs | PostgreSQL tutorial | https://www.postgresql.org/docs/current/tutorial.html
:::exam
Q: Which three languages make up the core of the browser frontend?
* HTML, CSS and JavaScript
- SQL, Python and Java
- PHP, Ruby and Go
> HTML structures, CSS styles and JavaScript adds behavior.

Q: Which tool lets you run JavaScript on a server?
- React
* Node.js
- CSS Grid
> Node.js is a JavaScript runtime outside the browser.

Q: What is the best way to make a layout adapt to different screen widths?
- Use fixed pixel widths everywhere
* Use flexible layouts and media queries
- Zoom the page
> Responsive design adapts to the available space.

Q: In React, how do you update a component's data over time?
* With state set through the setter from useState
- By editing the variable directly
- By reloading the page
> State updates trigger a re-render.

Q: Which SQL clause limits which rows an UPDATE changes?
- ORDER BY
* WHERE
- GROUP BY
> WHERE filters the affected rows.

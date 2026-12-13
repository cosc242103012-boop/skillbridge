:::course
slug: javascript
title: JavaScript
category: Programming
summary: The language of the web, from core syntax to asynchronous code.
difficulty: beginner
hours: 14
cover: https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=900&q=70
roadmap: Four stages: language basics, functions and data, working with the browser, then asynchronous JavaScript and projects.
:::overview
JavaScript runs in every browser and, with Node.js, on servers too. This path teaches the language itself first, then how it controls web pages and talks to the network.

Each lesson has runnable code and an exercise so you learn by doing.
:::objectives
- Use variables, types, operators and control flow confidently
- Write functions, including arrow functions
- Work with arrays and objects using modern methods
- Select and change page elements with the DOM and handle events
- Use promises and async/await to fetch data
- Build and ship small interactive projects
:::prereqs
- Basic HTML knowledge helps but is not required

:::module Language Basics
summary: Variables, types, operators, conditions and loops.
:::lesson Variables, types and operators | 10
Declare values with `const` or `let`; avoid `var`. JavaScript has primitive types (string, number, boolean, `null`, `undefined`, bigint, symbol) and objects. Use `typeof` to check a type. Always compare with `===` and `!==`. Template literals use backticks and `${}` to insert values.
:::code javascript | Types and template literals
const name = "Sara";
let score = 90;
score += 5;

console.log(`${name} scored ${score}`);
console.log(typeof score, typeof name, 5 === "5");
:::exercise
Declare variables for a product name, price and quantity, then print a total using a template literal.
:::lesson Conditions and loops | 10
`if / else if / else` choose a path, and `switch` handles many fixed values. **Truthy** and **falsy** values matter: `0`, `""`, `null`, `undefined` and `NaN` are falsy, everything else is truthy. Loop with `for`, `while` or `for...of`.

Use `break` to leave a loop early and `continue` to skip to the next round. Prefer `for...of` for arrays and `for...in` only for object keys. Avoid infinite loops by making sure the loop variable changes.
:::code javascript | Looping over values
const marks = [72, 45, 88];
for (const m of marks) {
  console.log(m >= 50 ? "pass" : "fail");
}
:::exercise
Print the numbers 1 to 30, replacing multiples of 3 with "Fizz".
:::hint
Check n % 3 === 0 inside a for loop.
:::quiz
Q: Which comparison does NOT convert types?
- ==
* ===
- =
> Strict equality compares value and type.

Q: Which value is falsy?
- "0"
* 0
- []
> The number 0 is falsy; "0" and an empty array are truthy.

Q: Which keyword declares a variable that cannot be reassigned?
* const
- let
- var
> const prevents reassignment.

:::module Functions and Data
summary: Functions, arrays and objects with modern methods.
:::lesson Functions and scope | 12
Functions can be declared (`function add(a, b) {}`) or written as **arrow functions** (`const add = (a, b) => a + b`). Variables declared with `let` and `const` live inside the nearest block `{}`. A **closure** is a function that remembers variables from where it was created.
:::code javascript | A closure
function makeCounter() {
  let count = 0;
  return () => ++count;
}
const next = makeCounter();
console.log(next(), next(), next()); // 1 2 3
:::exercise
Write a function discount(price, percent) that returns the reduced price, and an arrow function version.
:::lesson Arrays and objects | 14
Arrays have powerful methods: `map` transforms each item, `filter` keeps some, `find` returns the first match and `reduce` combines items into one value. Objects store properties; use **destructuring** to pull values out and the **spread** operator (`...`) to copy.
:::code javascript | Array methods
const people = [
  { name: "Sara", age: 21 },
  { name: "Omar", age: 17 },
  { name: "Hina", age: 25 },
];

const adults = people.filter((p) => p.age >= 18).map((p) => p.name);
const totalAge = people.reduce((sum, p) => sum + p.age, 0);
console.log(adults, totalAge);
:::exercise
From an array of product objects, produce an array of names for products that cost under 20.
:::quiz
Q: Which method returns a new array of transformed items?
- filter
* map
- find
> map applies a function to every item.

Q: What does the spread operator do in {...user}?
* Copies the properties into a new object
- Deletes the object
- Freezes the object
> Spread makes a shallow copy.

Q: What is a closure?
- A way to close the browser
* A function that remembers variables from its creation scope
- A syntax error
> Closures keep access to outer variables.

:::module The DOM and Events
summary: Change pages with JavaScript and react to user actions.
:::lesson Selecting and changing elements | 12
The **DOM** is the browser's live model of your page. `document.querySelector` finds the first element that matches a CSS selector and `querySelectorAll` finds all. Change text with `textContent`, classes with `classList` and attributes with `setAttribute`. Prefer `textContent` over `innerHTML` when inserting user text, because `innerHTML` can run malicious code.
:::code javascript | Updating the page
const title = document.querySelector("h1");
title.textContent = "Welcome back";
title.classList.add("highlight");
:::exercise
Add a button that toggles a dark class on the body.
:::lesson Events and forms | 14
Use `addEventListener` to run code when something happens: click, input, submit, keydown. For forms, call `event.preventDefault()` so the page does not reload, then read values from the form fields and validate them before using them.

Use **event delegation** to handle many items with one listener on their parent: check `event.target` to see which child was clicked. It keeps pages fast and also works for items added later.
:::code javascript | Handling a form
const form = document.querySelector("#signup");
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const email = form.elements.email.value.trim();
  if (!email.includes("@")) return alert("Enter a valid email");
  console.log("Signed up:", email);
});
:::exercise
Build a form that shows a message under the input when it is empty and removes it when the user types.
:::quiz
Q: Which is safer for showing user-typed text on a page?
- innerHTML
* textContent
- eval
> textContent treats the text as plain text.

Q: What does event.preventDefault() do on a form submit?
* Stops the browser's default page reload
- Submits the form twice
- Deletes the form
> You then handle the data yourself.

Q: Which method finds all elements matching a selector?
- querySelector
* querySelectorAll
- getElement
> It returns every match.

:::module Asynchronous JavaScript and Projects
summary: Promises, async/await, fetch and shipping a project.
:::lesson Promises, async/await and fetch | 14
Some work takes time, such as network requests. A **promise** represents a result that will arrive later. `async` functions use `await` to pause until a promise settles, which reads like normal code. Always handle errors with `try / catch`, and check `response.ok` since `fetch` only rejects on network failures.
:::code javascript | Fetching JSON
async function loadUsers() {
  try {
    const res = await fetch("https://jsonplaceholder.typicode.com/users");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const users = await res.json();
    console.log(users.map((u) => u.name));
  } catch (err) {
    console.error("Could not load users:", err.message);
  }
}
loadUsers();
:::exercise
Fetch a list of posts, show the first five titles on the page, and display a friendly message if the request fails.
:::lesson Organising and finishing a project | 15
Split code into **modules** with `import` and `export`. Keep one job per function, name things clearly, and keep data and screen updates separate. Test in the browser console, and read error messages carefully: they usually tell you the file and line.
:::exercise
Plan a weather app on paper: what data you need, which API call gets it, and which functions update the page.
:::quiz
Q: What does await do?
* Pauses an async function until the promise settles
- Makes code run faster
- Cancels a promise
> await waits for the result.

Q: Does fetch reject on a 404 response?
- Yes, always
* No, check response.ok yourself
- Only on Fridays
> HTTP errors still resolve; check ok.

Q: Why split code into modules?
- To make it longer
* To keep code organised and reusable
- Browsers require it
> Modules reduce clutter and duplication.

:::project mini | Interactive quiz page
Build a page that shows five questions one at a time, tracks the score and shows the result at the end.
- Questions stored in an array of objects
- Score tracking and a final message
:::project final | Weather dashboard
Build a page where the user types a city and sees the current weather from a public API, with loading and error states.
- Uses fetch with async/await and error handling
- Updates the DOM safely with textContent
- Responsive layout
- README with a live link
:::resource docs | MDN JavaScript Guide | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide
:::resource docs | JavaScript.info | https://javascript.info/
:::resource docs | MDN fetch reference | https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API
:::exam
Q: Which declares a block-scoped variable that can change?
- const
* let
- function
> let is block scoped and reassignable.

Q: What does [1, 2, 3].map(n => n * 2) return?
* [2, 4, 6]
- [1, 2, 3]
- 6
> map returns a new transformed array.

Q: What does addEventListener do?
- Creates an element
* Runs a function when an event happens
- Loads a script
> It attaches an event handler.

Q: What is the best way to handle errors in async/await code?
* try / catch
- Ignore them
- Reload the page
> try / catch handles rejected promises.


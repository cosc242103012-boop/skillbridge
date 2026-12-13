:::course
slug: frontend-development
title: Frontend Development
category: Development
summary: Build fast, accessible interfaces people enjoy using.
difficulty: intermediate
hours: 16
cover: https://images.unsplash.com/photo-1461749280684-dccba630e2f6?auto=format&fit=crop&w=900&q=70
roadmap: Four stages: modern CSS and accessibility, React foundations, state and data fetching, then performance and testing.
:::overview
This path is for learners who know basic HTML, CSS and JavaScript and want professional frontend skills: layouts that adapt, interfaces everyone can use, component-based code, and apps that stay fast and reliable.
:::objectives
- Build responsive layouts with modern CSS
- Make interfaces accessible with semantic HTML and ARIA
- Structure an app with React components
- Manage state and fetch data with loading and error handling
- Improve performance and measure it
- Write tests for important behaviour
:::prereqs
- Basic HTML, CSS and JavaScript
- Comfort using a code editor and the terminal

:::module Modern CSS and Accessibility
summary: Responsive layout, design tokens and interfaces that work for everyone.
:::lesson Responsive layout with CSS custom properties | 14
Plan layouts mobile first, then add wider layouts with media queries. **CSS custom properties** (variables) hold design tokens such as colors and spacing so a theme can change in one place. Use `clamp()` for fluid type and spacing, and `min()`/`max()` for flexible widths.
:::code css | Tokens and fluid type
:root {
  --bg: #0b1226;
  --text: #ffffff;
  --brand: #3478f6;
  --space: clamp(1rem, 2vw, 2rem);
}
body { background: var(--bg); color: var(--text); }
h1 { font-size: clamp(2rem, 5vw, 3.5rem); }
.container { width: min(1100px, 100% - 2rem); margin-inline: auto; padding: var(--space); }
:::exercise
Create a page using variables for three colors and a fluid heading, then switch the theme by changing only the variables.
:::lesson Accessibility essentials | 14
Accessible interfaces work with keyboards and screen readers. Use real buttons and links, not clickable divs. Keep a visible focus style, a color contrast ratio of at least 4.5:1 for body text, and labels for every input. Use ARIA only when HTML cannot express the meaning, for example `aria-expanded` on a menu button.
:::code html | An accessible disclosure button
<button aria-expanded="false" aria-controls="menu" id="menu-btn">Menu</button>
<ul id="menu" hidden>
  <li><a href="/courses">Courses</a></li>
</ul>
<script>
  const btn = document.getElementById("menu-btn");
  btn.addEventListener("click", () => {
    const open = btn.getAttribute("aria-expanded") === "true";
    btn.setAttribute("aria-expanded", String(!open));
    document.getElementById("menu").hidden = open;
  });
</script>
:::exercise
Navigate your own page using only the keyboard. List every control you cannot reach or cannot see focus on, and fix them.
:::quiz
Q: What is the minimum contrast ratio recommended for normal body text?
- 2:1
* 4.5:1
- 10:1
> WCAG AA asks for 4.5:1 for normal text.

Q: Which is the best element for an action that does something on click?
- div with onclick
* button
- span
> Buttons are focusable and keyboard operable by default.

Q: What do CSS custom properties help with?
* Reusing values like colors and spacing from one place
- Faster network requests
- Server rendering
> Variables make theming easy.

:::module React Foundations
summary: Components, props, state and composition.
:::lesson Components and composition | 14
Break the screen into small components with one responsibility each. Pass data down with **props** and send events up with callback props. Prefer **composition** (components that accept children) over deep inheritance or copy and paste. Keep components pure: the same props and state produce the same output.
:::code jsx | Composition with children
function Card({ title, children }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export default function Dashboard() {
  return (
    <Card title="Progress">
      <p>You completed 3 of 8 lessons.</p>
    </Card>
  );
}
:::exercise
Split a profile page into Header, Stats and ActivityList components and pass data through props.
:::lesson State, effects and custom hooks | 14
Put state in the nearest common parent of the components that need it. Use `useEffect` for work outside React, such as subscriptions, and always return a cleanup function when you start something. A **custom hook** is a function starting with `use` that reuses stateful logic.
:::code jsx | A reusable hook
import { useEffect, useState } from "react";

export function useWindowWidth() {
  const [width, setWidth] = useState(window.innerWidth);
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return width;
}
:::exercise
Write a useLocalStorage(key, initial) hook that saves state between visits.
:::hint
Read the saved value inside the useState initializer and write it in a useEffect when the value changes. Wrap JSON.parse in try/catch.
:::quiz
Q: Where should shared state live?
* In the nearest common parent of the components that need it
- In a global variable always
- In every component
> Lifting state up keeps one source of truth.

Q: Why return a cleanup function from useEffect?
* To stop subscriptions and listeners when the component goes away
- To make renders faster
- It is required by JSX
> Cleanup prevents leaks and duplicate listeners.

Q: What must a custom hook's name start with?
- get
* use
- hook
> The use prefix lets React check the rules of hooks.

:::module State and Data Fetching
summary: Load data reliably and show every state clearly.
:::lesson Fetching data with loading and error states | 14
Every request has four states: loading, success, error and empty. Design all four. Keep the data in state, show a skeleton while loading, show a clear error with a retry button, and show a helpful message when there is no data. Cancel requests that are no longer needed using `AbortController`.
:::code jsx | A fetching hook with abort
import { useEffect, useState } from "react";

export function useFetch(url) {
  const [state, setState] = useState({ data: null, error: "", loading: true });
  useEffect(() => {
    const ctrl = new AbortController();
    setState({ data: null, error: "", loading: true });
    fetch(url, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data) => setState({ data, error: "", loading: false }))
      .catch((e) => e.name !== "AbortError" && setState({ data: null, error: e.message, loading: false }));
    return () => ctrl.abort();
  }, [url]);
  return state;
}
:::exercise
Build a course list screen that handles loading, error with retry, empty and success.
:::lesson Forms and validation | 14
Validate on the client for fast feedback and again on the server for safety. Show errors next to the field, connect them with `aria-describedby`, and never clear the user's input on failure. Disable the submit button while sending to prevent double submits.
:::exercise
Build a registration form with email and password rules that shows field errors and a success message.
:::quiz
Q: Which four states should a data screen handle?
* Loading, success, error and empty
- Only success
- Only loading and success
> Users need feedback in all four.

Q: Why validate on the server too?
- Servers are faster
* Client checks can be bypassed
- Browsers forbid validation
> Server validation is the real protection.

Q: What does AbortController help with?
* Cancelling requests that are no longer needed
- Speeding up CSS
- Encrypting traffic
> It avoids updating state with stale results.

:::module Performance and Testing
summary: Measure speed, ship less code and test the important paths.
:::lesson Performance basics | 14
Measure first with the browser's Lighthouse and Performance panels. Common wins: compress and size images correctly, lazy-load below-the-fold images (`loading="lazy"`), split code so each page loads only what it needs, and avoid re-rendering large lists unnecessarily. Fast pages improve users' experience and search ranking.
:::code html | Responsive, lazy images
<img
  src="cover-800.jpg"
  srcset="cover-400.jpg 400w, cover-800.jpg 800w, cover-1600.jpg 1600w"
  sizes="(min-width: 800px) 800px, 100vw"
  width="800" height="450" alt="Students collaborating" loading="lazy">
:::exercise
Run Lighthouse on one of your pages, note the three biggest opportunities, and fix one.
:::lesson Testing frontend code | 14
Test behaviour users care about, not implementation details. A **unit test** checks one function; a **component test** renders a component and interacts with it like a user; an **end-to-end test** drives a real browser. Write tests for logic that is easy to break, such as validation and calculations.
:::code javascript | A unit test with Node's test runner
import test from "node:test";
import assert from "node:assert/strict";

const percent = (done, total) => (total ? Math.round((done / total) * 100) : 0);

test("percent handles zero and normal values", () => {
  assert.equal(percent(0, 0), 0);
  assert.equal(percent(3, 8), 38);
});
:::exercise
Write three tests for a function that validates a password, including one failing case.
:::quiz
Q: What should you do before optimising performance?
* Measure to find the real bottleneck
- Rewrite everything
- Remove all images
> Measure first so effort goes where it matters.

Q: What does loading="lazy" do on an image?
* Delays loading it until it is near the viewport
- Blurs the image
- Makes it smaller
> Lazy loading saves bandwidth.

Q: What should tests mostly check?
* Behaviour users rely on
- Private implementation details
- Formatting
> Behaviour tests survive refactoring.

:::project mini | Accessible landing page
Build a responsive landing page with a navigation menu, hero, features grid and signup form that passes keyboard-only use and has good contrast.
- Design tokens in CSS variables
- Keyboard accessible menu and form
- Lighthouse accessibility score of 90 or higher
:::project final | Course catalogue app
Build a React app that lists courses from an API with search, filters, loading and error states and a detail page.
- Components with clear props
- Data fetching with loading, error and empty states
- Search and filter
- A few unit tests and a performance check
:::resource docs | web.dev Learn | https://web.dev/learn
:::resource docs | MDN Accessibility | https://developer.mozilla.org/en-US/docs/Learn/Accessibility
:::resource docs | React documentation | https://react.dev/learn
:::exam
Q: Which technique plans a layout for small screens first?
* Mobile first
- Desktop only
- Print first
> Start small and add wider layouts.

Q: Which attribute links an error message to an input for screen readers?
* aria-describedby
- alt
- href
> It associates descriptive text with the control.

Q: What is a custom hook?
* A function starting with use that reuses stateful logic
- A CSS rule
- A server route
> Custom hooks share logic.

Q: What does Lighthouse measure?
* Performance, accessibility and best practices
- Server uptime
- Database size
> It audits page quality.


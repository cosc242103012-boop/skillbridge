:::assessment
slug: javascript-fundamentals
title: JavaScript Fundamentals
skill: JavaScript
description: Variables, equality, arrays, the DOM and async code, including two practical output questions.
minutes: 15
pass: 60
course: javascript
:::questions
T: Basics
Q: Which keyword declares a variable that cannot be reassigned?
- let
* const
- var
- static
> Use const unless you need to reassign.

Q: What does typeof null return?
- "null"
* "object"
- "undefined"
- "number"
> This is a long-standing JavaScript quirk.

Q: Which operator compares both value and type?
- ==
* ===
- =
- !=
> Strict equality does no type conversion.

T: Functions and arrays
Q: What does [1, 2, 3].map(n => n * 2) return?
- 6
* [2, 4, 6]
- [1, 2, 3]
- undefined
> map returns a new array with each item transformed.

Q: Which array method returns only the items that pass a test?
- map
- find
* filter
- reduce
> filter keeps the items where the callback is truthy.

QM: Which of these values are falsy in JavaScript? (select all that apply)
* 0
* "" (an empty string)
* null
- "0" (the text zero)
- [] (an empty array)
> Non-empty strings (even "0") and all arrays are truthy.

T: DOM and async
Q: What is the safest way to show text typed by a user on the page?
- innerHTML
* textContent
- document.write
- eval
> textContent treats the value as plain text, so no script can run.

Q: What does await do inside an async function?
* Pauses the function until the promise settles
- Makes the code run in parallel
- Cancels the promise
- Catches errors automatically
> await waits for the result without blocking the page.

T: Practical
QS: What does this code print?
| console.log(2 + "2");
= 22
= "22"
> The number is converted to text, so the two values are joined.

QS: What does this code print? (copy the output exactly as Node.js shows it)
| console.log([10, 1, 3].sort());
= [ 1, 10, 3 ]
= [1,10,3]
> sort() with no argument compares items as text, so 10 comes before 3.

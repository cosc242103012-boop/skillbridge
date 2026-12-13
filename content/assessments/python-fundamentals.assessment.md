:::assessment
slug: python-fundamentals
title: Python Fundamentals
skill: Python
description: Core Python: types, control flow, collections, files and classes, with practical output questions.
minutes: 15
pass: 60
course: python-programming
:::questions
T: Basics
Q: What type does input() always return?
- int
* str
- float
- bool
> Convert it with int() or float() before doing maths.

Q: What does 7 // 2 evaluate to?
- 3.5
* 3
- 4
- 2
> // is whole-number (floor) division.

Q: Which of these creates a dictionary?
- ["a", 1]
- ("a", 1)
* {"a": 1}
- {"a", 1}
> Curly braces with key: value pairs make a dict; without colons they make a set.

T: Control flow and functions
Q: How does Python mark which lines belong to a block?
- Curly braces
* Indentation
- Semicolons
- Keywords like begin and end
> Consistent indentation is part of the syntax.

Q: What does range(1, 4) produce?
- 1, 2, 3, 4
* 1, 2, 3
- 0, 1, 2, 3
- 0, 1, 2
> range stops before the end value.

QM: Which of these types are mutable? (select all that apply)
* list
* dict
* set
- tuple
- str
> Tuples and strings cannot be changed in place.

T: Files and classes
Q: Why open files with a with block?
* It closes the file automatically, even after an error
- It makes the file read-only
- It loads the file faster
- It encrypts the file
> with handles cleanup for you.

Q: What does self refer to inside a method?
- The class itself
* The object the method was called on
- The parent class
- A global variable
> self is the current instance.

T: Practical
QS: What does this code print?
| print("ab" * 2)
= abab
> Multiplying a string repeats it.

QS: What does this code print?
| nums = [4, 8, 15]
| print(nums[-1])
= 15
> A negative index counts from the end.

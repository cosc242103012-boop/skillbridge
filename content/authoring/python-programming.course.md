:::course
slug: python-programming
title: Python Programming
category: Programming
summary: Master Python from your first program to object-oriented projects.
difficulty: beginner
hours: 15
cover: https://images.unsplash.com/photo-1526379095098-d400fd0bf935?auto=format&fit=crop&w=900&q=70
roadmap: Four stages: Python basics, control flow and functions, data structures and files, then object-oriented programming and projects.
:::overview
Python is a readable, general-purpose language used for automation, data analysis, web backends and AI. This path teaches you to think like a programmer using small programs you run yourself.

You will write real code in every lesson, practise with exercises, and finish with two projects.
:::objectives
- Write and run Python programs using variables, types and operators
- Control program flow with conditions, loops and functions
- Store and process data with lists, dictionaries, sets and files
- Handle errors with exceptions
- Model real things with classes and objects
- Build small command-line projects
:::prereqs
- A computer where you can install Python 3
- No programming experience required

:::module Python Basics
summary: Run your first program and learn variables, types, input and operators.
:::lesson Your first program, variables and types | 10
A Python program is a text file of instructions that run from top to bottom. `print()` shows output. A **variable** is a name for a value, created by assignment. Python figures out the **type** itself: `int` (whole numbers), `float` (decimals), `str` (text) and `bool` (True or False). Use `type(x)` to check.
:::code python | Variables and f-strings
name = "Sara"
age = 21
height = 1.65
is_student = True

print(f"{name} is {age} years old and {height} m tall.")
print(type(age), type(name))
:::exercise
Create variables for your name, birth year and favourite number, then print one sentence that uses all three with an f-string.
:::hint
Use f"..." and put each variable in curly braces, such as {name}.
:::lesson Input, operators and type conversion | 12
`input()` reads text typed by the user and always returns a **string**, so convert it with `int()` or `float()` before doing maths. Arithmetic operators are `+ - * /`, plus `//` (whole-number division), `%` (remainder) and `**` (power). Comparison operators such as `==`, `<` and `>=` produce True or False.
:::code python | A tip calculator
bill = float(input("Bill amount: "))
percent = float(input("Tip percent: "))
tip = bill * percent / 100
print(f"Tip: {tip:.2f}  Total: {bill + tip:.2f}")
:::exercise
Write a program that asks for a number of minutes and prints how many whole hours and leftover minutes that is.
:::hint
Use // for hours and % for the leftover minutes.
:::quiz
Q: What type does input() always return?
- int
* str
- float
> input() returns text; convert it when you need a number.

Q: What does 17 % 5 evaluate to?
- 3
* 2
- 3.4
> The remainder of 17 divided by 5 is 2.

Q: Which line correctly prints a variable inside text?
- print("Hello {name}")
* print(f"Hello {name}")
- print(Hello name)
> f-strings insert values inside curly braces.

:::module Control Flow and Functions
summary: Make decisions, repeat actions and package code into functions.
:::lesson Conditions and loops | 12
`if`, `elif` and `else` choose a path. Python uses **indentation** (four spaces) to show which lines belong to a block. A `for` loop repeats over a sequence, and `range(n)` gives numbers from 0 to n-1. A `while` loop repeats while a condition is true, so make sure something inside it changes or it will never stop.
:::code python | FizzBuzz
for n in range(1, 16):
    if n % 15 == 0:
        print("FizzBuzz")
    elif n % 3 == 0:
        print("Fizz")
    elif n % 5 == 0:
        print("Buzz")
    else:
        print(n)
:::exercise
Print the multiplication table for a number the user enters, from 1 to 10.
:::hint
Use for i in range(1, 11) and print an f-string with the number, i and their product.
:::lesson Functions | 12
A **function** is a named, reusable block created with `def`. It can take **parameters** and send back a result with `return`. Give parameters default values when a sensible default exists. Functions keep programs short and easy to test, and each should do one job.
:::code python | A reusable function
def grade(score, pass_mark=50):
    """Return 'pass' or 'fail' for a score."""
    return "pass" if score >= pass_mark else "fail"

print(grade(72))
print(grade(40, pass_mark=35))
:::exercise
Write is_palindrome(text) that returns True when a word reads the same backwards.
:::hint
Compare text.lower() with text.lower()[::-1].
:::quiz
Q: What does Python use to define a block of code?
- Curly braces
* Indentation
- Semicolons
> Consistent indentation is part of Python's syntax.

Q: What does range(3) produce?
* 0, 1, 2
- 1, 2, 3
- 0, 1, 2, 3
> range stops before the end value.

Q: What does return do in a function?
- Prints a value
* Sends a value back to the caller and ends the function
- Defines a variable
> return hands back the result.

:::module Data Structures and Files
summary: Work with lists, dictionaries, sets, files and errors.
:::lesson Lists, dictionaries, tuples and sets | 14
A **list** is an ordered, changeable collection: `[3, 1, 2]`. A **dictionary** maps keys to values: `{"name": "Sara"}`. A **tuple** is ordered but fixed, and a **set** keeps only unique values. Use a **list comprehension** to build a list in one line.
:::code python | Common collection patterns
scores = {"Sara": 82, "Omar": 67, "Hina": 91}

passed = [name for name, s in scores.items() if s >= 70]
average = sum(scores.values()) / len(scores)

print(passed)
print(round(average, 1))
:::exercise
Given a list of words, build a dictionary that counts how many times each word appears.
:::hint
Loop over the words and use counts[word] = counts.get(word, 0) + 1.
:::lesson Files, modules and exceptions | 14
Open files with a `with` block, which closes them for you. Import other code with `import`. Wrap risky code in `try` and `except` so one bad input does not crash the program, and catch the specific error you expect.

Use the `pathlib` module for file paths so code works on Windows, macOS and Linux. In your own modules, put the starting code under `if __name__ == "__main__":` so importing the file does not run it.
:::code python | Reading a file safely
try:
    with open("notes.txt", encoding="utf-8") as f:
        lines = f.read().splitlines()
    print(f"{len(lines)} lines")
except FileNotFoundError:
    print("notes.txt was not found")
:::exercise
Write a program that saves three lines typed by the user to a file and then reads them back.
:::quiz
Q: Which collection stores key-value pairs?
- list
- tuple
* dict
> A dictionary maps keys to values.

Q: Why use a with block to open files?
* It closes the file automatically, even after an error
- It makes the file read-only
- It speeds up the file
> with handles cleanup for you.

Q: Which error is raised when a file does not exist?
- ValueError
* FileNotFoundError
- KeyError
> Catch the specific exception you expect.

:::module Object-Oriented Python and Projects
summary: Model real things with classes, then apply everything in projects.
:::lesson Classes and objects | 14
A **class** is a blueprint and an **object** is one thing made from it. `__init__` sets up a new object, and `self` refers to that object. Methods are functions that belong to the class. Use classes when data and the behaviour that works on it belong together.
:::code python | A bank account class
class Account:
    def __init__(self, owner, balance=0):
        self.owner = owner
        self.balance = balance

    def deposit(self, amount):
        if amount <= 0:
            raise ValueError("Amount must be positive")
        self.balance += amount

acct = Account("Sara")
acct.deposit(100)
print(acct.owner, acct.balance)
:::exercise
Add a withdraw method that refuses to take out more than the balance.
:::hint
Raise ValueError when amount is greater than self.balance.
:::lesson Planning and finishing a project | 15
Break a project into small steps and get the smallest version working first. Write functions for each job, test them with simple examples, then add features one at a time. Keep your code readable: clear names, short functions and a few helpful comments.
:::exercise
Write a plan for a to-do list program: list the data you store, the functions you need, and the order you will build them.
:::quiz
Q: What does self refer to inside a method?
- The class itself
* The object the method was called on
- A global variable
> self is the current instance.

Q: What does __init__ do?
* Sets up a new object when it is created
- Deletes an object
- Imports a module
> It is the initializer.

Q: What is a good first step for a new project?
- Write all the code at once
* Get the smallest working version running first
- Skip testing
> Small steps make bugs easy to find.

:::project mini | Number guessing game
Build a command-line game where the computer picks a number from 1 to 50 and the player guesses with higher or lower hints.
- Uses the random module and a loop
- Counts guesses and handles non-numeric input
:::project final | Expense tracker
Build a command-line tool that records expenses with a category and amount, saves them to a file and prints a summary per category.
- An Expense class and functions for add, list and summary
- Data saved to and loaded from a file
- Error handling for bad input
- A README explaining how to run it
:::resource docs | The Python Tutorial | https://docs.python.org/3/tutorial/
:::resource docs | Python standard library | https://docs.python.org/3/library/
:::resource article | PEP 8 style guide | https://peps.python.org/pep-0008/
:::exam
Q: Which keyword defines a function?
- func
* def
- function
> Python functions start with def.

Q: What is the result of len([4, 8, 15])?
- 2
* 3
- 15
> len counts items.

Q: Which structure removes duplicate values?
* set
- tuple
- list
> Sets contain unique items.

Q: What happens when an exception is not caught?
* The program stops with an error message
- Python fixes it
- The line is skipped
> Use try and except to handle expected errors.


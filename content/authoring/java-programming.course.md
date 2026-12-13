:::course
slug: java-programming
title: Java Programming
category: Programming
summary: Object-oriented Java for real-world applications.
difficulty: beginner
hours: 18
cover: https://images.unsplash.com/photo-1515378791036-0648a3ef77b2?auto=format&fit=crop&w=900&q=70
roadmap: Four stages: Java basics, control flow and methods, object-oriented programming, then collections, exceptions and projects.
:::overview
Java is a strongly typed, object-oriented language used for enterprise systems, Android and large backends. This path starts from zero and builds up to classes, collections and a finished project.

You will write and run code in each lesson and test yourself with quizzes.
:::objectives
- Compile and run Java programs
- Use variables, types, operators and control flow
- Write and call methods
- Design classes with encapsulation, inheritance and interfaces
- Use ArrayList and HashMap
- Handle exceptions and build a small project
:::prereqs
- Install JDK 17 or newer
- No programming experience required

:::module Java Basics
summary: Write your first program and learn types, variables and operators.
:::lesson Your first program and types | 10
Every Java program lives in a **class**, and execution starts in the `main` method. Java is **statically typed**: you declare a type for each variable, such as `int`, `double`, `boolean`, `char` or `String`. Compile with `javac` and run with `java`.

Class names start with a capital letter and match the file name, so `Main` lives in `Main.java`. Statements end with a semicolon, and Java is case sensitive: `String` and `string` are different. Read compiler errors from the first one down, because later errors are often caused by the first.
:::code java | Hello Java
public class Main {
    public static void main(String[] args) {
        String name = "Sara";
        int age = 21;
        double height = 1.65;
        System.out.println(name + " is " + age + " and " + height + " m tall.");
    }
}
:::exercise
Write a program that stores two numbers in variables and prints their sum, difference and product.
:::lesson Operators and user input | 12
Arithmetic uses `+ - * / %`. Dividing two ints gives an int, so `7 / 2` is `3`; use a double for decimals. Read input with `Scanner`. Compare strings with `.equals()`, never `==`.

Increase a number with `i++` and combine assignment with `+=`. Be careful: `"5" + 3` joins text and gives `53`, while `5 + 3` gives `8`. Close the Scanner when you are finished, or let a try-with-resources block do it.
:::code java | Reading input
import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        System.out.print("Your name: ");
        String name = in.nextLine();
        System.out.println("Hello, " + name + "!");
    }
}
:::exercise
Ask for a temperature in Celsius and print it in Fahrenheit.
:::hint
Fahrenheit = celsius * 9 / 5 + 32. Use double so you keep decimals.
:::quiz
Q: Where does a Java program start running?
- The first line of the file
* The main method
- The constructor
> main is the entry point.

Q: How should you compare two Strings for equal text?
- ==
* equals()
- =
> equals compares contents; == compares references.

Q: What is 7 / 2 when both are ints?
- 3.5
* 3
- 4
> Integer division drops the remainder.

:::module Control Flow and Methods
summary: Decisions, loops and reusable methods.
:::lesson Conditions and loops | 12
Use `if / else if / else` and `switch` for decisions. Loop with `for`, `while` or `do...while`; the enhanced `for` loop reads each item in an array. Arrays have a fixed size and zero-based indexes.

Combine conditions with `&&` (and), `||` (or) and `!` (not). Always use braces even for one-line blocks, because skipping them is a common cause of bugs. Watch for off-by-one errors: an array of length 3 has indexes 0, 1 and 2.
:::code java | Loops and arrays
int[] scores = {72, 45, 88};
int total = 0;
for (int s : scores) {
    total += s;
}
System.out.println("Average: " + (double) total / scores.length);
:::exercise
Find the largest number in an int array without using a library method.
:::lesson Methods | 12
A **method** is a named block of code with a return type and parameters. Use `void` when nothing is returned. **Overloading** lets several methods share a name with different parameters. Small methods that do one job are easier to read and test.

Parameters are copies of the values you pass in, so changing a number inside a method does not change the caller's variable. Name methods with verbs such as `calculateTotal` and keep them short enough to understand at a glance.
:::code java | Methods
public static int max(int a, int b) {
    return a > b ? a : b;
}

public static double average(int[] values) {
    int sum = 0;
    for (int v : values) sum += v;
    return (double) sum / values.length;
}
:::exercise
Write isPrime(int n) and print all primes up to 50.
:::quiz
Q: What is the first index of a Java array?
* 0
- 1
- -1
> Arrays are zero-based.

Q: What does void mean for a method?
- It returns zero
* It returns nothing
- It is private
> void methods do not return a value.

Q: What is method overloading?
* Methods with the same name and different parameters
- Calling a method too often
- A method that never ends
> Overloads differ by parameter lists.

:::module Object-Oriented Programming
summary: Classes, encapsulation, inheritance and interfaces.
:::lesson Classes, objects and encapsulation | 14
A **class** defines fields (data) and methods (behaviour); an **object** is an instance made with `new`. **Encapsulation** means keeping fields `private` and exposing safe methods, so the object controls its own data. A **constructor** sets up a new object.
:::code java | An encapsulated class
public class Account {
    private double balance;

    public Account(double opening) { this.balance = opening; }

    public void deposit(double amount) {
        if (amount <= 0) throw new IllegalArgumentException("Amount must be positive");
        balance += amount;
    }

    public double getBalance() { return balance; }
}
:::exercise
Create a Student class with a private name and grade, a constructor, getters, and a method that says whether the student passed.
:::lesson Inheritance and interfaces | 14
**Inheritance** lets a class reuse another with `extends`. Override a method to change its behaviour. An **interface** lists methods a class promises to provide, and a class can implement several. Prefer interfaces to describe abilities and inheritance for true "is a" relationships.
:::code java | Interface and implementation
interface Shape { double area(); }

class Circle implements Shape {
    private final double r;
    Circle(double r) { this.r = r; }
    public double area() { return Math.PI * r * r; }
}

class Square implements Shape {
    private final double side;
    Square(double side) { this.side = side; }
    public double area() { return side * side; }
}
:::exercise
Add a Triangle class to the example and print the total area of a list of shapes.
:::quiz
Q: Why make fields private?
* So only the class controls how its data changes
- To make code slower
- Java requires it
> Encapsulation protects data.

Q: What keyword makes a class inherit from another?
- implements
* extends
- inherits
> extends is used for class inheritance.

Q: What does an interface contain?
* Methods a class promises to provide
- Only variables
- A main method
> Implementing classes fill in the behaviour.

:::module Collections, Exceptions and Projects
summary: Use ArrayList and HashMap, handle errors and finish a project.
:::lesson Collections | 12
`ArrayList` is a resizable list and `HashMap` stores key-value pairs. Use generics so the compiler knows the type: `List<String>`. Prefer the interface type on the left (`List`, `Map`) and the class on the right.

Use `list.size()`, `list.get(i)` and `list.remove(i)` for lists, and `map.containsKey(k)` before reading a key. A `HashMap` does not keep insertion order; use `LinkedHashMap` if you need it and `TreeMap` for sorted keys.
:::code java | List and map
import java.util.*;

List<String> names = new ArrayList<>();
names.add("Sara");
names.add("Omar");

Map<String, Integer> scores = new HashMap<>();
scores.put("Sara", 82);
scores.put("Omar", 67);

for (String n : names) {
    System.out.println(n + ": " + scores.get(n));
}
:::exercise
Count how many times each word appears in an array of words using a HashMap.
:::lesson Exceptions and finishing a project | 14
An **exception** signals an error. Use `try / catch` for errors you can handle and `finally` for cleanup. Checked exceptions must be declared or caught; unchecked ones such as `NullPointerException` usually mean a bug. For projects, plan classes first, build the smallest working version, then add features.
:::code java | Catching an exception
try {
    int n = Integer.parseInt("abc");
} catch (NumberFormatException e) {
    System.out.println("Please enter a number");
}
:::exercise
Read a number from the user and keep asking until they enter a valid integer.
:::quiz
Q: What does generics in List<String> provide?
* Compile-time type safety
- Faster loops
- Automatic sorting
> The compiler rejects non-String values.

Q: Which block always runs after try and catch?
- else
* finally
- default
> finally is used for cleanup.

Q: Which collection stores key-value pairs?
- ArrayList
* HashMap
- int[]
> A Map links keys to values.

:::project mini | Student grade manager
Build a console program that stores students and their marks in a list, and prints the average and the highest mark.
- A Student class with private fields
- Uses ArrayList and a loop
:::project final | Library management system
Build a console application to add books, borrow and return them, and list available books. Model it with classes and interfaces.
- Book, Member and Library classes with encapsulation
- A collection to store books and members
- Exception handling for invalid actions
- README with run instructions
:::resource docs | Dev.java learning path | https://dev.java/learn/
:::resource docs | Java documentation | https://docs.oracle.com/en/java/
:::resource article | Java Tutorials | https://docs.oracle.com/javase/tutorial/
:::exam
Q: Which keyword creates a new object?
- create
* new
- make
> new allocates an object and calls the constructor.

Q: Which type holds true or false?
* boolean
- bit
- Boolean int
> boolean is the primitive true/false type.

Q: What does extends do?
* Makes a class inherit from another
- Imports a package
- Creates an interface
> It sets up inheritance.

Q: How do you handle an error you expect?
* try and catch
- Ignore it
- Restart
> Catch specific exceptions.


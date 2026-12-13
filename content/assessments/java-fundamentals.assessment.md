:::assessment
slug: java-fundamentals
title: Java Fundamentals
skill: Java
description: Types, classes, inheritance, collections and exceptions, with practical output questions.
minutes: 15
pass: 60
course: java-programming
:::questions
T: Basics
Q: Where does a Java program start running?
- The first line of the file
* The main method
- The constructor
- The static block
> main is the entry point.

Q: Which type holds true or false?
- bit
- Bool
* boolean
- int
> boolean is the primitive true/false type.

Q: What is 7 / 2 when both numbers are int?
- 3.5
* 3
- 4
- 2
> Integer division drops the remainder.

T: Object-oriented programming
Q: Why are fields usually made private?
* So the class controls how its data changes
- To make the program run faster
- Java requires it
- To save memory
> That is encapsulation.

Q: Which keyword makes a class inherit from another class?
- implements
* extends
- inherits
- super
> implements is used for interfaces.

QM: Which of these are primitive types in Java? (select all that apply)
* int
* double
* boolean
- String
- Integer
> String and Integer are classes, not primitives.

T: Collections and exceptions
Q: Which collection stores key-value pairs?
- ArrayList
* HashMap
- int[]
- StringBuilder
> A Map links keys to values.

Q: Which block always runs after try and catch?
- else
* finally
- default
- end
> finally is used for cleanup.

T: Practical
QS: What does this code print?
| String s = "Java";
| System.out.println(s.length());
= 4
> The string has four characters.

QS: What does this code print?
| int x = 5;
| x += 3;
| System.out.println(x * 2);
= 16
> x becomes 8, then 8 * 2 = 16.

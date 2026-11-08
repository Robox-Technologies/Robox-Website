---
title: Example Lesson
description: A template lesson plan showing every part of an article.
order: 1
---

| Year level | Duration   | Subject                  |
| ---------- | ---------- | ------------------------ |
| Years 5–8  | 60 minutes | Digital Technologies, DT |

## Learning outcomes

By the end of this lesson, students will be able to:

- Explain what a sensor is and why robots need them.
- Write a program that reacts to its surroundings.
- Debug a program by predicting, testing and changing one thing at a time.

## You will need

- One Ro/Box per group of 2–3 students, charged
- A laptop or iPad per group with the [Ro/Box Hub](/hub) open

> [!TIP] Before class
> Charge every Ro/Box the night before and check each one connects to the hub.

## Lesson steps

### 1. Warm up (10 minutes)

Ask the class how a robot vacuum knows not to fall down the stairs, then introduce the word **sensor**.

### 2. Demonstrate (10 minutes)

Show this program on the projector and ask students to predict what it does before you run it:

```python title="demo.py"
print("Driving until something is close...")
while ultrasonic.distance() > 15:
    motors.run_motors(50, 50)
motors.stop_motors()
print("Stopped!")
```

```output
Driving until something is close...
Stopped!
```

A code block with no title falls back to "Python":

```python
# Comments, strings, numbers, keywords and function calls all get their own colour.
def spin(times):
    for i in range(times):
        motors.steer_motors(100, 60)
        time.sleep(0.5)
    return True

spin(3)
```

An output panel on its own, with no code above it:

```output
Distance: 42 cm
Distance: 17 cm
Distance: 9 cm
```

A non-Python block, to check the language label:

```bash title="terminal"
pip install roboxlib
```

### 3. Build and test (30 minutes)

1. Groups recreate the program in blocks or Python.
2. Each group runs it against a wall, a chair leg and a hand.
3. Groups change the `15` and record what happens.

> [!WARNING]
> Keep robots away from table edges. The ultrasonic sensor can't see a drop, only things in front of it.

> [!TRY] Extension
> Instead of stopping, can the robot turn away and keep driving? Here's a starting point:
>
> ```python title="extension.py"
> while True:
>     if ultrasonic.distance() < 15:
>         motors.steer_motors(100, 50)
>     else:
>         motors.run_motors(50, 50)
> ```
>
> - Try changing the turn direction.
> - What happens with a smaller distance?

### 4. Reflect (10 minutes)

Each group shares one thing that surprised them and one bug they fixed.

> [!TIP]
> A callout with no custom title uses its default one. This one should say **Tip**, and it links to the [Ro/Box Hub](/hub) with some `inline code`.

> A plain blockquote, with no marker, should stay a normal quote.

## Assessment

| Criteria                | Developing                  | Achieved                                |
| ----------------------- | --------------------------- | --------------------------------------- |
| Uses a sensor           | Runs the demo program as is | Changes the distance and explains why   |
| Debugs a program        | Needs help finding the bug  | Predicts, tests and fixes one change    |
| Explains `while` loops  | Describes what it does      | Explains when the loop stops            |

# =============================================================================
# Python Type Hints + Pydantic: Practice Worksheet (FastAPI style)
# =============================================================================
#
# Reference: https://fastapi.tiangolo.com/python-types/
#
# How to use this file
# --------------------
# 1. Read each question.
# 2. For CONCEPTUAL questions, replace the placeholder with your own words:
#
#        # Answer:
#
#    Keep answers in your own voice. Short and precise beats long and vague.
# 3. For HANDS-ON prompts, write real Python under:
#
#        # Your code here:
#
#    Uncomment or add code beneath the prompt. The file should still import
#    cleanly when you are done.
# 4. Nothing here is pre-filled with answers. That is intentional. Struggle a
#    little first, then check the docs.
#
# Goal: by the end you should be able to read any FastAPI signature and know
# exactly what Python and Pydantic are doing with those annotations at runtime.
#
# Tip: run `python -m py_compile api/python_types_practice.py` after each
# section to catch syntax errors early.
#
# =============================================================================


# =============================================================================
# SECTION 0: Warm-up mental model
# =============================================================================

# Q0.1 (conceptual)
# In one or two sentences, what is a "type hint" in Python? Is it enforced by
# the Python interpreter at runtime?
#
# Answer: it means when we define function we need to declare the variable types and no it is not enforced by python runtime

"""
Q0.1 SCORE: 0.5 / 1

Review:
  Right: you correctly say the interpreter does NOT enforce annotations at
    runtime, which is the important half of the question.
  Gap: a type hint is an optional annotation of an expected type, not a
    requirement, so "we need to declare" is one word too strong. It also
    applies to plain variables, attributes, and class fields, not only to
    function parameters.

Reference answer:
  A type hint is an annotation written next to a name that records the type the
  author expects, for example `age: int` or `def f(name: str) -> str`. Python
  stores it in the object's `__annotations__` and otherwise ignores it: nothing
  is checked, converted, or rejected at runtime when the function is called.
"""


# Q0.2 (conceptual)
# Name two concrete benefits of type hints that have nothing to do with
# FastAPI: one for humans, one for tooling.
#
# Answer:Readability for human 

"""
Q0.2 SCORE: 0.5 / 1

Review:
  Right: readability for humans is a valid human-facing benefit.
  Gap: the prompt asked for two benefits, one for humans and one for tooling.
    You gave the human side only, so the tooling side is missing.

Reference answer:
  For humans: the signature documents intent at the call site, so a reviewer
  knows what goes in and what comes out without reading the body.
  For tooling: editors and type checkers (mypy, pyright, Pylance) can
  autocomplete attribute and method names and flag wrong-type calls before the
  code ever runs.
"""


# Q0.3 (conceptual)
# FastAPI advertises "editor support everywhere". What is the mechanism that
# makes autocomplete and inline error hints work from annotations alone?
#
# Answer:type hints

"""
Q0.3 SCORE: 0 / 1

Review:
  The answer restates the question instead of naming a mechanism. Section 0 is
  the mental model section, so this one needs one more step: annotations are
  plain data that other programs can read.

Reference answer:
  Annotations are stored as ordinary data in `__annotations__`, so any program
  can read them through `inspect.signature` or `typing.get_type_hints` without
  running your code. Editors and language servers read those same annotations
  by static analysis, which is what drives autocomplete and inline error hints.
  FastAPI goes one step further: it reads annotations at import time and builds
  a Pydantic model from them, which is what makes runtime validation possible.
  So the mechanism is not "type hints" by itself, it is annotations being
  introspectable data that a static analyzer or a framework chooses to read.
"""


# =============================================================================
# SECTION 1: Simple scalar type hints
# =============================================================================
#
# Covered types: str, int, float, bool, bytes
#
# Note: in Python, `bool` is a subclass of `int`. Watch for that in Section 3.

# Q1.1 (conceptual)
# Write the annotated signature for a function `get_greeting` that takes a
# `name` string and returns a string. Do not write the body here; just the
# signature as a comment or under the coding prompt below.
#
# Answer:
def get_greeting(name:str, )->str :
    return f"Hello,{name}"

"""
Q1.1 SCORE: 1 / 1

Review:
  Correct: the parameter is annotated `str` and the return is annotated `str`.
  Giving a working body is fine even though only the signature was asked for.
  One nit: the stray trailing comma after `name: str` is legal Python but reads
  as a leftover. Write `def get_greeting(name: str) -> str:`.

Reference answer:
  def get_greeting(name: str) -> str: ...
"""


# Q1.2 (conceptual)
# Why do we annotate the RETURN type as well as the parameters? Give one reason
# related to FastAPI responses and one related to your editor.
#
# Answer:

"""
Q1.2 SCORE: 0 / 1

Review:
  Left blank. The return annotation is the half of a signature people skip, so
  this one is worth redoing from memory.

Reference answer:
  FastAPI responses: the return annotation is what FastAPI builds the response
  model from. It serializes and filters outgoing data against that type and
  documents the response shape in the OpenAPI schema behind /docs.
  Editor: with a known return type the editor autocompletes attributes and
  methods on the result and flags misuse at the call site. If get_greeting is
  annotated `str`, `greeting.upper()` autocompletes; if it were annotated `int`,
  the editor flags the mistake before anything runs.
  Summary: parameters protect the way in, return types protect the way out.
"""

# Q1.3 (conceptual)
# `bool` is a subclass of `int` in Python. Why does that matter when you accept
# `int` in an API and a client sends `true`? State what you expect FastAPI to
# do, then verify later in Section 7.
#
# Answer:

"""
Q1.3 SCORE: 0 / 1

Review:
  Left blank. The trap is that True IS an int to Python, so a naive isinstance
  check passes and nothing complains at the interpreter level.

Reference answer:
  `bool` is a subclass of `int`, so `isinstance(True, int)` is True and the
  value sails through an `int` annotation with no error. Python itself raises
  nothing. The layer that matters is Pydantic: in Pydantic v2 smart mode a JSON
  `true` sent for an `int` field is rejected with an `int_type` error, because
  bools are explicitly excluded from int coercion. So expect the interpreter to
  accept the value silently while FastAPI answers 422. Verify in Section 7.
  If you want your own guard, compare `type(value) is int` instead of using
  isinstance, because isinstance accepts the subclass.
"""

# Q1.4 (hands-on)
# Define each of these with correct scalar annotations, then print a result:
#   - get_full_name(first_name, last_name) -> str
#   - get_age_in_months(age_years) -> int
#   - get_price_with_tax(price, tax_rate) -> float
#   - is_adult(age) -> bool
#   - get_first_byte(payload) -> int   (payload is bytes; return payload[0])
#
# Your code here:
def get_full_name(first_name: str, last_name:str) -> str:
    return f"{first_name} {last_name}"
def get_age_in_months(age_years : int) -> int:
    return age_years * 12
def get_price_with_tax(price :float, tax_rate:float) -> float:
    return price * tax_rate
def is_adult(age:int) -> bool:
    return age>18
def get_first_byte(payload: bytes)->int:
    return payload[0]

"""
Q1.4 SCORE: 0.5 / 1

Review:
  Right: all five annotations are correct, including `bytes` in and `int` out
  for get_first_byte. That is the actual skill this question tests.
  Bugs and gaps:
  1. get_price_with_tax returns `price * tax_rate`. With price=100.0 and
     tax_rate=0.2 you get 20.0, not 120.0, because the tax rate is a rate and
     not a multiplier. Use `price * (1 + tax_rate)`.
  2. is_adult returns `age > 18`, so an 18 year old is reported as not an
     adult. Use `age >= 18`.
  3. The prompt asked you to print a result. There is no call and no print, so
     neither bug above could show itself.

Reference answer:
  def get_full_name(first_name: str, last_name: str) -> str:
      return f"{first_name} {last_name}"

  def get_age_in_months(age_years: int) -> int:
      return age_years * 12

  def get_price_with_tax(price: float, tax_rate: float) -> float:
      return price * (1 + tax_rate)

  def is_adult(age: int) -> bool:
      return age >= 18

  def get_first_byte(payload: bytes) -> int:
      return payload[0]

  print(get_full_name("Ada", "Lovelace"), get_age_in_months(30),
        get_price_with_tax(100.0, 0.2), is_adult(18), get_first_byte(b"AB"))
"""


# Q1.5 (hands-on)
# Call each function from Q1.4 with one correct argument and one wrong-type
# argument (for example a str where an int is expected). Run the file.
# Observation: does Python raise a TypeError for the wrong type on its own?
# Write what actually happened.
#
get_full_name(18,"sam")
#
# Observation:
if __name__== "__main__":
    print(get_full_name(18,"sam"))
    #even when I passed the incorrect type, Python did not raise a TypeError on its own.

"""
Q1.5 SCORE: 0.5 / 1

Review:
  Right: your observation is the correct conclusion, and you proved it by
  running the code. Passing 18 where `name: str` is annotated produced no
  TypeError. That is the lesson of the whole section.
  Gap: the prompt asked you to call EACH function from Q1.4, once with a
  correct argument and once with a wrong-type argument. Only get_full_name was
  called, and only with a wrong type, so there is no correct baseline call for
  comparison. Also note the bare `get_full_name(18, "sam")` above the
  `if __name__ == "__main__":` guard duplicates the call inside it and runs on
  import, which is dead weight.

Reference answer:
  get_full_name("Ada", "Lovelace")  -> "Ada Lovelace", fine
  get_full_name(18, "Lovelace")     -> "18 Lovelace", no TypeError
  get_price_with_tax("100", 0.2)    -> TypeError, but raised by the float
                                       multiply inside the body, never by the
                                       annotation
  get_age_in_months("30")           -> the string 30 repeated 12 times,
                                       silently wrong with no error at all
  Conclusion: annotations are metadata, not a contract. Python raises TypeError
  only when an operation is impossible for the value it received, never because
  the value disagrees with the annotation.
"""
# Q1.6 (conceptual)
# A parameter annotated `bytes` arrives from an HTTP JSON request. What is the
# practical problem, and what does FastAPI do about it? (Hint: JSON has no
# bytes type. Think about encodings.)
#
# Answer:
#json only keep text, bool and numbers so it cannot place raw bytes. and fastapi expect the text that usually is in base64 encoding format and decodes it back to bytes.

"""
Q1.6 SCORE: 0.5 / 1

Review:
  Right: JSON has no bytes type, so raw bytes cannot cross the wire. You also
  named the practical consequence, that the value must travel as text.
  Gap: the base64 claim is wrong for Pydantic v2 and FastAPI. Pydantic converts
  an incoming string for a `bytes` field by encoding it as UTF-8. It does not
  detect, validate, or unwrap base64. So posting base64 text into a `bytes`
  field hands you the base64 characters as bytes, which is almost never what
  you want. Base64 is a convention you implement yourself, not something
  FastAPI does for you.

Reference answer:
  JSON is a text format, so `bytes` cannot be represented in a request body.
  Practical problem: the client must encode binary data as text, which inflates
  it by roughly a third with base64, the server has to decode it again, and you
  have to be explicit about the character encoding.
  What FastAPI actually does: for a `bytes` annotation the JSON string value is
  encoded as UTF-8 and handed to your function as bytes. That is a conversion,
  not a validation, and it is not base64 aware.
  For real binary uploads use an upload endpoint (UploadFile). For a JSON API,
  declare an explicit base64 `str` field and decode it in your own code so the
  contract is visible in the schema.
"""

# =============================================================================
# SECTION 2: Generic collection types
# =============================================================================
#
# Modern built-in generics: list[str], dict[str, float], set[bytes],
# tuple[int, int, str], and the variable-length form tuple[int, ...]

# Q2.1 (conceptual)
# What does `list[str]` tell a reader that plain `list` does not? Does the
# runtime enforce that every element really is a str?
#
# Answer: every elemnt is a str but in runtime it doesn't enforce it

"""
Q2.1 SCORE: 1 / 1

Review:
  Correct on both halves: the element type is declared for the reader, and the
  runtime does not enforce it. Typo: "elemnt". Worth adding the mechanism, the
  hint lives in `__annotations__` and the list object itself has no idea what
  it was annotated with.

Reference answer:
  `list[str]` tells the reader, the editor, and the type checker that every
  element is meant to be a `str`, so element-level methods autocomplete and
  wrong element uses get flagged. Plain `list` says nothing about elements.
  The runtime does not enforce it: `xs: list[str] = [1, 2]` runs fine, and
  appending a float to a variable annotated `list[str]` is accepted silently.
  Validation happens only when a library such as Pydantic reads the annotation.
"""


# Q2.2 (conceptual)
# Explain the difference in meaning between these two annotations:
#     tuple[int, int, str]
#     tuple[int, ...]
# Give a realistic API example for each.
#
# Answer:first one all elements have specific types (int, int, str), second one all elements are int , but we do not know how many elements there will be.
# tuple[1,2,"sam"]
# tuple[1,2,4,4,4,3,1]

"""
Q2.2 SCORE: 0.5 / 1

Review:
  Right: your reading of both forms is accurate, including the variable-length
  meaning of the ellipsis form, and your two literal tuples match your own
  explanation.
  Gap: the prompt asked for a realistic API example for each. Bare literals are
  not API examples, they do not say what the data represents. One sentence per
  form naming a real payload would have made this a full score.

Reference answer:
  `tuple[int, int, str]` is fixed-length and positional: exactly three elements,
  the first two ints and the third a str. API example: a display dimension
  payload such as `(1920, 1080, "px")`, where each position carries a distinct
  meaning and the third element is the unit.
  `tuple[int, ...]` is variable-length and homogeneous: zero or more ints.
  API example: weekly step counts `(8000, 12000, 9500, ...)`, or a batch of
  sensor readings where only the element type matters and the length is data.
  Practical note: a fixed tuple is validated position by position, and a wrong
  arity is a 422 before your function body ever runs.
"""


# Q2.3 (conceptual)
# Why does `dict[str, float]` need two type parameters while `set[bytes]` needs
# only one? Generalize: what do the parameters describe?
#
# Answer:becasue dictionary needs one for key and one for value, while set only needs one for its elements. The parameters describe the types of the keys and values (or elements) in the collection.

"""
Q2.3 SCORE: 1 / 1

Review:
  Correct and complete. You separated the two roles a mapping describes (key
  type, value type) from the single element type a set describes, and you
  generalized to "the types of what the collection holds". Typo: "becasue".

Reference answer:
  A dict is a mapping, so it has two roles to describe: the type of its keys and
  the type of its values. A set is a container of single values, so one
  parameter is enough. Generalization: the type parameters describe the types of
  the values the container holds, in the order that container defines them.
  Same reason `tuple[int, str]` needs one parameter per position while
  `tuple[int, ...]` needs only one.
"""


# Q2.4 (hands-on)
# Annotate and implement:
#   - unique_tags(raw) -> set[str]        # split a comma string, strip, drop empties
#   - average_score(scores) -> float      # scores: list[float], guard against empty
#   - point_xyz(coords) -> tuple[int, int, int]
#   - lookup_prices(names) -> dict[str, float]  # names: list[str], fake deterministic prices
#   - join_bytes(chunks) -> bytes         # chunks: list[bytes]
#
# Your code here:
def unique_tags(raw:str) -> set[str]:
    return {tag.strip() for tag in raw.split(",") if tag.strip()}

def average_score(scores: list[float]) -> float :
    if  len(scores)==0:
        return 0.0
    return sum(scores)/len(scores)
def point_xyz(coords) -> tuple[int, int, int]:
    return(tuple(coords[:3]))
def lookup_prices(names: list[str]) -> dict[str, float]:
    for name in names:
        return {name: float(len(name))} 
def join_bytes(chunks: list[bytes]) -> bytes:
    for chunk in chunks:
        return " ".join(chunks)

"""
Q2.4 SCORE: 0.5 / 1

Review:
  Right: unique_tags and average_score are both correct, including the empty
  guard and the set comprehension with the strip-and-drop-empty filter.
  point_xyz works for a 3-element input.
  Bugs to fix:
  1. lookup_prices returns inside the loop. `return` ends the function
     immediately, so you always get a dict with a single entry and never look
     at the rest of `names`. Build the dict, then return it after the loop.
  2. join_bytes has two separate problems. It also returns inside the loop, and
     `" ".join(chunks)` is wrong twice: joining with a `str` separator raises
     TypeError because the elements are bytes, and the result would be a `str`
     even if it worked, while your annotation promises `bytes`. Use
     `b"".join(chunks)`.
  3. point_xyz leaves the parameter unannotated. Annotate it too, for example
     `coords: tuple[int, int, int]`, and return `coords[:3]` directly instead
     of wrapping the slice in another tuple().
  General note: no calls and no prints, so nothing here proves behavior. Three
  of the five functions quietly return None for empty input.

Reference answer:
  def unique_tags(raw: str) -> set[str]:
      return {tag.strip() for tag in raw.split(",") if tag.strip()}

  def average_score(scores: list[float]) -> float:
      if not scores:
          return 0.0
      return sum(scores) / len(scores)

  def point_xyz(coords: tuple[int, int, int]) -> tuple[int, int, int]:
      return coords[:3]

  def lookup_prices(names: list[str]) -> dict[str, float]:
      return {name: float(len(name)) for name in names}

  def join_bytes(chunks: list[bytes]) -> bytes:
      return b"".join(chunks)
"""

# Q2.5 (hands-on)
# Write a function `describe_items(items: list[str] | list[int]) -> str` that
# returns a string stating the element type and count. Then call it with both a
# list of strings and a list of ints.
#
# Your code here:
def describe_items(items: list[str] | list[int]) -> str:
    if not items:
        return "0 item empty"
    return f"{len(items)} items for type{items[0].__name__}"

"""
Q2.5 SCORE: 0.5 / 1

Review:
  Right: the signature matches the prompt exactly, the union is written in the
  modern `|` style, and the empty-input branch is a good instinct.
  Bug: `items[0].__name__` raises AttributeError. A list element is an
  instance, and instances do not carry `__name__`, only classes do. Use
  `type(items[0]).__name__`.
  Gap: the prompt asked you to call it with a list of strings and a list of
  ints. There are no calls, which is why the AttributeError never surfaced.

Reference answer:
  def describe_items(items: list[str] | list[int]) -> str:
      if not items:
          return "0 items of unknown type"
      return f"{len(items)} items of type {type(items[0]).__name__}"

  print(describe_items(["a", "b"]))   -> 2 items of type str
  print(describe_items([1, 2, 3]))    -> 3 items of type int
  print(describe_items([]))           -> 0 items of unknown type
"""

# Q2.6 (conceptual)
# Why is a mutable default argument like `def f(items: list[str] = [])` a bug in
# Python, independent of type hints? What is the standard fix?
#
# Answer: I think we cannot say this is a bug, it has a functionality that add everything in one list

"""
Q2.6 SCORE: 0 / 1

Review:
  Incorrect, and the standard fix is missing. It is a bug. You are right that
  the shared behavior exists, but that accumulation is exactly the bug, not a
  feature. The default value is created once, when the `def` statement runs,
  not once per call.

Reference answer:
  Default arguments are evaluated once, at function definition time, and the
  resulting object is stored on the function object. Every call that omits the
  argument receives that same list. So `def f(items: list[str] = [])` shares
  one list across all calls: append in one call and the next caller sees it.
  That is shared mutable state, and it is unrelated to type hints, which is why
  the question says independent of type hints.
  Standard fix: default to a sentinel, usually None, and build the container
  inside the body.

  def f(items: list[str] | None = None) -> list[str]:
      items = [] if items is None else items
      items.append("x")
      return items

  Contrast with Pydantic: a `tags: list[str] = []` field on a BaseModel is safe
  because Pydantic copies the default per instance, which is covered in Q5.7.
"""


"""
SECTION 0-2 SCORECARD
=====================

Section 0 (mental model)          1.0 / 3.0
  Q0.1 0.5   Q0.2 0.5   Q0.3 0.0

Section 1 (scalar hints)          2.5 / 6.0
  Q1.1 1.0   Q1.2 0.0   Q1.3 0.0
  Q1.4 0.5   Q1.5 0.5   Q1.6 0.5

Section 2 (collection generics)   3.5 / 6.0
  Q2.1 1.0   Q2.2 0.5   Q2.3 1.0
  Q2.4 0.5   Q2.5 0.5   Q2.6 0.0

TOTAL                             7.0 / 15.0    46.7 percent

Solid: Q1.1, Q2.1, Q2.3. Wrong answers: none that are wrong in concept except
Q2.6, which is a real misconception worth fixing now.

Top 3 things to focus on
------------------------
1. Run the code you write. Q1.5, Q2.4, and Q2.5 each contain a bug that one
   single call would have exposed: a return inside a for loop, a str-versus
   bytes join, and `items[0].__name__` on an instance. Printing a result is not
   ceremony, it is the feedback loop, and this worksheet keeps asking for it.
2. Answer every half of a two-part question. Q0.2, Q1.6, and Q2.2 lost points
   for a missing second half (the tooling benefit, what FastAPI really does
   with bytes, a realistic API example), not for a wrong idea. Count the parts
   in the prompt before you start writing.
3. The mental model is the multiplier for every later section. Q0.3 and Q1.3
   were left blank and they are the same idea from two angles: annotations are
   inert data that someone else reads. Who reads them and when is the ground
   Section 5 through Section 7 stands on, so fill those two in before moving
   on to Section 3.
"""

# =============================================================================
# SECTION 3: Union types and "possibly None"
# =============================================================================
#
# Modern syntax: int | str,  str | None,  with a default of None.

# Q3.1 (conceptual)
# Explain in plain English what `int | str` means for a parameter. Then explain
# what `str | None` means for a parameter that also has `= None`.
#
# Answer: it means the type of parameter can be int or str,


# Q3.2 (conceptual)
# `str | None` and `Optional[str]` describe the same thing. Why do modern style
# guides prefer the `|` form in new code? Mention the Python version implication.
#
# Answer:


# Q3.3 (conceptual)
# What is the difference between a parameter that is OPTIONAL (has a default)
# and a parameter whose TYPE allows None (no default)? Can a parameter be one
# but not the other? Give an example of each combination.
#
# Answer:


# Q3.4 (conceptual)
# In FastAPI, what happens to a query parameter declared `q: str | None = None`?
# Is it required or optional in the generated OpenAPI schema? What about
# `q: str | None` with no default?
#
# Answer:


# Q3.5 (hands-on)
# Implement `format_price(amount: float, currency: str | None = None) -> str`.
# When currency is None, fall back to "EUR". When provided, use it uppercased.
# Call it both ways.
#
# Your code here:


# Q3.6 (hands-on)
# Implement `parse_id(raw: int | str) -> int`. Accept an int directly or a
# numeric string; raise ValueError for a non-numeric string. Then show you can
# narrow the type with an isinstance check before using int-only methods.
#
# Your code here:


# Q3.7 (conceptual)
# Why can `bool` slip through an annotation of `int | str` during validation?
# Connect this back to Q1.3 and note one practical guard you could add.
#
# Answer:


# =============================================================================
# SECTION 4: Classes as types
# =============================================================================

# Q4.1 (conceptual)
# When you annotate a parameter with a class, what exactly are you telling the
# reader, the editor, and FastAPI? Be specific about attributes versus instances.
#
# Answer:


# Q4.2 (conceptual)
# Sketch (in words or as a comment) a `Person` class with `name` and `age`.
# Why is `def greet(person: Person) -> str` better than
# `def greet(person: dict) -> str` for an API author?
#
# Answer:


# Q4.3 (conceptual)
# With a plain Python class (not a Pydantic model), does FastAPI validate an
# incoming JSON body against those attributes? What does it actually do, and
# what is the consequence for bad input?
#
# Answer:


# Q4.4 (hands-on)
# Define a plain `class Point` with `x: int` and `y: int`, a constructor, and a
# `magnitude(self) -> float` method. Annotate a function
# `move(point: Point, dx: int, dy: int) -> Point` that returns a NEW Point
# (do not mutate the input). Demonstrate both.
#
# Your code here:


# Q4.5 (hands-on)
# Write `summarize(person: Person) -> str` using the Person class from Q4.2.
# Then try passing a dict instead and record what error you get.
#
# Your code here:
#
# Observation:


# =============================================================================
# SECTION 5: Pydantic models (BaseModel)
# =============================================================================
#
# Pydantic is the validation engine under FastAPI. Import style below is
# Pydantic v2. Uncomment the import when you start this section.
#
# from datetime import datetime
# from pydantic import BaseModel, ValidationError

# Q5.1 (conceptual)
# Why does FastAPI prefer a `BaseModel` subclass over a plain dict for request
# bodies? List at least three concrete advantages.
#
# Answer:


# Q5.2 (hands-on)
# Define `class Item(BaseModel)` with: name: str, price: float, and
# description: str | None = None. Provide a comment block showing the class
# definition, then write code that builds one instance with a dict and prints
# it as JSON using `model_dump_json()`.
#
# Your code here:


# Q5.3 (conceptual)
# Pydantic performs TYPE CONVERSION (coercion) by default in "smart" mode.
# Predict the outcome of each construction and justify each prediction:
#     Item(name="Widget", price="9.99")
#     Item(name="Widget", price=10)
#     Item(name=123, price=10.0)
#     Item(name="Widget", price="nine ninety nine")
#
# Answer:


# Q5.4 (hands-on)
# Verify your Q5.3 predictions by actually constructing each case inside a
# try/except ValidationError block. Print either the parsed model or the error
# summary. Write down where you were wrong.
#
# Your code here:
#
# Correction notes:


# Q5.5 (conceptual)
# What error type does Pydantic raise on invalid input, and how would FastAPI
# translate that into an HTTP response? Name the status code and where the
# details appear.
#
# Answer:


# Q5.6 (conceptual)
# Explain the difference between these two declarations on a model field:
#     description: str | None = None
#     description: str | None
# Which one makes the field required? Which one serializes as null?
#
# Answer:


# Q5.7 (hands-on)
# Build a nested model pair: `class Address(BaseModel)` with street: str,
# city: str, and postal_code: str; and `class Customer(BaseModel)` with
# name: str, email: str, address: Address, and tags: list[str] = [].
# Note in a comment why `tags: list[str] = []` on a Pydantic model is safe
# even though the same default is a bug in a normal function signature.
# Then construct one Customer from a nested dict and print model_dump().
#
# Your code here:


# Q5.8 (hands-on)
# Demonstrate that a nested model's validation error is reported with a
# machine-readable location path (for example address.postal_code). Trigger it
# and print the error's `errors()` output. Then state in a comment why that
# loc path is so useful for client-side form errors.
#
# Your code here:


# Q5.9 (conceptual)
# How does Pydantic handle a `datetime` field when the incoming JSON value is
# the string "2026-12-13T15:58:54"? What object ends up on the model, and what
# does it produce on serialization?
#
# Answer:


# Q5.10 (hands-on)
# Add `created_at: datetime` to Item and construct one from an ISO 8601 string.
# Print the attribute and its `.tzinfo`, then print `model_dump_json()`.
# Note in a comment whether the timezone survived and why that matters for APIs.
#
# Your code here:


# Q5.11 (conceptual)
# What does `model_config = ConfigDict(extra="forbid")` change about extra keys
# sent by a client? What is the default behavior?
#
# Answer:


# Q5.12 (conceptual)
# Field descriptions and examples are not just documentation. What do they do
# for the generated OpenAPI schema at /docs, and why does that help API
# consumers? Mention `Field(...)`.
#
# Answer:


# =============================================================================
# SECTION 6: Annotated metadata
# =============================================================================
#
# from typing import Annotated
# from fastapi import FastAPI, Query, Path

# Q6.1 (conceptual)
# What problem does `Annotated[T, metadata]` solve compared with older
# FastAPI-style defaults such as `q: str | None = Query(None, max_length=50)`?
# Focus on where the type lives versus where the metadata lives.
#
# Answer:


# Q6.2 (conceptual)
# In `Items = Annotated[list[str], Query(max_length=5)]`, which part is the
# type and which part is metadata? Can `Annotated` be nested or aliased, and
# why is aliasing useful for reuse across endpoints?
#
# Answer:


# Q6.3 (conceptual)
# Does `Annotated` change runtime behavior in plain Python with no library
# reading the metadata? Explain what reads it and when.
#
# Answer:


# Q6.4 (hands-on)
# Write (as comments or code) the signatures for:
#   - an endpoint function taking `item_id: Annotated[int, Path(gt=0)]`
#   - an endpoint function taking `q: Annotated[str | None, Query(max_length=50)] = None`
#   - a reusable alias `PositiveInt = Annotated[int, Path(gt=0)]`
# Add a short comment for each explaining which validation happens and where
# the error surfaces for the client.
#
# Your code here:


# Q6.5 (conceptual)
# Compare `Annotated[str, Query(min_length=3)]` with a runtime `if` check inside
# the function body. Which one produces OpenAPI constraints automatically, and
# which one you must document by hand?
#
# Answer:


# =============================================================================
# SECTION 7: How FastAPI uses type hints at runtime
# =============================================================================

# Q7.1 (conceptual)
# Walk through what FastAPI does, in order, from the moment a request hits an
# endpoint whose signature uses an `Item` model and a `q: str | None` query
# parameter. Cover: reading annotations, parsing, validation, injection.
#
# Answer:


# Q7.2 (conceptual)
# Explain how annotations let FastAPI decide WHERE a value comes from:
# path parameter, query parameter, request body, or header. What changes the
# decision?
#
# Answer:


# Q7.3 (conceptual)
# Describe the serialization path on the way out. What role does
# `response_model` play, and why is it a safety net for accidental data leaks
# (for example a password hash on a User model)?
#
# Answer:


# Q7.4 (conceptual)
# How does FastAPI build the OpenAPI schema at /docs, and which of your type
# hints feed into it? Name at least four things derived from annotations and
# Pydantic fields.
#
# Answer:


# Q7.5 (conceptual)
# If an annotation and the actual runtime data disagree, who raises the error
# first: the interpreter, Pydantic, or your endpoint body? Explain the ordering.
#
# Answer:


# Q7.6 (hands-on, optional if FastAPI is installed)
# Write a minimal app in comments or code with:
#   - a GET endpoint `/items/{item_id}` using `Annotated[int, Path(gt=0)]`
#   - a POST endpoint `/items/` accepting `Item` and returning it
# Then describe what you expect at /docs for each parameter, and what a client
# sees when item_id is 0 or when price is "nine ninety nine".
#
# Your code here:
#
# Expected behavior at /docs:
#
# Expected error response:


# Q7.7 (hands-on reflection)
# Take one function you wrote in Section 2 or 3 and rewrite its annotation as
# an equivalent Pydantic model field. Then write one sentence on the tradeoff
# between a bare type hint and a model for that same data.
#
# Your code here:
#
# Tradeoff:


# =============================================================================
# SECTION 8: Final self-check
# =============================================================================

# Q8.1 Without looking back, write the five collection generics you practiced
# and one realistic API use for each.
#
# Answer:


# Q8.2 In your own words, state the difference between "Python accepts this"
# and "Pydantic accepts this". This is the core mental model of FastAPI.
#
# Answer:


# Q8.3 List three things you still find fuzzy and want to re-read in the docs.
#
# Answer:


# Q8.4 Optional stretch: list one annotation you wrote today that you could
# replace with a smaller, clearer type. What makes it clearer?
#
# Answer:


# =============================================================================
# End of worksheet. Keep this file importable and keep your answers honest.
# =============================================================================

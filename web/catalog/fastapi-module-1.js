(function (root) {
  'use strict';

  const fastapi = 'https://fastapi.tiangolo.com/';
  const pydantic = 'https://docs.pydantic.dev/latest/';
  const types = (anchor, title) => ({ title, url: `${fastapi}python-types/#${anchor}` });
  const guide = (path, title) => ({ title, url: `${fastapi}tutorial/${path}` });
  const model = (path, title) => ({ title, url: `${pydantic}${path}` });

  // Each section groups three questions. Keep IDs stable when editing copy.
  const sections = [
    { id: 'section-0', title: 'Section 0: Warm-up Mental Model', questions: [
      {
        id: '0-1', prompt: 'Who can catch this mismatch before you run the program?',
        code: 'def greet(name: str) -> str:\n    return f"Hello, {name}"\n\ngreet(42)',
        options: ['The Python parser, which rejects all mismatched argument types', 'A static type checker configured to check this call', 'The return annotation, which converts 42 to a string before the call', 'Only FastAPI, even if this function is not an endpoint'],
        correctIndex: 1, explanation: 'A static checker can flag int where str is expected. A plain Python call does not enforce the annotation; this f-string can still format 42.',
        reference: types('motivation', 'FastAPI: Motivation for type hints')
      },
      {
        id: '0-2', prompt: 'An editor sees the annotation below while you type name. What can it do with that information?',
        code: 'def clean(name: str) -> str:\n    return name.strip()',
        options: ['Call clean in the background to discover the current value of name', 'Generate a request schema without any framework', 'Prevent any caller from passing a non-string at runtime', 'Suggest string methods such as strip and lower'],
        correctIndex: 3, explanation: 'Type information lets the editor offer methods available on str without knowing which string will arrive.',
        reference: types('add-types', 'FastAPI: Add types')
      },
      {
        id: '0-3', prompt: 'Why can the same annotation matter at runtime on a FastAPI route but not on an ordinary function call?',
        options: ['FastAPI reads the annotation and uses it to parse and validate request data', 'Python enforces annotations only on functions that use decorators', 'HTTP converts every value before the request reaches FastAPI', 'FastAPI replaces Python annotations with comments before routing'],
        correctIndex: 0, explanation: 'Python makes annotations available for inspection. FastAPI chooses to interpret them when it builds its request handling and documentation.',
        reference: types('type-hints-with-metadata-annotations', 'FastAPI: Type hints with metadata annotations')
      }
    ] },
    { id: 'section-1', title: 'Section 1: Scalar Type Hints', questions: [
      {
        id: '1-1', prompt: 'What does this signature communicate to a reader and a type checker?',
        code: 'def is_adult(age: int) -> bool:\n    return age >= 18',
        options: ['age is a bool and the function returns an int', 'age is an int and Python casts the result to bool automatically', 'age is expected to be an int and the result is expected to be a bool', 'age defaults to zero and the function may return None'],
        correctIndex: 2, explanation: 'The annotation after the parameter names its expected input type; the arrow describes the expected result type. Neither annotation performs a cast.',
        reference: types('simple-types', 'FastAPI: Simple types')
      },
      {
        id: '1-2', prompt: 'For the plain Python function below, what is the result of double("3")?',
        code: 'def double(value: int) -> int:\n    return value * 2',
        options: ['The string "33"', 'The integer 6', 'A TypeError at the function boundary', 'A ValidationError before multiplication'],
        correctIndex: 0, explanation: 'Python does not cast or validate the argument based on int. Multiplying a string by 2 repeats it, so the return annotation also disagrees with the actual value.',
        reference: types('simple-types', 'FastAPI: Simple types')
      },
      {
        id: '1-3', kind: 'code',
        difficulty: 'Easy', filename: 'decode_payload.py',
        examples: [
          { input: "decode_payload(b'hello')", output: "'hello'", explanation: 'Decode the bytes as UTF-8 text.' },
          { input: "decode_payload('café'.encode('utf-8'))", output: "'café'", explanation: 'UTF-8 preserves non-ASCII characters.' },
          { input: 'is_adult(17), is_adult(18)', output: '(False, True)', explanation: 'The cutoff includes age 18.' }
        ],
        constraints: ['Annotate decode_payload(raw: bytes) -> str and is_adult(age: int) -> bool.',
          'Decode using UTF-8, including non-ASCII text.', 'Return a bool from is_adult; age 18 qualifies.'],
        prompt: 'Implement decode_payload(raw: bytes) -> str to decode UTF-8 bytes, and is_adult(age: int) -> bool to return whether age is at least 18. Add the scalar annotations to both functions.',
        starterCode: `def decode_payload(raw):
    ...


def is_adult(age):
    ...`,
        testCode: `from typing import get_type_hints

assert decode_payload(b'hello') == 'hello', 'Decode bytes into text.'
assert decode_payload('café'.encode('utf-8')) == 'café', 'Decode UTF-8, including non-ASCII text.'
assert is_adult(17) is False and is_adult(18) is True and is_adult(42) is True, 'Use 18 as the cutoff and return a bool.'
assert get_type_hints(decode_payload) == {'raw': bytes, 'return': str}, 'Annotate decode_payload.'
assert get_type_hints(is_adult) == {'age': int, 'return': bool}, 'Annotate is_adult.'`,
        solution: `def decode_payload(raw: bytes) -> str:
    return raw.decode('utf-8')


def is_adult(age: int) -> bool:
    return age >= 18`,
        explanation: 'Annotations describe binary data, decoded text, and Boolean results; the function bodies still perform the conversion and comparison.',
        reference: types('simple-types', 'FastAPI: Simple types')
      }
    ] },
    { id: 'section-2', title: 'Section 2: Generic Collections', questions: [
      {
        id: '2-1', prompt: 'What extra promise does list[str] communicate compared with just list?',
        options: ['The list cannot be empty', 'The list has exactly one element', 'The list automatically converts every element to text', 'Each element is expected to be a string'],
        correctIndex: 3, explanation: 'The generic type gives tools the element type. It adds no minimum size, fixed length, or automatic conversion in plain Python.',
        reference: types('list', 'FastAPI: List types')
      },
      {
        id: '2-2', kind: 'code',
        difficulty: 'Medium', filename: 'average_scores.py',
        examples: [
          { input: "average_scores({'Ada': [2, 5], 'Grace': [], 'Lin': [8]})", output: "{'Ada': 3.5, 'Grace': 0.0, 'Lin': 8.0}", explanation: 'Use 0.0 for an empty list. Even whole-number means are floats.' },
          { input: 'average_scores({})', output: '{}', explanation: 'No input names means no output entries.' }
        ],
        constraints: ['Use the annotation dict[str, list[int]] -> dict[str, float].',
          'Return a new dictionary without modifying the input.', 'Return floats, using 0.0 for empty lists.'],
        prompt: 'Implement average_scores(scores: dict[str, list[int]]) -> dict[str, float]. Return a new dictionary with each name mapped to its mean score, or 0.0 if its score list is empty.',
        starterCode: `def average_scores(scores):
    ...`,
        testCode: `from typing import get_type_hints

scores = {'Ada': [2, 5], 'Grace': [], 'Lin': [8]}
result = average_scores(scores)
assert result == {'Ada': 3.5, 'Grace': 0.0, 'Lin': 8.0}, 'Return each mean, including 0.0 for empty lists.'
assert all(isinstance(value, float) for value in result.values()), 'Return float values.'
assert result is not scores and scores['Ada'] == [2, 5], 'Return a new dictionary.'
assert average_scores({}) == {}, 'Handle an empty dictionary.'
assert get_type_hints(average_scores) == {'scores': dict[str, list[int]], 'return': dict[str, float]}, 'Annotate the nested input and output types.'`,
        solution: `def average_scores(scores: dict[str, list[int]]) -> dict[str, float]:
    return {name: sum(values) / len(values) if values else 0.0
            for name, values in scores.items()}`,
        explanation: 'A dictionary annotation gives key and value types. Here each input value is itself a typed list, while each output value is a float.',
        reference: types('dict', 'FastAPI: Dict types')
      },
      {
        id: '2-3', kind: 'code',
        difficulty: 'Easy', filename: 'tag_count.py',
        examples: [
          { input: "make_tag_count('  machine learning  ', 4)", output: "('machine learning', 4)", explanation: 'Keep spaces inside the label.' },
          { input: "make_tag_count(' ai ', 0)", output: "('ai', 0)", explanation: 'Keep the count even when it is zero.' }
        ],
        constraints: ['Annotate label: str, count: int, and the return type tuple[str, int].',
          'Strip only surrounding whitespace and preserve count unchanged.'],
        prompt: 'Implement make_tag_count(label: str, count: int) -> tuple[str, int]. Return exactly two items as a tuple: the label with surrounding whitespace removed, then the original count.',
        starterCode: `def make_tag_count(label, count):
    ...`,
        testCode: `from typing import get_type_hints

assert make_tag_count('  machine learning  ', 4) == ('machine learning', 4), 'Strip surrounding whitespace and keep the count.'
assert make_tag_count(' ai ', 0) == ('ai', 0), 'Keep a zero count.'
assert get_type_hints(make_tag_count) == {'label': str, 'count': int, 'return': tuple[str, int]}, 'Annotate each tuple position.'`,
        solution: `def make_tag_count(label: str, count: int) -> tuple[str, int]:
    return label.strip(), count`,
        explanation: 'tuple[str, int] describes exactly two positions with distinct types, unlike the variable-length tuple form that uses an ellipsis.',
        reference: types('tuple-and-set', 'FastAPI: Tuple and set types')
      }
    ] },
    { id: 'section-3', title: 'Section 3: Union & Possibly None', questions: [
      {
        id: '3-1', prompt: 'What does the annotation int | str mean in Python 3.10 or later?',
        options: ['The value must be both int and str', 'Only int is allowed, but str is used as the default', 'The value can be either an int or a str', 'The value must be a pair containing an int and a str'],
        correctIndex: 2, explanation: 'The pipe introduces a union of acceptable types. It does not set a default or require a container.',
        reference: types('union', 'FastAPI: Union types')
      },
      {
        id: '3-2', kind: 'code',
        difficulty: 'Medium', filename: 'format_price.py',
        examples: [
          { input: 'format_price(3)', output: "'3.00 EUR'", explanation: 'Use EUR when currency is missing or None.' },
          { input: "format_price(12.5, 'usd')", output: "'12.50 USD'", explanation: 'Always print two decimal places and uppercase the currency.' },
          { input: "parse_id('42')", output: '42', explanation: 'Convert numeric strings to integers.' }
        ],
        constraints: ['Annotate currency as str | None with a default of None, amount as float, and return str.',
          'Annotate parse_id(raw: int | str) -> int.', 'Keep integer IDs unchanged; let int() raise ValueError for invalid strings.'],
        prompt: 'Implement format_price(amount: float, currency: str | None = None) -> str. Return the amount to two decimal places followed by a space and the uppercase currency (EUR for None). Also implement parse_id(raw: int | str) -> int: keep integers unchanged and convert strings with int(), letting invalid strings raise ValueError.',
        starterCode: `def format_price(amount, currency=None):
    ...


def parse_id(raw):
    ...`,
        testCode: `from typing import get_args, get_type_hints

assert format_price(3) == '3.00 EUR' and format_price(3, None) == '3.00 EUR', 'Use EUR when the currency is omitted or None.'
assert format_price(12.5, 'usd') == '12.50 USD', 'Format two decimal places and uppercase the currency.'
assert type(parse_id(4)) is int and parse_id(4) == 4, 'Keep integer IDs unchanged.'
assert type(parse_id('42')) is int and parse_id('42') == 42, 'Convert a numeric string into an int.'
try:
    parse_id('four')
except ValueError:
    pass
else:
    raise AssertionError('Invalid strings should raise ValueError.')
price_hints = get_type_hints(format_price)
assert price_hints.get('amount') is float and price_hints.get('return') is str, 'Annotate the amount and return value.'
assert set(get_args(price_hints.get('currency'))) == {str, type(None)}, 'Annotate currency as str | None (or Optional[str]).'
id_hints = get_type_hints(parse_id)
assert set(get_args(id_hints.get('raw'))) == {int, str} and id_hints.get('return') is int, 'Annotate the ID union and int result.'`,
        solution: `def format_price(amount: float, currency: str | None = None) -> str:
    code = 'EUR' if currency is None else currency.upper()
    return f'{amount:.2f} {code}'


def parse_id(raw: int | str) -> int:
    if isinstance(raw, int):
        return raw
    return int(raw)`,
        explanation: 'A union describes acceptable values, while a default makes a parameter omittable. Checking None or isinstance narrows the type before using it.',
        reference: types('possibly-none', 'FastAPI: Possibly None')
      },
      {
        id: '3-3', prompt: 'What value reaches this FastAPI endpoint when the URL omits q entirely?',
        code: '@app.get("/items")\ndef read_items(q: str | None = None):\n    return {"q": q}',
        options: ['An empty string', 'The literal string "None"', 'No value, because FastAPI rejects the request as missing a required parameter', 'The Python value None, because the parameter has a default'],
        correctIndex: 3, explanation: 'The default makes the query parameter omittable. The union describes its accepted Python values, not whether the client must send it.',
        reference: guide('query-params/#optional-parameters', 'FastAPI: Optional query parameters')
      }
    ] },
    { id: 'section-4', title: 'Section 4: Classes as Types', questions: [
      {
        id: '4-1', prompt: 'What does person: Person describe in an ordinary function signature?',
        options: ['An instance of Person, giving tools information about its declared attributes and methods', 'The Person class object itself rather than an instance', 'A dict that happens to contain the string "Person"', 'A request-body conversion that Python performs before each call'],
        correctIndex: 0, explanation: 'A class annotation refers to instances of that class. To annotate the class object itself, use type[Person].',
        reference: types('classes-as-types', 'FastAPI: Classes as types')
      },
      {
        id: '4-2', prompt: 'If Person declares name: str, what can an editor infer inside greet(person: Person)?',
        options: ['Whether this exact person is in the database', 'The string contents of person.name', 'That every Person can be encoded as JSON without help', 'That person.name has string operations such as upper'],
        correctIndex: 3, explanation: 'The editor can inspect the class contract to infer attributes and their types. It does not need access to a particular instance.',
        reference: types('classes-as-types', 'FastAPI: Classes as types')
      },
      {
        id: '4-3', kind: 'code',
        difficulty: 'Easy', filename: 'point_move.py',
        examples: [
          { input: 'move(Point(1, 3), 2, -4)', output: 'Point with x=3, y=-1', explanation: 'Add each offset to its matching coordinate.' },
          { input: 'move(Point(1, 3), 0, 0)', output: 'New Point with x=1, y=3', explanation: 'Zero offset preserves the coordinates, not object identity.' }
        ],
        constraints: ['Declare exactly x: int and y: int as annotated Point fields.',
          'Annotate move(point: Point, dx: int, dy: int) -> Point.', 'Return a new Point without mutating the input, even for zero offsets.'],
        prompt: 'Define a Point class with annotated integer fields x and y and a constructor Point(x, y). Implement move(point: Point, dx: int, dy: int) -> Point to return a new Point offset by dx and dy without changing the original.',
        starterCode: `class Point:
    ...


def move(point, dx, dy):
    ...`,
        testCode: `from typing import get_type_hints

point = Point(1, 3)
shifted = move(point, 2, -4)
assert isinstance(shifted, Point) and shifted is not point, 'Return a new Point.'
assert (shifted.x, shifted.y) == (3, -1), 'Add both offsets.'
assert (point.x, point.y) == (1, 3), 'Do not mutate the original Point.'
assert move(point, 0, 0) is not point, 'Even without an offset, return a new Point.'
assert get_type_hints(Point) == {'x': int, 'y': int}, 'Annotate both fields.'
assert get_type_hints(move) == {'point': Point, 'dx': int, 'dy': int, 'return': Point}, 'Use Point for the parameter and return annotations.'`,
        solution: `from dataclasses import dataclass


@dataclass
class Point:
    x: int
    y: int


def move(point: Point, dx: int, dy: int) -> Point:
    return Point(point.x + dx, point.y + dy)`,
        explanation: 'User-defined classes are types too. Annotating with Point communicates that callers pass and receive Point instances, rather than bare coordinate pairs.',
        reference: types('classes-as-types', 'FastAPI: Classes as types')
      }
    ] },
    { id: 'section-5', title: 'Section 5: Pydantic BaseModel', questions: [
      {
        id: '5-1', kind: 'code', packages: ['pydantic'],
        difficulty: 'Medium', filename: 'item_model.py',
        examples: [
          { input: "parse_item({'name': 'Mug', 'price': '9.99'})", output: "Item(name='Mug', price=9.99, description=None)", explanation: 'Pydantic converts a numeric string to a float and supplies the default description.' },
          { input: "parse_item({'name': 'Pen', 'price': 1, 'description': 'Blue'})", output: "Item(name='Pen', price=1.0, description='Blue')" },
          { input: "parse_item({'name': 'Mug', 'price': 'nine'})", output: 'Raises ValidationError', explanation: 'This price cannot be converted to a float.' }
        ],
        constraints: ['Inherit from Pydantic BaseModel and annotate name: str and price: float.',
          'Declare description: str | None with a default of None.', 'Annotate parse_item(payload: dict) -> Item and let Pydantic validate the payload.'],
        prompt: 'Create an Item(BaseModel) with a name: str, a price: float, and a description: str | None defaulting to None. Write parse_item(payload: dict) -> Item to validate the dictionary using Pydantic. Numeric strings should become floats, and an invalid price should raise ValidationError.',
        starterCode: `from pydantic import BaseModel


class Item(BaseModel):
    ...


def parse_item(payload):
    ...`,
        testCode: `from pydantic import BaseModel, ValidationError
from typing import get_args, get_type_hints

assert issubclass(Item, BaseModel), 'Item must inherit from BaseModel.'
item = parse_item({'name': 'Mug', 'price': '9.99'})
assert isinstance(item, Item) and item.name == 'Mug', 'Return a validated Item.'
assert type(item.price) is float and item.price == 9.99, 'Coerce a numeric string to float.'
assert item.description is None, 'Default the missing description to None.'
assert parse_item({'name': 'Pen', 'price': 1, 'description': 'Blue'}).description == 'Blue'
try:
    parse_item({'name': 'Mug', 'price': 'nine'})
except ValidationError:
    pass
else:
    raise AssertionError('An invalid price should raise ValidationError.')
hints = get_type_hints(Item)
assert hints.get('name') is str and hints.get('price') is float, 'Annotate name and price.'
assert set(get_args(hints.get('description'))) == {str, type(None)}, 'Allow str or None in description.'
assert get_type_hints(parse_item) == {'payload': dict, 'return': Item}, 'Annotate the parser.'`,
        solution: `from pydantic import BaseModel


class Item(BaseModel):
    name: str
    price: float
    description: str | None = None


def parse_item(payload: dict) -> Item:
    return Item.model_validate(payload)`,
        explanation: 'Unlike plain Python annotations, Pydantic uses the field types at runtime. It coerces compatible input, supplies defaults, and raises ValidationError for invalid input.',
        reference: model('concepts/models/#data-conversion', 'Pydantic: Data conversion')
      },
      {
        id: '5-2', prompt: 'In Pydantic v2, what happens if a model declares description: str | None without a default and the input omits description?',
        options: ['Validation fails because the field is required, although an explicit null is accepted', 'The omitted value becomes None because every nullable field is optional', 'Pydantic inserts an empty string because str appears first', 'The field is ignored because unions are not supported in models'],
        correctIndex: 0, explanation: 'In Pydantic v2, accepting None and allowing omission are separate. Add = None to make the field omittable with a default of None.',
        reference: model('migration/#required-optional-and-nullable-fields', 'Pydantic: Required, optional, and nullable fields')
      },
      {
        id: '5-3', prompt: 'A client sends valid JSON but omits a required field of the model declared for the request body. What does FastAPI do by default?',
        options: ['Runs the endpoint and fills the field using the first value of its type', 'Returns 500 because every Pydantic error is a server error', 'Returns 404 because invalid fields mean a route cannot match', 'Returns 422 with structured error details before running the endpoint'],
        correctIndex: 3, explanation: 'FastAPI reports invalid request data as a request validation error. The default response includes details such as the location and reason for the failure.',
        reference: guide('handling-errors/#override-request-validation-exceptions', 'FastAPI: Request validation exceptions')
      }
    ] },
    { id: 'section-6', title: 'Section 6: Annotated Metadata', questions: [
      {
        id: '6-1', prompt: 'What role does each part of this FastAPI parameter declaration play?',
        code: 'q: Annotated[str | None, Query(max_length=50)] = None',
        options: ['Query describes the Python type and str | None specifies a validation rule', 'The 50 is the default used when the parameter is omitted', 'str | None is the type, Query carries the constraint, and = None supplies the default', 'Annotated only changes the label shown in the editor; FastAPI ignores Query'],
        correctIndex: 2, explanation: 'Annotated attaches metadata without replacing the type. FastAPI reads Query to enforce the length constraint and uses the ordinary default when q is omitted.',
        reference: guide('query-params-str-validations/#add-query-to-annotated-in-the-q-parameter', 'FastAPI: Add Query to Annotated')
      },
      {
        id: '6-2', kind: 'code',
        difficulty: 'Medium', filename: 'search_term.py',
        examples: [
          { input: "normalize_search('  fast api  ')", output: "'fast api'", explanation: 'Trim whitespace around the term.' },
          { input: "normalize_search('  ')", output: 'None', explanation: 'A blank term is treated like a missing one.' },
          { input: "normalize_search('x' * 51)", output: "'x' * 51 (unchanged)", explanation: 'This function does not enforce the metadata.' }
        ],
        constraints: ['Use Annotated[str | None, "max_length=50"] as the exact SearchTerm alias.',
          'Annotate normalize_search(q: SearchTerm = None) -> str | None.', 'Return None for blank or missing input; do not impose a length limit.'],
        prompt: 'Define SearchTerm = Annotated[str | None, "max_length=50"]. Implement normalize_search(q: SearchTerm = None) -> str | None to trim whitespace and return None for blank or missing input. The metadata is descriptive here; do not enforce the length in the function.',
        starterCode: `from typing import Annotated


def normalize_search(q=None):
    ...`,
        testCode: `from typing import Annotated, get_args, get_origin, get_type_hints

assert normalize_search() is None and normalize_search(None) is None, 'Handle missing input.'
assert normalize_search(' \t') is None, 'Return None for blank input.'
assert normalize_search('  fast api  ') == 'fast api', 'Trim surrounding whitespace.'
assert normalize_search('x' * 51) == 'x' * 51, 'The metadata does not enforce a length limit by itself.'
hints = get_type_hints(normalize_search, include_extras=True)
assert hints.get('q') == SearchTerm and get_origin(SearchTerm) is Annotated, 'Annotate q with the SearchTerm alias.'
base, *metadata = get_args(SearchTerm)
assert set(get_args(base)) == {str, type(None)} and metadata == ['max_length=50'], 'Use the optional string base and exact metadata.'
assert set(get_args(hints.get('return'))) == {str, type(None)}, 'Return a str or None.'`,
        solution: `from typing import Annotated

SearchTerm = Annotated[str | None, "max_length=50"]


def normalize_search(q: SearchTerm = None) -> str | None:
    if q is None:
        return None
    return q.strip() or None`,
        explanation: 'Annotated keeps a base type and additional metadata together. A library can read that metadata; plain Python will not apply a validation rule on its own.',
        reference: guide('query-params-str-validations/#advantages-of-annotated', 'FastAPI: Advantages of Annotated')
      },
      {
        id: '6-3', prompt: 'What happens if you call an ordinary Python function with an Annotated parameter but no framework or validator reads the metadata?',
        options: ['Python enforces all metadata before the function runs', 'The function call has no extra validation just because the metadata exists', 'Python replaces the argument with the first metadata object', 'The interpreter refuses to compile Annotated outside FastAPI'],
        correctIndex: 1, explanation: 'Annotated makes metadata available. The interpreter does not enforce it on calls; a library must read the metadata and decide what it means.',
        reference: types('type-hints-with-metadata-annotations', 'FastAPI: Type hints with metadata annotations')
      }
    ] },
    { id: 'section-7', title: 'Section 7: Type Hints in FastAPI Runtime', questions: [
      {
        id: '7-1', prompt: 'Where does FastAPI get each value for this endpoint?',
        code: '@app.put("/items/{item_id}")\ndef update(item_id: int, item: Item, q: str | None = None):\n    ...\n\n# Item is a Pydantic BaseModel subclass.',
        options: ['All three values come from the JSON body', 'item_id and q come from headers; item comes from the query string', 'item_id comes from the path; item and q both come from the JSON body', 'item_id comes from the path, item from the JSON body, and q from the query string'],
        correctIndex: 3, explanation: 'The path placeholder matches item_id. FastAPI interprets the model parameter as a body and the remaining simple parameter as a query parameter.',
        reference: guide('body/#request-body-path-query-parameters', 'FastAPI: Body, path, and query parameters')
      },
      {
        id: '7-2', prompt: 'An endpoint declares response_model=PublicUser. Its return value contains a password_hash field that PublicUser does not declare. What happens by default for otherwise valid output?',
        options: ['FastAPI filters out password_hash when producing the response', 'FastAPI adds password_hash to the documented schema automatically', 'FastAPI validates only request bodies, so it always sends password_hash', 'FastAPI fails every response that contains any extra field'],
        correctIndex: 0, explanation: 'The response model shapes the serialized output and publishes the public schema. Fields outside the response model are filtered by default.',
        reference: guide('response-model/#return-type-and-data-filtering', 'FastAPI: Return type and data filtering')
      },
      {
        id: '7-3', prompt: 'A route declares item_id: int for a path placeholder. What does FastAPI do when a client sends /items/abc?',
        options: ['Passes "abc" to the endpoint and lets the return annotation reject it', 'Executes the endpoint once to infer a valid integer from its result', 'Rejects the request with a validation error before calling the endpoint', 'Passes None when parsing fails so the endpoint can retry'],
        correctIndex: 2, explanation: 'FastAPI uses the annotation to parse and validate the incoming value before calling the function. It also uses the declaration to document the integer parameter in OpenAPI.',
        reference: guide('path-params/#data-validation', 'FastAPI: Path parameter validation')
      }
    ] }
  ];

  const fastapiModule1 = {
    id: 'module-1-python-types', title: 'Module 1: Python Types & Pydantic', status: 'active',
    prerequisites: [],
    sectionGraph: [
      { id: 'section-0', tier: 0, prerequisites: [] },
      { id: 'section-1', tier: 1, prerequisites: ['section-0'] },
      { id: 'section-2', tier: 2, prerequisites: ['section-1'] },
      { id: 'section-3', tier: 2, prerequisites: ['section-1'] },
      { id: 'section-4', tier: 2, prerequisites: ['section-1'] },
      { id: 'section-5', tier: 3, prerequisites: ['section-2', 'section-3', 'section-4'] },
      { id: 'section-6', tier: 3, prerequisites: ['section-3'] },
      { id: 'section-7', tier: 4, prerequisites: ['section-5', 'section-6'] }
    ],
    description: 'Practice reading Python annotations and predicting how Pydantic and FastAPI use them.',
    references: [
      { title: 'FastAPI: Python Types Intro', url: `${fastapi}python-types/` },
      { title: 'Pydantic documentation', url: pydantic }
    ],
    questions: sections.flatMap(section => section.questions.map(question => ({
      ...question, sectionId: section.id, sectionTitle: section.title
    })))
  };

  if (root) root.FASTAPI_MODULE_1 = fastapiModule1;
  if (typeof module !== 'undefined' && module.exports) module.exports = fastapiModule1;
})(typeof window !== 'undefined' ? window : null);

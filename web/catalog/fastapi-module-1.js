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
        id: '1-3', prompt: 'Which signature best describes a function that takes raw bytes and returns decoded text?',
        options: ['def decode(raw: str) -> bytes:', 'def decode(raw: bytes) -> str:', 'def decode(raw: bytes) -> bytes:', 'def decode(raw: int) -> str:'],
        correctIndex: 1, explanation: 'bytes describes binary data and str describes decoded text. The actual decoding still needs to happen in the function body.',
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
        id: '2-2', prompt: 'Which hint describes a mapping from user names to lists of integer scores?',
        options: ['dict[list[int], str]', 'list[dict[str, int]]', 'dict[str, list[int]]', 'dict[str, int]'],
        correctIndex: 2, explanation: 'The first argument to dict is the key type. The second is the value type, which can itself be a generic such as list[int].',
        reference: types('dict', 'FastAPI: Dict types')
      },
      {
        id: '2-3', prompt: 'Which annotation describes exactly two positions: a string label followed by an integer count?',
        options: ['tuple[str, int]', 'tuple[str | int, ...]', 'list[str | int]', 'set[str | int]'],
        correctIndex: 0, explanation: 'A tuple with separately listed types gives each position a type. The ellipsis form instead allows a variable number of items.',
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
        id: '3-2', prompt: 'Which call is valid in ordinary Python for this signature, and why?',
        code: 'def show(label: str | None):\n    return label',
        options: ['show() because None in the union makes label omittable', 'show(None) because None is allowed, but label has no default', 'show() because annotations supply an implicit empty string', 'Neither show() nor show(None) because label must always be a string'],
        correctIndex: 1, explanation: 'The union describes the values label may hold. Only a default would allow a caller to omit the argument entirely.',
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
        id: '4-3', prompt: 'You want FastAPI to validate a JSON body with name and age fields. What is the usual way to declare that contract?',
        options: ['Use a plain Person class annotation and expect FastAPI to call its constructor from JSON', 'Declare person: dict and expect FastAPI to infer required keys from the variable name', 'Declare a Pydantic BaseModel subclass with annotated fields and use it as the parameter type', 'Add a return type annotation and leave the body parameter untyped'],
        correctIndex: 2, explanation: 'A BaseModel supplies the validation and schema FastAPI uses for a JSON body. A plain class used as a type in ordinary Python does not supply that contract.',
        reference: guide('body/#create-your-data-model', 'FastAPI: Create a body model')
      }
    ] },
    { id: 'section-5', title: 'Section 5: Pydantic BaseModel', questions: [
      {
        id: '5-1', prompt: 'What happens with default (non-strict) validation when the following model is built?',
        code: 'class Item(BaseModel):\n    price: float\n\nitem = Item(price="9.99")',
        options: ['The model rejects every string passed to a float field', 'The numeric string is parsed and item.price is a float', 'The model keeps the original string as item.price', 'Validation is postponed until model_dump_json()'],
        correctIndex: 1, explanation: 'Pydantic can coerce a numeric string to float in its default mode. A nonnumeric string such as "nine" fails validation.',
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
        id: '6-2', prompt: 'Why define SearchTerm = Annotated[str, Query(min_length=3)] and use SearchTerm in two endpoints?',
        options: ['The alias shares the type and validation metadata without repeating the rule', 'The alias ensures both requests share the same runtime value', 'It changes the query parameter name to SearchTerm in both routes', 'It converts a query parameter to a JSON body field'],
        correctIndex: 0, explanation: 'An alias can carry both the base type and metadata. Both signatures apply the same rule while each parameter keeps its own name and value.',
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

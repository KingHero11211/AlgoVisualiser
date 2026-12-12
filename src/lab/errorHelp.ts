/**
 * Fixed, short help text for the errors the code lab can show.
 *
 * The text is written by hand, not made by a model, so the same error always
 * gets the same words. A learner reads three things: the name, what it means
 * and one hint that shows the usual fix. The hint has one version per
 * language, because Python and C++ fix the same problem in different ways.
 */

export type ErrorLanguage = 'python' | 'cpp';

type Category =
  | 'syntax'
  | 'indentation'
  | 'name'
  | 'unbound'
  | 'type'
  | 'index'
  | 'key'
  | 'divide'
  | 'value'
  | 'attribute'
  | 'recursion'
  | 'import'
  | 'overflow'
  | 'timeout'
  | 'input'
  | 'size'
  | 'empty'
  | 'declaration'
  | 'unsupported'
  | 'runtime';

interface HelpText {
  meaning: string;
  /** Used for both languages unless `cppHint` gives a C++ version. */
  hint: string;
  cppHint?: string;
}

export interface ErrorDetails {
  name: string;
  detail: string;
  meaning: string;
  hint: string;
}

const HELP: Record<Category, HelpText> = {
  syntax: {
    meaning: 'The code cannot be read. Something is missing or in the wrong place, like a bracket, a quote or a colon.',
    hint: 'Check this line and the line above it for missing or extra parentheses, quotes and colons.',
    cppHint: 'Check this line and the line above it for a missing semicolon, brace or parenthesis.',
  },
  indentation: {
    meaning: 'The spaces at the start of this line do not match the block above it.',
    hint: 'Line the statement up with the block it belongs to. Use 4 spaces for each step, and do not mix tabs with spaces.',
  },
  name: {
    meaning: 'The code uses a name that does not exist at this point in the run.',
    hint: 'Check the spelling, and create the variable before this line runs. A variable made inside a function stays in that function.',
    cppHint: 'Check the spelling and the scope. Declare the variable before this line, and remember that one made inside a function stays there.',
  },
  unbound: {
    meaning: 'A function uses a variable before it gives that variable a value in this call.',
    hint: 'Give the variable a value at the top of the function, or pass it in as an argument.',
  },
  type: {
    meaning: 'An operation got a value of the wrong kind, like adding a number to a string or calling a function with too few arguments.',
    hint: 'Check the kind of value on each side. Convert it with int(), float() or str() when needed.',
    cppHint: 'Check the type on each side. int and double give different answers, and a string needs to_string() or a char.',
  },
  index: {
    meaning: 'The code asked for a position that the list or array does not have.',
    hint: 'A list of 3 items has index 0, 1 and 2. Check len() and the limit of your loop.',
    cppHint: 'A vector of 3 items has index 0, 1 and 2. Check .size() and the limit of your loop.',
  },
  key: {
    meaning: 'The code asked a dictionary for a key that it does not have.',
    hint: 'Check the spelling of the key. Use .get() if a missing key should give None.',
  },
  divide: {
    meaning: 'The code divides by zero. This has no answer in math.',
    hint: 'Check the divisor. If it can be zero, test it before you divide.',
  },
  value: {
    meaning: 'A function got the right kind of value but a value it cannot use, like int("abc").',
    hint: 'Check the value you pass, and check the input before you convert it.',
    cppHint: 'Check the value. cin >> int needs a whole number, and stoi needs digits.',
  },
  size: {
    meaning: 'A size in the code cannot be used. It must be a whole number in the allowed range.',
    hint: 'Use 1 or more for an array and 0 or more for a vector. Pick a smaller size if the lab says it is too large.',
  },
  empty: {
    meaning: 'The vector has no items, so there is nothing to read or remove.',
    hint: 'Check .empty() or .size() before you call pop_back(), front() or back().',
  },
  declaration: {
    meaning: 'This declaration is written in a form the code lab cannot run.',
    hint: 'Write the values as a braced list, like vector<int> v = {1, 2, 3};, and keep a braced list inside a declaration.',
  },
  attribute: {
    meaning: 'The code asks an object for something that it does not have.',
    hint: 'Check the spelling after the dot. None has no attributes, so also check that the value is not None.',
  },
  recursion: {
    meaning: 'A function calls itself again and again and never stops, so the calls fill the memory.',
    hint: 'Every recursive function needs a stop case. Check that the stop case can be reached and that each call gets closer to it.',
    cppHint: 'Every recursive function needs a base case. Check that the base case comes first and that each call gets closer to it.',
  },
  import: {
    meaning: 'Python cannot find the module you asked for.',
    hint: 'Check the name. Only a few packages are ready in the browser, so try to solve it with the built-in tools.',
  },
  overflow: {
    meaning: 'The number is too large to store.',
    hint: 'Use a smaller number, or check the calculation before it runs.',
  },
  timeout: {
    meaning: 'The program did not finish in time, so tracing stopped it. This usually means an infinite loop.',
    hint: 'Check that the loop variable changes, and that the loop condition can become false.',
  },
  input: {
    meaning: 'The program asked for a value, but the Input box has no more values.',
    hint: 'Type the values in the Input box under the editor, separated by spaces or new lines.',
  },
  unsupported: {
    meaning: 'This C++ feature is not in the small interpreter that runs inside the page.',
    hint: 'Use a simpler form instead.',
    cppHint: 'Use a simpler form instead, like an index loop in place of a range loop with &, or a plain array in place of nested templates.',
  },
  runtime: {
    meaning: 'The program stopped while it was running.',
    hint: 'Read the message, then check the index, the input and the arguments on this line.',
  },
};

const PYTHON_NAMES: Record<string, Category> = {
  SyntaxError: 'syntax',
  IndentationError: 'indentation',
  TabError: 'indentation',
  NameError: 'name',
  UnboundLocalError: 'unbound',
  TypeError: 'type',
  IndexError: 'index',
  KeyError: 'key',
  ZeroDivisionError: 'divide',
  ValueError: 'value',
  AttributeError: 'attribute',
  RecursionError: 'recursion',
  ImportError: 'import',
  ModuleNotFoundError: 'import',
  OverflowError: 'overflow',
  Timeout: 'timeout',
  RuntimeError: 'runtime',
  TracerError: 'runtime',
  LoadError: 'runtime',
  WorkerError: 'runtime',
};

const CPP_NAMES: Record<Category, string> = {
  syntax: 'Syntax error',
  indentation: 'Syntax error',
  name: 'Undeclared name',
  unbound: 'Undeclared name',
  type: 'Type mismatch',
  index: 'Index out of range',
  key: 'Runtime error',
  divide: 'Division by zero',
  value: 'Bad value',
  size: 'Bad size',
  empty: 'Empty vector',
  declaration: 'Bad declaration',
  attribute: 'Runtime error',
  recursion: 'Stack overflow',
  import: 'Runtime error',
  overflow: 'Runtime error',
  timeout: 'Infinite loop',
  input: 'Missing input',
  unsupported: 'Not supported here',
  runtime: 'Runtime error',
};

/** The C++ interpreter has no error classes, so its message picks the help text. */
function cppCategory(message: string): Category {
  if (/^Syntax error:/i.test(message)) return 'syntax';
  if (/out of range|starts outside the string/i.test(message)) return 'index';
  if (/needs more input/i.test(message)) return 'input';
  if (/division by zero|modulo by zero/i.test(message)) return 'divide';
  if (/Execution stopped after/i.test(message)) return 'timeout';
  if (
    /is not supported|is not a method the code lab supports|has no '.*' method in the code lab|is not available here|only a whole vector|different vectors/i.test(
      message,
    )
  ) {
    return 'unsupported';
  }
  if (
    /was not declared in this scope|is not a known function|declared but never defined|needs an existing variable/i.test(
      message,
    )
  ) {
    return 'name';
  }
  if (/stack overflow|recursion is too deep/i.test(message)) return 'recursion';
  if (/size cannot be negative|needs a positive size|needs a non-negative size|is too large to trace/i.test(message)) {
    return 'size';
  }
  if (/on an empty vector/i.test(message)) return 'empty';
  if (/braced list|constructor arguments are only valid|needs an initial value with auto/i.test(message)) {
    return 'declaration';
  }
  if (/cin >> expected/i.test(message)) return 'value';
  if (
    /is not a number|is not a vector|not an array or vector|only a string or a char|cannot convert|missing argument|needs (a|one|two) numbers?|needs a value|needs a string|needs a format string|takes \d+ argument|needs exactly two values|needs (two )?iterators|needs an argument|cannot use '.*' on (cout|a string)|cin works with >> only|endl can only|can only order numbers|cannot be used as a condition|cannot be assigned to|index assignment needs/i.test(
      message,
    )
  ) {
    return 'type';
  }
  return 'runtime';
}

function stripName(name: string | null, message: string): string {
  const text = message.trim();
  // Python sends `NameError: ...`; the C++ interpreter sends `RuntimeError: ...`.
  const prefix = name ? `${name}:` : 'RuntimeError:';
  return text.startsWith(prefix) ? text.slice(prefix.length).trim() : text;
}

export function describeError(
  language: ErrorLanguage,
  name: string | null,
  message: string,
): ErrorDetails {
  const category: Category =
    language === 'cpp'
      ? cppCategory(message)
      : (name !== null && PYTHON_NAMES[name]) || 'runtime';
  const text = HELP[category];
  return {
    name: language === 'cpp' ? CPP_NAMES[category] : (name ?? CPP_NAMES[category]),
    detail: stripName(name, message),
    meaning: text.meaning,
    hint: language === 'cpp' ? (text.cppHint ?? text.hint) : text.hint,
  };
}

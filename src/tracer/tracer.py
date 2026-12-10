"""Sprint 6 spike: trace a Python program into replayable, JSON-safe events.

Executed inside Pyodide in a Web Worker. Only frames compiled from ``<user>``
are traced, so Pyodide's own machinery and the standard library stay invisible.
The public entry point is ``trace_program(source) -> str`` (a JSON document).
"""

import contextlib
import json
import sys
import types

TARGET_FILE = '<user>'
MAX_EVENTS = 5000
MAX_ITEMS = 50
MAX_STRING = 200
MAX_DEPTH = 6
MAX_VARIABLES = 50
MAX_EVENT_OUTPUT = 2000
MAX_TOTAL_OUTPUT = 20000


def _clip(text, limit=MAX_STRING):
    if len(text) > limit:
        return text[:limit] + '...'
    return text


def _repr(value):
    try:
        text = repr(value)
    except Exception:  # a broken __repr__ must not break the trace
        text = '<unrepresentable>'
    return _clip(text)


def _safe(value, depth=0, seen=None):
    """Convert one value into JSON-safe data, bounded in size and recursion."""
    if seen is None:
        seen = set()
    if value is None or isinstance(value, bool):
        return value
    if isinstance(value, int):
        # Keep integers exact in JavaScript; invent nothing beyond 2**53 - 1.
        if -9007199254740991 <= value <= 9007199254740991:
            return value
        return _clip(repr(value))
    if isinstance(value, float):
        if value != value:
            return {'__repr__': 'nan'}
        if value in (float('inf'), float('-inf')):
            return {'__repr__': repr(value)}
        return value
    if isinstance(value, str):
        return _clip(value)
    if depth >= MAX_DEPTH:
        return {'__repr__': _repr(value)}
    if isinstance(value, (list, tuple, dict, set, frozenset)):
        ident = id(value)
        if ident in seen:
            return '<circular>'
        seen.add(ident)
        try:
            if isinstance(value, dict):
                out = {}
                for index, (key, item) in enumerate(value.items()):
                    if index >= MAX_ITEMS:
                        break
                    name = key if isinstance(key, str) else _clip(repr(key))
                    out[name] = _safe(item, depth + 1, seen)
                return out
            if isinstance(value, (tuple, frozenset)):
                # Not a list: keep the repr so the page does not draw bars for it.
                return {'__repr__': _repr(value)}
            if isinstance(value, set):
                # `{1, 2, 3}` looks like a C++ vector, so name the type in the text.
                return {'__repr__': 'set(%s)' % _repr(value)}
            items = []
            for index, item in enumerate(value):
                if index >= MAX_ITEMS:
                    break
                items.append(_safe(item, depth + 1, seen))
            return items
        finally:
            seen.discard(ident)
    # Tag the fallback so the page can show `Point(3, 4)` instead of a quoted string.
    return {'__repr__': _repr(value)}


def _skip(name, value):
    if name.startswith('__') or name == 'builtins':
        return True
    if isinstance(value, (types.ModuleType, types.FunctionType, types.BuiltinFunctionType, types.MethodType, type)):
        return True
    # Callable instances are objects, not data worth a table cell.
    if callable(value) and not isinstance(value, (list, tuple, dict, set, str, int, float, bool)):
        return True
    return False


def _locals_snapshot(frame):
    source = frame.f_globals if frame.f_code.co_name == '<module>' else frame.f_locals
    out = {}
    for name, value in source.items():
        if len(out) >= MAX_VARIABLES:
            break
        if name in out or _skip(name, value):
            continue
        out[name] = _safe(value)
    return out


def _frame_snapshot(frame):
    code = frame.f_code
    count = code.co_argcount + code.co_kwonlyargcount
    arg_names = code.co_varnames[:count]
    args = []
    for name in arg_names:
        if name in frame.f_locals:
            args.append([name, _safe(frame.f_locals[name])])
    return {'name': code.co_name, 'args': args}


class _Tracer:
    def __init__(self):
        self.events = []
        self.frames = []
        self.pending = []
        self.chunks = []
        self.stopped = False
        self.exception_ids = set()

    def write(self, text):
        if not text:
            return
        self.pending.append(text)
        self.chunks.append(text)

    def _drain(self):
        if not self.pending:
            return None
        text = ''.join(self.pending)
        self.pending.clear()
        return _clip(text, MAX_EVENT_OUTPUT)

    def record(self, frame, event, arg):
        if self.stopped:
            return
        if len(self.events) >= MAX_EVENTS:
            # Stop tracing but let the program run on: an endless program then
            # hits the 5s worker timeout instead of ending at 5000 events.
            self.stopped = True
            sys.settrace(None)
            return
        payload = {
            'event': event,
            'line': frame.f_lineno,
            'func': frame.f_code.co_name,
            'depth': len(self.frames),
            'frames': [_frame_snapshot(item) for item in self.frames],
            'variables': _locals_snapshot(frame),
            'output': self._drain(),
        }
        if event == 'return':
            payload['returnValue'] = _safe(arg)
        elif event == 'exception':
            exc_type, exc_value = arg[0], arg[1]
            payload['exception'] = {
                'type': getattr(exc_type, '__name__', 'Exception'),
                'message': str(exc_value) or getattr(exc_type, '__name__', 'Exception'),
            }
        self.events.append(payload)


class _Stdout:
    def __init__(self, tracer):
        self._tracer = tracer

    def write(self, text):
        self._tracer.write(text)
        return len(text)

    def flush(self):
        pass


def _make_trace(tracer):
    def trace(frame, event, arg):
        if tracer.stopped:
            return None
        # Never trace Pyodide, the standard library, or imported modules.
        if frame.f_code.co_filename != TARGET_FILE:
            return None
        if event == 'call':
            tracer.frames.append(frame)
            tracer.record(frame, 'call', arg)
            return trace
        if event == 'return':
            tracer.record(frame, 'return', arg)
            if tracer.frames and tracer.frames[-1] is frame:
                tracer.frames.pop()
            return trace
        if event == 'line':
            tracer.record(frame, 'line', arg)
            return trace
        if event == 'exception':
            key = id(arg[1]) if isinstance(arg, tuple) and len(arg) > 1 else None
            if key is None or key in tracer.exception_ids:
                return trace
            tracer.exception_ids.add(key)
            tracer.record(frame, 'exception', arg)
            return trace
        return trace

    return trace


def _describe_exception(exc, tracer):
    line = None
    tb = exc.__traceback__
    while tb is not None:
        if tb.tb_frame.f_code.co_filename == TARGET_FILE:
            line = tb.tb_lineno
        tb = tb.tb_next
    if line is None:
        for event in reversed(tracer.events):
            if event['event'] == 'exception':
                line = event['line']
                break
    message = str(exc) or type(exc).__name__
    return {'type': type(exc).__name__, 'message': message, 'line': line}


def _payload(events, output, error, limit_reached):
    return json.dumps(
        {
            'events': events,
            'output': _clip(output, MAX_TOTAL_OUTPUT),
            'error': error,
            'limitReached': limit_reached,
        },
        allow_nan=False,
    )


def trace_program(source):
    try:
        code = compile(source, TARGET_FILE, 'exec')
    except SyntaxError as exc:
        line = exc.lineno or 1
        return _payload(
            [],
            '',
            {
                'type': 'SyntaxError',
                'message': 'Syntax error on line %s: %s' % (line, exc.msg),
                'line': line,
            },
            False,
        )

    tracer = _Tracer()
    stream = _Stdout(tracer)
    error = None
    module_globals = {'__name__': '__main__', '__builtins__': __builtins__}
    try:
        with contextlib.redirect_stdout(stream):
            sys.settrace(_make_trace(tracer))
            try:
                exec(code, module_globals)
            except BaseException as exc:  # SystemExit from user code included
                error = _describe_exception(exc, tracer)
            finally:
                sys.settrace(None)
    finally:
        # Guarantee the interpreter is left clean even if the block above raised.
        sys.settrace(None)

    return _payload(tracer.events, ''.join(tracer.chunks), error, tracer.stopped)

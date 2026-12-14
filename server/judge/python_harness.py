# File: server/judge/python_harness.py
# Runs a Python submission's solve() over the test inputs it receives on stdin and prints one
# nonce-tagged JSON line with the raw outputs. It never sees expected outputs: grading happens on
# the server. Shared by the local subprocess judge, Judge0 and the in-browser Pyodide judge.
import builtins, inspect, io, json, sys, time

payload = json.loads(sys.stdin.read())
_nonce = payload['nonce']
code = payload['code']
cases = payload['cases']
_real_stdout = sys.stdout

def _emit(obj):
    _real_stdout.write(_nonce + json.dumps(obj) + chr(10))
    _real_stdout.flush()

def _memory_mb():
    try:
        import resource
        rss = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
        return round(rss / (1048576.0 if sys.platform == 'darwin' else 1024.0), 1)
    except Exception:
        return 0

def _describe(e):
    try:
        return type(e).__name__ + ': ' + str(e)
    except BaseException:
        return 'Error'

if payload.get('memoryLimitMb'):
    try:
        import resource
        _limit = int(payload['memoryLimitMb']) * 1024 * 1024
        resource.setrlimit(resource.RLIMIT_AS, (_limit, _limit))
    except Exception:
        pass

ALLOWED_MODULES = {
    'math', 'collections', 'heapq', 'bisect', 'itertools', 'functools',
    're', 'string', 'typing', 'copy', 'dataclasses', 'enum',
    'fractions', 'decimal', 'random', 'statistics', 'array', 'queue', 'operator'
}

_orig_import = builtins.__import__
def _safe_import(name, globals=None, locals=None, fromlist=(), level=0):
    root = name.split('.')[0]
    if root not in ALLOWED_MODULES:
        raise ImportError("Module '" + name + "' is not allowed in sandbox")
    return _orig_import(name, globals, locals, fromlist, level)

SAFE_BUILTINS = {
    k: getattr(builtins, k)
    for k in dir(builtins)
    if k not in ('open', 'eval', 'exec', 'compile', 'input', 'breakpoint', 'help', 'license', 'credits', 'copyright', '__import__')
}
SAFE_BUILTINS['__import__'] = _safe_import

# User output goes to a buffer: only nonce-tagged lines written by _emit reach the host.
sys.stdout = io.StringIO()
start = time.perf_counter()

def _elapsed():
    return max(1, int((time.perf_counter() - start) * 1000))

try:
    compiled = compile(code, 'solution.py', 'exec')
except SyntaxError as e:
    _emit({'phase': 'compile', 'detail': 'SyntaxError (line ' + str(e.lineno) + '): ' + str(e.msg)})
    sys.exit(0)

ns = {'__builtins__': SAFE_BUILTINS}
try:
    exec(compiled, ns)
    solve_fn = None
    if 'Solution' in ns and isinstance(ns['Solution'], type):
        inst = ns['Solution']()
        if hasattr(inst, 'solve') and callable(inst.solve):
            solve_fn = inst.solve
    if solve_fn is None and 'solve' in ns and callable(ns['solve']):
        solve_fn = ns['solve']
except MemoryError:
    _emit({'phase': 'oom', 'elapsedMs': _elapsed()})
    sys.exit(0)
except BaseException as e:
    _emit({'phase': 'init', 'detail': _describe(e), 'elapsedMs': _elapsed()})
    sys.exit(0)

if solve_fn is None:
    _emit({'phase': 'missing'})
    sys.exit(0)

try:
    params = list(inspect.signature(solve_fn).parameters.values())
    has_varargs = any(p.kind == inspect.Parameter.VAR_POSITIONAL for p in params)
    max_pos = len([p for p in params if p.kind in (inspect.Parameter.POSITIONAL_ONLY, inspect.Parameter.POSITIONAL_OR_KEYWORD)])
except (TypeError, ValueError):
    has_varargs, max_pos = True, 0

results = []
for args in cases:
    args = list(args)
    if not has_varargs and len(args) > max_pos:
        args = args[:max_pos]
    try:
        actual = solve_fn(*args)
        results.append({'kind': 'ok', 'json': json.dumps(actual)})
    except MemoryError:
        results.append({'kind': 'error', 'message': 'MemoryError: vượt quá giới hạn bộ nhớ'})
        break
    except BaseException as e:
        results.append({'kind': 'error', 'message': _describe(e)[:500]})
        break

_emit({'phase': 'run', 'results': results, 'elapsedMs': _elapsed(), 'memoryMb': _memory_mb()})

/* AI Vision Pro 8 – Python worker.
 * Runs Pyodide (real CPython compiled to WebAssembly) off the main thread.
 * Calls into the AI engine are made synchronous with SharedArrayBuffer +
 * Atomics so students can write plain `while True:` loops.
 */
let py = null, ctrl = null, data = null, intBuf = null, sleeper = null;
let ns = null;
const dec = new TextDecoder();
let outBuf = '', outTimer = null;

function flushOut() {
  if (outBuf) { postMessage({ type: 'out', text: outBuf }); outBuf = ''; }
  outTimer = null;
}
function out(text, err) {
  if (err) { flushOut(); postMessage({ type: 'err', text }); return; }
  outBuf += text + '\n';
  if (outBuf.length > 20000) flushOut();
  else if (!outTimer) outTimer = setTimeout(flushOut, 40);
}

function syncCall(fn, args) {
  flushOut();
  Atomics.store(ctrl, 0, 0);
  postMessage({ type: 'call', fn, args });
  while (Atomics.load(ctrl, 0) === 0) Atomics.wait(ctrl, 0, 0, 200);
  const len = ctrl[1];
  return dec.decode(data.slice(0, len));
}
function sleepMs(ms) {
  Atomics.wait(sleeper, 0, 0, Math.max(0, Math.min(ms, 1000)));
}

const PRELUDE = `
import builtins, sys, time
import aivision as _aiv
def _aiv_input(prompt=""):
    return _aiv._call("input", present=True, prompt=str(prompt))
builtins.input = _aiv_input
time.sleep = _aiv.wait

class StopProgram(Exception):
    pass

async def _aiv_run(code, ns, filename):
    from pyodide.code import eval_code_async
    try:
        return await eval_code_async(code, ns, filename=filename)
    except KeyboardInterrupt:
        raise StopProgram("KeyboardInterrupt: Program stopped") from None
`;

onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === 'init') {
      ctrl = new Int32Array(m.sab, 0, 2);
      data = new Uint8Array(m.sab, 8);
      intBuf = new Int32Array(m.intSab);
      sleeper = new Int32Array(new SharedArrayBuffer(4));
      importScripts(m.pyodideURL + 'pyodide.js');
      py = await loadPyodide({ indexURL: m.pyodideURL });
      py.setStdout({ batched: (s) => out(s) });
      py.setStderr({ batched: (s) => out(s, true) });
      py.setInterruptBuffer(intBuf);
      py.registerJsModule('_aiv_js', { call: syncCall, sleep_ms: sleepMs, clear_interrupt: () => { intBuf[0] = 0; } });
      py.FS.writeFile('/home/pyodide/aivision.py', m.libSource);
      py.runPython(PRELUDE);
      ns = py.globals.get('dict')();
      postMessage({ type: 'ready', version: py.version });
    } else if (m.type === 'run' || m.type === 'repl') {
      intBuf[0] = 0;
      if (m.type === 'run') {
        ns = py.globals.get('dict')();
        py.runPython('import aivision; aivision._reset()');
      }
      let result;
      try {
        await py.loadPackagesFromImports(m.code).catch(() => {});
        result = await py.globals.get('_aiv_run')(m.code, ns, m.filename || '<main.py>');
        if (m.type === 'repl' && result !== undefined && result !== null) {
          const r = py.globals.get('repr')(result);
          out(String(r));
        }
        if (result && result.destroy) result.destroy();
        try { py.runPython('import aivision as _a\nif _a._frame: _a._call("present", present=True)'); } catch (_) {}
        flushOut();
        postMessage({ type: 'done', ok: true, id: m.id });
      } catch (err) {
        flushOut();
        const msg = String(err && err.message || err);
        postMessage({ type: 'done', ok: false, error: msg, id: m.id });
      }
    }
  } catch (err) {
    postMessage({ type: 'fatal', error: String(err && err.message || err) });
  }
};

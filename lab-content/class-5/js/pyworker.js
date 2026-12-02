/* AI Vision Code IDE (browser edition) – Python worker.
 * Runs Pyodide (real CPython in WebAssembly) with numpy + OpenCV off the main thread.
 * Calls to the page (camera, face AI, input) are made synchronous with
 * SharedArrayBuffer + Atomics, so students can write plain `while` loops.
 * Pictures travel through a second shared buffer (`pix`) as RGBA bytes.
 */
let py = null, ctrl = null, data = null, intBuf = null, sleeper = null, pix = null, base = '';
const dec = new TextDecoder();
let outBuf = '', outTimer = null;
const WORK = '/work';
const sent = new Map();          // path -> "mtime:size" last copied to the page

function flushOut() {
  if (outBuf) { postMessage({ type: 'out', text: outBuf }); outBuf = ''; }
  outTimer = null;
}
function out(text) {
  outBuf += text + '\n';
  if (outBuf.length > 20000) flushOut();
  else if (!outTimer) outTimer = setTimeout(flushOut, 40);
}

function syncCall(fn, args) {
  flushOut();
  Atomics.store(ctrl, 0, 0);
  postMessage({ type: 'call', fn, args });
  while (Atomics.load(ctrl, 0) === 0) Atomics.wait(ctrl, 0, 0, 200);
  return dec.decode(data.slice(0, ctrl[1]));
}
function sleepMs(ms) { Atomics.wait(sleeper, 0, 0, Math.max(0, Math.min(ms, 1000))); }

function show(pyImg, w, h) {
  const b = pyImg.getBuffer('u8');
  try {
    const px = new Uint8ClampedArray(b.data);      // a copy, handed over to the page
    postMessage({ type: 'show', w, h, px }, [px.buffer]);
  } finally { b.release(); }
}
function msg(tag, value) { flushOut(); postMessage({ type: 'msg', tag, value }); }
function fetchBytes(rel) {
  const x = new XMLHttpRequest();                  // synchronous requests are allowed in workers
  x.open('GET', new URL(rel, base).href, false);
  x.responseType = 'arraybuffer';
  x.send();
  if (x.status !== 200) throw new Error('Could not download ' + rel);
  return new Uint8Array(x.response);
}

// ---------- the student's files (copied to the page so they survive a reload) ----------
function walk(dir, list) {
  for (const name of py.FS.readdir(dir)) {
    if (name === '.' || name === '..' || name.startsWith('.')) continue;
    const p = dir + '/' + name;
    const st = py.FS.stat(p);
    if (py.FS.isDir(st.mode)) { if (p !== WORK + '/samples') walk(p, list); }
    else list.push({ p, st });
  }
  return list;
}
function syncFs() {
  const files = {}, all = [];
  for (const { p, st } of walk(WORK, [])) {
    const rel = p.slice(WORK.length + 1), sig = st.mtime.getTime() + ':' + st.size;
    all.push(rel);
    if (sent.get(rel) !== sig) { files[rel] = py.FS.readFile(p); sent.set(rel, sig); }
  }
  for (const rel of [...sent.keys()]) if (!all.includes(rel)) sent.delete(rel);
  postMessage({ type: 'fs', files, all }, Object.values(files).map((u) => u.buffer));
}
function restoreFiles(files) {
  for (const [rel, bytes] of Object.entries(files || {})) {
    const p = WORK + '/' + rel;
    const parts = p.split('/');
    for (let i = 2; i < parts.length; i++) { const d = parts.slice(0, i).join('/'); try { py.FS.mkdir(d); } catch (_) { /* exists */ } }
    py.FS.writeFile(p, bytes);
    const st = py.FS.stat(p);
    sent.set(rel, st.mtime.getTime() + ':' + st.size);
  }
}

const PRELUDE = `
import builtins, time, os
import aivision as _aiv
def _aiv_input(prompt=""):
    return str(_aiv._call("input", prompt=str(prompt)) or "")
builtins.input = _aiv_input
time.sleep = _aiv._sleep
os.makedirs(_aiv.WORKSPACE, exist_ok=True)
os.chdir(_aiv.WORKSPACE)
_aiv._make_samples()
`;

onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === 'init') {
      ctrl = new Int32Array(m.sab, 0, 2);
      data = new Uint8Array(m.sab, 8);
      intBuf = new Int32Array(m.intSab);
      pix = new Uint8Array(m.pixSab);
      sleeper = new Int32Array(new SharedArrayBuffer(4));
      base = m.base;
      postMessage({ type: 'boot', text: 'Starting Python…' });
      importScripts(m.pyodideURL + 'pyodide.js');
      py = await loadPyodide({ indexURL: m.pyodideURL });
      py.setStdout({ batched: (s) => out(s) });
      py.setStderr({ batched: (s) => out(s) });
      py.setInterruptBuffer(intBuf);
      postMessage({ type: 'boot', text: 'Loading OpenCV and numpy… (first visit only takes longer)' });
      await py.loadPackage(['numpy', 'opencv-python']);
      py.registerJsModule('_aiv5', {
        call: syncCall, sleep_ms: sleepMs, clear_interrupt: () => { intBuf[0] = 0; },
        pix, show, msg, fetch_bytes: fetchBytes, sync_fs: syncFs,
      });
      py.FS.writeFile('/home/pyodide/aivision.py', m.libSource);
      py.runPython(PRELUDE);
      restoreFiles(m.files);
      const ref = py.runPython('_aiv._reference()');
      const ver = py.runPython('import cv2, sys; cv2.__version__ + "|" + sys.version.split()[0]').split('|');
      postMessage({ type: 'ready', ref: JSON.parse(ref), opencv: ver[0], python: ver[1] });
    } else if (m.type === 'run') {
      intBuf[0] = 0;
      const t0 = Date.now();
      py.globals.set('_aiv_code', m.code);
      let result = 'error';
      try { result = py.runPython('_aiv._run_program(_aiv_code)'); }
      catch (err) { out('❌ ' + String((err && err.message) || err).split('\n').filter(Boolean).pop()); }
      flushOut();
      try { syncFs(); } catch (_) { /* files stay in this session */ }
      postMessage({ type: 'done', result, seconds: (Date.now() - t0) / 1000 });
    } else if (m.type === 'delete') {
      try { py.FS.unlink(WORK + '/' + m.path); } catch (_) { /* already gone */ }
      sent.delete(m.path);
      syncFs();
    }
  } catch (err) {
    postMessage({ type: 'fatal', error: String((err && err.message) || err) });
  }
};

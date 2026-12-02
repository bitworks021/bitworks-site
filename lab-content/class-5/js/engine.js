/* AI Vision Code IDE (browser edition) – the page side of the AI.
 * Owns the camera, the AI Vision Screen and the face AI models (face-api.js on
 * TensorFlow.js/WebGL). Python asks for things through handleCall(); pictures
 * travel through the shared `pix` buffer as RGBA bytes.
 */
(() => {
  'use strict';
  const CFG = window.AIV_CONFIG;
  const W = 640, H = 480;
  const screen = document.getElementById('screen');
  const sctx = screen.getContext('2d');
  const busyNote = document.getElementById('busyNote');
  const work = document.createElement('canvas');            // scratch canvas for camera + AI inputs
  const wctx = work.getContext('2d', { willReadFrequently: true });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- shared memory with the Python worker ----------
  const bridge = { ctrl: null, data: null, pix: null, enc: new TextEncoder(), token: 0 };
  function reply(token, obj) {
    if (token !== bridge.token) return;
    bridge.token++;
    let s;
    try { s = JSON.stringify(obj === undefined ? null : obj); } catch (_) { s = 'null'; }
    let bytes = bridge.enc.encode(s);
    if (bytes.length > bridge.data.length) bytes = bridge.enc.encode(JSON.stringify({ __error__: 'Result too big' }));
    bridge.data.set(bytes);
    Atomics.store(bridge.ctrl, 1, bytes.length);
    Atomics.store(bridge.ctrl, 0, 1);
    Atomics.notify(bridge.ctrl, 0);
  }

  // ---------- screen ----------
  function placeholder() {
    screen.width = W; screen.height = H;
    const c = sctx;
    c.fillStyle = '#1a202e'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#283042'; c.lineWidth = 1;
    for (let r = 40; r < 400; r += 40) { c.beginPath(); c.arc(320, 210, r, 0, 7); c.stroke(); }
    c.strokeStyle = '#3c8cc8'; c.lineWidth = 3; c.beginPath(); c.arc(320, 210, 46, 0, 7); c.stroke();
    c.fillStyle = '#5ab4e6'; c.beginPath(); c.arc(320, 210, 16, 0, 7); c.fill();
    c.textAlign = 'center'; c.fillStyle = '#dce1e6';
    c.font = 'bold 24px system-ui, sans-serif'; c.fillText('AI Vision Screen', 320, 320);
    c.font = '16px system-ui, sans-serif';
    c.fillText('Press RUN to start your program', 320, 356);
    c.fillText('Camera pictures and drawings appear here', 320, 384);
  }
  let shown = false;
  function showFrame(w, h, px) {
    if (screen.width !== w || screen.height !== h) { screen.width = w; screen.height = h; }
    sctx.putImageData(new ImageData(px, w, h), 0, 0);
    shown = true;
  }
  function busy(text) { busyNote.textContent = text || ''; busyNote.hidden = !text; }
  async function withBusy(text, fn) { busy(text); try { return await fn(); } finally { busy(''); } }

  // ---------- camera ----------
  const cam = { video: null, stream: null, ready: false, idleTimer: null };
  async function cameraStart() {
    clearTimeout(cam.idleTimer);
    if (cam.ready) return { ok: true };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return { ok: false, reason: 'This browser has no camera support. Please use Chrome or Edge.' };
    }
    try {
      cam.stream = await withBusy('📷 Asking for the camera…', () => navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false }));
    } catch (e) {
      const blocked = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
      return { ok: false, reason: blocked
        ? 'The camera is blocked. Click the camera icon in the address bar, choose "Allow", then press Run again.'
        : 'No webcam was found (or another app is using it).' };
    }
    cam.video = cam.video || document.createElement('video');
    cam.video.muted = true; cam.video.playsInline = true;
    cam.video.srcObject = cam.stream;
    await cam.video.play();
    for (let i = 0; i < 60 && !cam.video.videoWidth; i++) await sleep(50);
    cam.ready = true;
    return { ok: true };
  }
  function cameraStop() {
    clearTimeout(cam.idleTimer);
    if (cam.stream) cam.stream.getTracks().forEach((t) => t.stop());
    cam.stream = null; cam.ready = false;
  }
  /** One camera picture, cut to w x h (like a phone camera fills the screen), into pix. */
  async function grabFrame(a) {
    if (!cam.ready) { const r = await cameraStart(); if (!r.ok) return { w: 0 }; }
    const w = clamp(a.width | 0 || W, 16, 1920), h = clamp(a.height | 0 || H, 16, 1080);
    const v = cam.video, vw = v.videoWidth || W, vh = v.videoHeight || H;
    const s = Math.max(w / vw, h / vh), dw = vw * s, dh = vh * s;
    if (work.width !== w || work.height !== h) { work.width = w; work.height = h; }
    wctx.save();
    if (a.mirror) { wctx.translate(w, 0); wctx.scale(-1, 1); }
    wctx.drawImage(v, (w - dw) / 2, (h - dh) / 2, dw, dh);
    wctx.restore();
    bridge.pix.set(wctx.getImageData(0, 0, w, h).data);
    return { w, h };
  }
  /** The picture Python put in pix, as a canvas the AI can read. */
  function pixCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(bridge.pix.slice(0, w * h * 4)), w, h), 0, 0);
    return c;
  }

  // ---------- face AI (face-api.js) ----------
  const face = { api: null, loaded: {} };
  async function faceApi(need) {
    if (!face.api) {
      await withBusy('🧠 Loading the Face AI… (first time only)', async () => {
        await window.loadScript(CFG.faceapi);
        face.api = window.faceapi;
        if (!face.api) throw new Error('The face AI did not load. Check the internet connection.');
        try { await face.api.tf.setBackend('webgl'); } catch (_) { await face.api.tf.setBackend('cpu'); }
        await face.api.tf.ready();
      });
    }
    const f = face.api;
    const nets = { ssd: f.nets.ssdMobilenetv1, tiny: f.nets.tinyFaceDetector, lm: f.nets.faceLandmark68TinyNet,
      lmFull: f.nets.faceLandmark68Net, rec: f.nets.faceRecognitionNet, exp: f.nets.faceExpressionNet };
    const todo = need.filter((n) => !face.loaded[n]);
    if (todo.length) {
      const label = todo.includes('rec') ? '🧠 Loading the face recognition AI…' : todo.includes('exp') ? '🧠 Loading the emotion AI…' : '🧠 Loading the face finder AI…';
      await withBusy(label, async () => {
        try { await Promise.all(todo.map((n) => nets[n].loadFromUri(CFG.faceModels))); }
        catch (e) { console.error(e); throw new Error('Could not download the face AI models. Check the internet connection and press Run again.'); }
        todo.forEach((n) => (face.loaded[n] = true));
      });
    }
    return f;
  }
  const mean = (pts) => [Math.round(pts.reduce((s, p) => s + p.x, 0) / pts.length), Math.round(pts.reduce((s, p) => s + p.y, 0) / pts.length)];

  async function detectFaces(a) {
    // SSD MobileNet: steadier than the "tiny" detector (it keeps finding every face, frame after
    // frame) and its confidence scores look like the desktop YuNet ones (0.8-1.0 for a clear face).
    const f = await faceApi(['ssd', 'lm']);
    const c = pixCanvas(a.w, a.h);
    const opt = new f.SsdMobilenetv1Options({ minConfidence: 0.5 });
    const res = await f.detectAllFaces(c, opt).withFaceLandmarks(true);
    return res.map((r) => {
      const b = r.detection.box, P = r.landmarks.positions;
      // 5 points like the desktop face finder: eye, eye, nose tip, mouth corner, mouth corner
      const lm = [mean(P.slice(36, 42)), mean(P.slice(42, 48)), [Math.round(P[30].x), Math.round(P[30].y)],
        [Math.round(P[48].x), Math.round(P[48].y)], [Math.round(P[54].x), Math.round(P[54].y)]];
      return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height),
        score: Math.round(r.detection.score * 1000) / 1000, lm };
    });
  }
  /** 128 numbers that describe the (biggest) face in the picture. */
  async function descriptor(a) {
    const f = await faceApi(['tiny', 'lmFull', 'rec']);
    const c = pixCanvas(a.w, a.h);
    for (const size of [224, 320, 160]) {
      const r = await f.detectSingleFace(c, new f.TinyFaceDetectorOptions({ inputSize: size, scoreThreshold: 0.3 }))
        .withFaceLandmarks().withFaceDescriptor();
      if (r) return Array.from(r.descriptor, (v) => Math.round(v * 1e5) / 1e5);
    }
    // No face found again (very tight crop): describe the whole picture.
    const d = await f.computeFaceDescriptor(c);
    return d ? Array.from(d, (v) => Math.round(v * 1e5) / 1e5) : null;
  }
  async function emotion(a) {
    const f = await faceApi(['exp']);
    const c = pixCanvas(a.w, a.h);
    const ex = await f.nets.faceExpressionNet.predictExpressions(c);
    const out = {};
    for (const k of Object.keys(ex)) if (typeof ex[k] === 'number') out[k] = Math.round(ex[k] * 1000) / 1000;
    return out;
  }

  // ---------- input() ----------
  let inputWaiter = null;
  function askInput(a) {
    return new Promise((resolve) => { inputWaiter = resolve; document.dispatchEvent(new CustomEvent('aiv-input', { detail: a.prompt || '' })); });
  }

  // ---------- calls from Python ----------
  let stopFlag = false;
  const handlers = {
    camera_start: () => cameraStart(),
    camera_stop: () => { cameraStop(); return null; },
    frame: (a) => grabFrame(a),
    faces: (a) => detectFaces(a),
    descriptor: (a) => descriptor(a),
    emotion: (a) => emotion(a),
    input: (a) => askInput(a),
  };
  async function handleCall(fn, argsJson) {
    const token = bridge.token;
    if (stopFlag) { reply(token, { __stop__: true }); return; }
    let args = {};
    try { args = JSON.parse(argsJson || '{}') || {}; } catch (_) { /* no args */ }
    const h = handlers[fn];
    if (!h) { reply(token, { __error__: 'Unknown command: ' + fn }); return; }
    try {
      const r = await h(args);
      reply(token, stopFlag ? { __stop__: true } : r);
    } catch (e) {
      console.error(e);
      reply(token, stopFlag ? { __stop__: true } : { __error__: String((e && e.message) || e) });
    }
  }

  window.AIVEngine = {
    attach(sab, pixSab) { bridge.ctrl = new Int32Array(sab, 0, 2); bridge.data = new Uint8Array(sab, 8); bridge.pix = new Uint8Array(pixSab); },
    handleCall, showFrame, placeholder, busy,
    get shown() { return shown; },
    resolveInput(text) { const w = inputWaiter; inputWaiter = null; if (w) w(text); },
    get waitingForInput() { return !!inputWaiter; },
    resetForRun() { stopFlag = false; bridge.token = 0; inputWaiter = null; busy(''); },
    stop() {
      stopFlag = true; busy('');
      if (inputWaiter) { const w = inputWaiter; inputWaiter = null; w(''); }
      reply(bridge.token, { __stop__: true });
    },
    /** Keep the camera warm for a few seconds so pressing Run again is quick. */
    runEnded() { stopFlag = false; inputWaiter = null; busy(''); clearTimeout(cam.idleTimer); cam.idleTimer = setTimeout(cameraStop, 8000); },
    snapshot(cb) { screen.toBlob(cb, 'image/jpeg', 0.92); },
  };
  placeholder();
})();

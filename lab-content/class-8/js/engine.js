/* AI Vision Pro 8 – the AI engine (runs in the browser main thread).
 * Owns the camera, the stage, all AI models and the voice. The Python
 * library (py/aivision.py) talks to it through the bridge at the bottom.
 * Every model runs locally in the browser: no API keys, no tokens, no limits.
 */
(function () {
  'use strict';
  const CFG = window.AIV_CONFIG;
  const W = 640, H = 480;
  const $ = (s) => document.querySelector(s);

  // ------------------------------------------------------------ helpers
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }
  const ctx2d = (c) => c.getContext('2d', { willReadFrequently: true });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const COLORS = { green: '#16a34a', red: '#dc2626', blue: '#2563eb', orange: '#ea580c', purple: '#7c3aed', yellow: '#ca8a04', pink: '#db2777', gray: '#475569', black: '#111827' };
  const colorOf = (c) => COLORS[c] || c || '#16a34a';

  // ------------------------------------------------------------ stage
  const stage = {
    canvas: null, ctx: null,
    bg: 'none', bgPhoto: null,
    ops: [], paint: null, banner: null, big: null, busy: null,
    lastKey: null, lastClick: null,
  };

  function initStage() {
    stage.canvas = $('#stage');
    stage.ctx = stage.canvas.getContext('2d');
    stage.paint = makeCanvas(W, H);
    stage.canvas.tabIndex = 0;
    stage.canvas.addEventListener('keydown', (e) => { stage.lastKey = e.key; e.preventDefault(); });
    stage.canvas.addEventListener('click', (e) => {
      const r = stage.canvas.getBoundingClientRect();
      stage.lastClick = [Math.round((e.clientX - r.left) * W / r.width), Math.round((e.clientY - r.top) * H / r.height)];
      stage.canvas.focus();
    });
    requestAnimationFrame(render);
  }

  function fitContain(w, h) {
    const s = Math.min(W / w, H / h);
    return { s, ox: (W - w * s) / 2, oy: (H - h * s) / 2 };
  }

  function drawWelcome(c) {
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#1e1b4b'); g.addColorStop(1, '#0f766e');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.globalAlpha = 0.08; c.fillStyle = '#fff';
    for (let x = 0; x < W; x += 32) for (let y = 0; y < H; y += 32) c.fillRect(x, y, 2, 2);
    c.globalAlpha = 1;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '64px system-ui'; c.fillText('👁️', W / 2, H / 2 - 50);
    c.fillStyle = '#e0e7ff'; c.font = "bold 28px 'Baloo 2', system-ui";
    c.fillText('AI Vision Pro 8 Stage', W / 2, H / 2 + 20);
    c.font = "18px 'Baloo 2', system-ui"; c.fillStyle = '#a5b4fc';
    c.fillText('Pick a Practical Model or write code, then press ▶ Run', W / 2, H / 2 + 55);
  }

  function render() {
    const c = stage.ctx;
    c.save();
    if (stage.bg === 'camera' && cam.ready) {
      drawCameraFrame(c);
    } else if (stage.bg === 'photo' && photos.get(stage.bgPhoto)) {
      const p = photos.get(stage.bgPhoto);
      c.fillStyle = '#0b1020'; c.fillRect(0, 0, W, H);
      const f = fitContain(p.canvas.width, p.canvas.height);
      c.drawImage(p.canvas, f.ox, f.oy, p.canvas.width * f.s, p.canvas.height * f.s);
    } else {
      drawWelcome(c);
    }
    c.drawImage(stage.paint, 0, 0);
    for (const op of stage.ops) { try { drawOp(c, op); } catch (_) { /* ignore bad op */ } }
    if (stage.banner && stage.banner.text) drawBanner(c, stage.banner);
    if (stage.big) drawBig(c, stage.big);
    if (stage.busy) drawBusy(c, stage.busy);
    c.restore();
    requestAnimationFrame(render);
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }

  function label(c, text, x, y, color, size) {
    c.font = `bold ${size}px 'Baloo 2', system-ui`;
    const tw = c.measureText(text).width;
    c.fillStyle = color; roundRect(c, x, y - size - 8, tw + 14, size + 8, 6); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.fillText(text, x + 7, y - 6);
  }

  function drawOp(c, o) {
    switch (o.t) {
      case 'rect': {
        const col = colorOf(o.color);
        if (o.fill) { c.fillStyle = col; c.fillRect(o.x, o.y, o.w, o.h); }
        else { c.strokeStyle = col; c.lineWidth = o.lw || 3; roundRect(c, o.x, o.y, o.w, o.h, 6); c.stroke(); }
        if (o.text) label(c, o.text, o.x, Math.max(28, o.y), col, 18);
        break;
      }
      case 'text': {
        c.font = `bold ${o.size || 28}px 'Baloo 2', system-ui`;
        c.textAlign = 'left'; c.textBaseline = 'top';
        if (o.bg) {
          const tw = c.measureText(o.text).width;
          c.fillStyle = colorOf(o.bg); roundRect(c, o.x - 6, o.y - 4, tw + 12, (o.size || 28) + 10, 8); c.fill();
        } else { c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.65)'; c.strokeText(o.text, o.x, o.y); }
        c.fillStyle = colorOf(o.color); c.fillText(o.text, o.x, o.y);
        break;
      }
      case 'circle':
        c.beginPath(); c.arc(o.x, o.y, Math.max(1, o.r), 0, Math.PI * 2);
        if (o.fill) { c.fillStyle = colorOf(o.color); c.fill(); } else { c.strokeStyle = colorOf(o.color); c.lineWidth = 3; c.stroke(); }
        break;
      case 'line':
        c.strokeStyle = colorOf(o.color); c.lineWidth = o.lw || 4; c.lineCap = 'round';
        c.beginPath(); c.moveTo(o.x1, o.y1); c.lineTo(o.x2, o.y2); c.stroke();
        break;
      case 'emoji':
        c.font = `${o.size || 60}px system-ui, 'Apple Color Emoji', 'Segoe UI Emoji'`;
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.text, o.x, o.y);
        break;
      case 'points':
        c.fillStyle = colorOf(o.color);
        for (const p of o.pts) { c.beginPath(); c.arc(p[0], p[1], o.r || 4, 0, Math.PI * 2); c.fill(); }
        break;
      case 'photo': {
        const p = photos.get(o.id); if (!p) break;
        c.drawImage(p.canvas, o.x, o.y, o.w, o.h);
        c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(o.x, o.y, o.w, o.h);
        break;
      }
      case 'meter': {
        const v = clamp(o.v / o.max, 0, 1);
        c.fillStyle = 'rgba(15,23,42,.75)'; roundRect(c, o.x, o.y, o.w, 26, 13); c.fill();
        c.fillStyle = colorOf(o.color); roundRect(c, o.x + 3, o.y + 3, Math.max(20, (o.w - 6) * v), 20, 10); c.fill();
        if (o.label) {
          c.font = "bold 15px 'Baloo 2', system-ui"; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(o.label, o.x + o.w / 2, o.y + 14);
        }
        break;
      }
      case 'chart': drawChart(c, o); break;
    }
  }

  function drawChart(c, o) {
    const keys = Object.keys(o.data);
    c.fillStyle = 'rgba(10,15,40,.88)'; roundRect(c, 20, 20, W - 40, H - 40, 18); c.fill();
    c.fillStyle = '#fff'; c.font = "bold 24px 'Baloo 2', system-ui"; c.textAlign = 'center'; c.textBaseline = 'top';
    c.fillText(o.title || 'Chart', W / 2, 32);
    if (!keys.length) return;
    const max = Math.max(1, ...keys.map((k) => Number(o.data[k]) || 0));
    const left = 60, right = W - 50, top = 80, bottom = H - 80;
    const bw = (right - left) / keys.length;
    const palette = ['#60a5fa', '#f472b6', '#34d399', '#fbbf24', '#a78bfa', '#fb923c', '#22d3ee', '#f87171'];
    c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(left, bottom); c.lineTo(right, bottom); c.stroke();
    keys.forEach((k, i) => {
      const v = Number(o.data[k]) || 0;
      const h = (bottom - top) * v / max;
      const x = left + i * bw + bw * 0.15;
      c.fillStyle = keys.length > 1 ? palette[i % palette.length] : colorOf(o.color);
      roundRect(c, x, bottom - h, bw * 0.7, Math.max(h, 2), 6); c.fill();
      c.fillStyle = '#fff'; c.font = "bold 18px 'Baloo 2', system-ui"; c.textBaseline = 'bottom';
      c.fillText(String(v), x + bw * 0.35, bottom - h - 4);
      c.font = "15px 'Baloo 2', system-ui"; c.textBaseline = 'top';
      c.fillText(k.length > 12 ? k.slice(0, 11) + '…' : k, x + bw * 0.35, bottom + 8);
    });
  }

  function drawBanner(c, b) {
    c.font = "bold 30px 'Baloo 2', system-ui";
    const lines = String(b.text).split('\n');
    const h = 22 + lines.length * 38;
    c.fillStyle = colorOf(b.color); c.globalAlpha = 0.92;
    roundRect(c, 16, H - h - 16, W - 32, h, 16); c.fill(); c.globalAlpha = 1;
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'top';
    lines.forEach((l, i) => c.fillText(l, W / 2, H - h - 16 + 12 + i * 38, W - 60));
  }
  function drawBig(c, t) {
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 0, W, H);
    c.font = "bold 150px 'Baloo 2', system-ui"; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 10; c.strokeStyle = '#1e1b4b'; c.strokeText(t, W / 2, H / 2);
    c.fillStyle = '#fde047'; c.fillText(t, W / 2, H / 2);
  }
  function drawBusy(c, t) {
    c.font = "bold 18px 'Baloo 2', system-ui";
    const tw = c.measureText(t).width + 60;
    c.fillStyle = 'rgba(30,27,75,.92)'; roundRect(c, (W - tw) / 2, 14, tw, 40, 20); c.fill();
    const a = (Date.now() / 120) % (Math.PI * 2);
    c.strokeStyle = '#a5b4fc'; c.lineWidth = 3; c.beginPath(); c.arc((W - tw) / 2 + 24, 34, 9, a, a + 4.2); c.stroke();
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(t, (W - tw) / 2 + 42, 35);
  }

  async function withBusy(msg, fn) {
    const prev = stage.busy; stage.busy = msg;
    try { return await fn(); } finally { stage.busy = prev; }
  }

  // ------------------------------------------------------------ camera
  const cam = { video: null, stream: null, ready: false, frame: null };

  function drawCameraFrame(c) {
    const v = cam.video, vw = v.videoWidth, vh = v.videoHeight;
    const s = Math.max(W / vw, H / vh);
    const dw = vw * s, dh = vh * s;
    c.save(); c.translate(W, 0); c.scale(-1, 1);
    c.drawImage(v, (W - dw) / 2, (H - dh) / 2, dw, dh);
    c.restore();
  }

  async function cameraStart() {
    if (cam.ready) { stage.bg = 'camera'; return { ok: true }; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('This browser has no camera support. Please use Chrome or Edge.');
    try {
      cam.stream = await withBusy('📷 Asking for the camera…', () => navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false }));
    } catch (e) {
      throw new Error('Camera is blocked or missing. Click the camera icon in the address bar, choose "Allow", then press Run again.');
    }
    cam.video = cam.video || document.createElement('video');
    cam.video.muted = true; cam.video.playsInline = true;
    cam.video.srcObject = cam.stream;
    await cam.video.play();
    for (let i = 0; i < 50 && !cam.video.videoWidth; i++) await sleep(50);
    cam.ready = true; stage.bg = 'camera';
    cam.frame = makeCanvas(W, H);
    document.dispatchEvent(new CustomEvent('aiv-camera', { detail: true }));
    return { ok: true };
  }
  function cameraStop() {
    if (cam.stream) cam.stream.getTracks().forEach((t) => t.stop());
    cam.stream = null; cam.ready = false;
    if (stage.bg === 'camera') stage.bg = 'none';
    document.dispatchEvent(new CustomEvent('aiv-camera', { detail: false }));
  }
  async function grabFrame() {
    if (!cam.ready) await cameraStart();
    stage.bg = stage.bg === 'photo' ? stage.bg : 'camera';
    const c = ctx2d(cam.frame);
    drawCameraFrame(c);
    return cam.frame;
  }

  // ------------------------------------------------------------ photos
  // Every photo is stored "as seen". A photo's stage position = contain-fit on 640x480.
  const photos = new Map();
  let photoSeq = 1;
  function addPhoto(canvas, mirrored) {
    const id = photoSeq++;
    photos.set(id, { canvas, mirrored: !!mirrored });
    if (photos.size > 80) {
      for (const k of photos.keys()) { if (k !== stage.bgPhoto) { photos.delete(k); break; } }
    }
    return { id, w: canvas.width, h: canvas.height };
  }
  function getPhoto(id) {
    const p = photos.get(id);
    if (!p) throw new Error('That photo is not available any more. Take a new one.');
    return p;
  }
  // A "source" for AI: canvas + mapping to stage coordinates.
  async function source(photoId) {
    if (photoId == null) {
      const canvas = await grabFrame();
      return { canvas, fit: { s: 1, ox: 0, oy: 0 }, mirrored: true };
    }
    const p = getPhoto(photoId);
    return { canvas: p.canvas, fit: fitContain(p.canvas.width, p.canvas.height), mirrored: p.mirrored };
  }
  const mapX = (src, x) => src.fit.ox + x * src.fit.s;
  const mapY = (src, y) => src.fit.oy + y * src.fit.s;
  const mapBox = (src, x, y, w, h) => ({ x: mapX(src, x), y: mapY(src, y), w: w * src.fit.s, h: h * src.fit.s });
  function unmapRect(p, x, y, w, h) {
    const f = fitContain(p.canvas.width, p.canvas.height);
    return { x: (x - f.ox) / f.s, y: (y - f.oy) / f.s, w: w / f.s, h: h / f.s };
  }
  function flipped(canvas) {
    const c = makeCanvas(canvas.width, canvas.height), g = c.getContext('2d');
    g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(canvas, 0, 0);
    return c;
  }
  function copyCanvas(canvas, maxSide) {
    const s = maxSide ? Math.min(1, maxSide / Math.max(canvas.width, canvas.height)) : 1;
    const c = makeCanvas(canvas.width * s, canvas.height * s);
    c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
    return c;
  }

  function photoOp(id, op, a) {
    const p = getPhoto(id);
    let src = p.canvas;
    if (op === 'crop') {
      const r = unmapRect(p, a.x, a.y, a.w, a.h);
      const x = clamp(Math.round(r.x), 0, src.width - 1), y = clamp(Math.round(r.y), 0, src.height - 1);
      const w = clamp(Math.round(r.w), 1, src.width - x), h = clamp(Math.round(r.h), 1, src.height - y);
      const c = makeCanvas(w, h); c.getContext('2d').drawImage(src, x, y, w, h, 0, 0, w, h);
      return addPhoto(c, p.mirrored);
    }
    if (op === 'mirror' || op === 'flip') {
      const c = makeCanvas(src.width, src.height), g = c.getContext('2d');
      if (op === 'mirror') { g.translate(c.width, 0); g.scale(-1, 1); } else { g.translate(0, c.height); g.scale(1, -1); }
      g.drawImage(src, 0, 0);
      return addPhoto(c, op === 'mirror' ? !p.mirrored : p.mirrored);
    }
    if (op === 'blur') {
      const c = makeCanvas(src.width, src.height), g = c.getContext('2d');
      g.filter = `blur(${clamp(Number(a.amount) || 4, 0, 40)}px)`; g.drawImage(src, 0, 0);
      return addPhoto(c, p.mirrored);
    }
    if (op === 'pixelate') {
      const n = clamp(Number(a.size) || 12, 2, 80);
      const small = makeCanvas(src.width / n, src.height / n); small.getContext('2d').drawImage(src, 0, 0, small.width, small.height);
      const c = makeCanvas(src.width, src.height), g = c.getContext('2d');
      g.imageSmoothingEnabled = false; g.drawImage(small, 0, 0, c.width, c.height);
      return addPhoto(c, p.mirrored);
    }
    const c = copyCanvas(src), g = ctx2d(c);
    const img = g.getImageData(0, 0, c.width, c.height), d = img.data;
    const n = d.length;
    if (op === 'gray') for (let i = 0; i < n; i += 4) { const v = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; d[i] = d[i + 1] = d[i + 2] = v; }
    else if (op === 'invert') for (let i = 0; i < n; i += 4) { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; }
    else if (op === 'bright') { const b = Number(a.amount) || 0; for (let i = 0; i < n; i += 4) { d[i] += b; d[i + 1] += b; d[i + 2] += b; } }
    else if (op === 'contrast') { const k = (259 * ((Number(a.amount) || 0) + 255)) / (255 * (259 - (Number(a.amount) || 0))); for (let i = 0; i < n; i += 4) { d[i] = k * (d[i] - 128) + 128; d[i + 1] = k * (d[i + 1] - 128) + 128; d[i + 2] = k * (d[i + 2] - 128) + 128; } }
    else if (op === 'sepia') for (let i = 0; i < n; i += 4) { const r = d[i], gg = d[i + 1], b = d[i + 2]; d[i] = 0.393 * r + 0.769 * gg + 0.189 * b; d[i + 1] = 0.349 * r + 0.686 * gg + 0.168 * b; d[i + 2] = 0.272 * r + 0.534 * gg + 0.131 * b; }
    else if (op === 'only_color') {
      const want = String(a.color || 'red').toLowerCase();
      for (let i = 0; i < n; i += 4) {
        const r = d[i], gg = d[i + 1], b = d[i + 2];
        const keep = want === 'red' ? r > 120 && r > gg * 1.5 && r > b * 1.5 : want === 'green' ? gg > 90 && gg > r * 1.25 && gg > b * 1.2 : want === 'blue' ? b > 90 && b > r * 1.3 && b > gg * 1.1 : want === 'yellow' ? r > 140 && gg > 120 && b < gg * 0.7 : false;
        if (!keep) { const v = 0.3 * r + 0.59 * gg + 0.11 * b; d[i] = d[i + 1] = d[i + 2] = v; }
      }
    } else if (op === 'edges' || op === 'cartoon') {
      const w = c.width, h = c.height, gray = new Float32Array(w * h);
      for (let i = 0, j = 0; i < n; i += 4, j++) gray[j] = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
      const out = new Uint8ClampedArray(n);
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const k = y * w + x;
        const gx = -gray[k - w - 1] - 2 * gray[k - 1] - gray[k + w - 1] + gray[k - w + 1] + 2 * gray[k + 1] + gray[k + w + 1];
        const gy = -gray[k - w - 1] - 2 * gray[k - w] - gray[k - w + 1] + gray[k + w - 1] + 2 * gray[k + w] + gray[k + w + 1];
        const m = Math.min(255, Math.hypot(gx, gy));
        const i = k * 4;
        if (op === 'edges') { out[i] = out[i + 1] = out[i + 2] = m; }
        else if (m > 70) { out[i] = out[i + 1] = out[i + 2] = 20; }
        else { out[i] = Math.round(d[i] / 48) * 48; out[i + 1] = Math.round(d[i + 1] / 48) * 48; out[i + 2] = Math.round(d[i + 2] / 48) * 48; }
        out[i + 3] = 255;
      }
      img.data.set(out);
    } else throw new Error('Unknown photo trick: ' + op);
    g.putImageData(img, 0, 0);
    return addPhoto(c, p.mirrored);
  }

  function photoPixels(id, size) {
    const p = getPhoto(id);
    size = clamp(Number(size) || 16, 2, 64);
    const h = Math.max(1, Math.round(size * p.canvas.height / p.canvas.width));
    const c = makeCanvas(size, h); const g = ctx2d(c); g.drawImage(p.canvas, 0, 0, size, h);
    const d = g.getImageData(0, 0, size, h).data, rows = [];
    for (let y = 0; y < h; y++) { const row = []; for (let x = 0; x < size; x++) { const i = (y * size + x) * 4; row.push([d[i], d[i + 1], d[i + 2]]); } rows.push(row); }
    return rows;
  }
  function photoColorAt(id, x, y) {
    const p = getPhoto(id);
    const r = unmapRect(p, x, y, 1, 1);
    const px = clamp(Math.round(r.x), 0, p.canvas.width - 1), py = clamp(Math.round(r.y), 0, p.canvas.height - 1);
    const d = ctx2d(p.canvas).getImageData(px, py, 1, 1).data;
    return [d[0], d[1], d[2]];
  }
  function savePng(canvas, name) {
    const a = document.createElement('a');
    a.download = String(name || 'photo').replace(/[^\w\- ]+/g, '') + '.png';
    a.href = canvas.toDataURL('image/png'); a.click();
  }

  function makeCard(a) {
    const c = makeCanvas(640, 400), g = c.getContext('2d');
    const col = colorOf(a.color || 'blue');
    g.fillStyle = '#fff'; roundRect(g, 0, 0, 640, 400, 24); g.fill();
    g.fillStyle = col; roundRect(g, 0, 0, 640, 84, 24); g.fill(); g.fillRect(0, 50, 640, 34);
    g.fillStyle = '#fff'; g.font = "bold 36px 'Baloo 2', system-ui"; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(a.title || 'ID CARD').toUpperCase(), 320, 44);
    g.fillStyle = '#f1f5f9'; g.fillRect(28, 108, 190, 236);
    if (a.photo != null && photos.get(a.photo)) {
      const p = photos.get(a.photo).canvas;
      const s = Math.max(190 / p.width, 236 / p.height);
      g.save(); g.beginPath(); g.rect(28, 108, 190, 236); g.clip();
      g.drawImage(p, 28 + (190 - p.width * s) / 2, 108 + (236 - p.height * s) / 2, p.width * s, p.height * s);
      g.restore();
    } else { g.font = '90px system-ui'; g.fillStyle = '#94a3b8'; g.fillText('🙂', 123, 226); }
    g.strokeStyle = col; g.lineWidth = 4; g.strokeRect(28, 108, 190, 236);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#64748b'; g.font = "bold 18px 'Baloo 2', system-ui";
    g.fillText('NAME', 248, 134); g.fillText('NUMBER', 248, 218);
    g.fillStyle = '#0f172a'; g.font = "bold 34px 'Baloo 2', system-ui"; g.fillText(String(a.name || ''), 248, 172, 370);
    g.font = 'bold 52px "Courier New", monospace'; g.fillText(String(a.number || ''), 248, 270, 370);
    g.fillStyle = '#334155'; g.font = "20px 'Baloo 2', system-ui";
    if (a.line1) g.fillText(String(a.line1), 248, 308, 370);
    if (a.line2) g.fillText(String(a.line2), 248, 336, 370);
    g.fillStyle = col; g.fillRect(0, 368, 640, 32);
    g.fillStyle = '#fff'; g.font = "15px 'Baloo 2', system-ui"; g.textAlign = 'center';
    g.fillText('AI Vision Pro 8 • Sample card for learning only', 320, 389);
    return addPhoto(c, false);
  }

  // ------------------------------------------------------------ face AI (face-api.js)
  const face = { api: null, loaded: {}, store: null };
  const FACE_KEY = 'aiv8_faces_v1';
  function faceStore() {
    if (!face.store) { try { face.store = JSON.parse(localStorage.getItem(FACE_KEY) || '{}'); } catch (_) { face.store = {}; } }
    return face.store;
  }
  function saveFaceStore() { try { localStorage.setItem(FACE_KEY, JSON.stringify(faceStore())); } catch (_) {} }

  async function faceApi(full) {
    if (!face.api) {
      await withBusy('🧠 Loading the Face AI… (first time only)', async () => {
        await loadScript(CFG.faceapi);
        face.api = window.faceapi;
        if (!face.api) throw new Error('The face AI did not load. Check the internet connection.');
        try { await face.api.tf.setBackend('webgl'); } catch (_) { await face.api.tf.setBackend('cpu'); }
        await face.api.tf.ready();
      });
    }
    const f = face.api, need = full ? ['ssd', 'lm', 'rec', 'age', 'exp'] : ['tiny'];
    const todo = need.filter((n) => !face.loaded[n]);
    if (todo.length) {
      await withBusy(full ? '🧠 Loading face recognition, age & emotion brains…' : '🧠 Loading face finder…', async () => {
        const nets = { tiny: f.nets.tinyFaceDetector, ssd: f.nets.ssdMobilenetv1, lm: f.nets.faceLandmark68Net, rec: f.nets.faceRecognitionNet, age: f.nets.ageGenderNet, exp: f.nets.faceExpressionNet };
        try { await Promise.all(todo.map((n) => nets[n].loadFromUri(CFG.faceModels))); }
        catch (e) { console.error(e); throw new Error('Could not download the face AI models. Check the internet connection and press Run again.'); }
        todo.forEach((n) => (face.loaded[n] = true));
      });
    }
    return f;
  }

  function ageGroup(a) {
    if (a < 8) return '0-7';
    if (a < 13) return '8-12';
    if (a < 20) return '13-19';
    if (a < 31) return '20-30';
    if (a < 46) return '31-45';
    if (a < 61) return '46-60';
    return '60+';
  }
  function euclid(a, b) { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return Math.sqrt(s); }
  const simFromDist = (d) => Math.round(clamp((0.7 - d) / 0.4, 0, 1) * 100);
  function whoIs(desc) {
    const store = faceStore(); let best = null, bestD = 9;
    for (const name in store) for (const v of store[name]) { const d = euclid(desc, v); if (d < bestD) { bestD = d; best = name; } }
    if (best && bestD < 0.5) return { name: best, match: simFromDist(bestD) };
    return { name: 'Unknown', match: best ? simFromDist(bestD) : 0 };
  }

  async function detectFaces(photoId, mode) {
    const full = mode === 'full';
    const f = await faceApi(full);
    const src = await source(photoId);
    const opt = full ? new f.SsdMobilenetv1Options({ minConfidence: 0.45 }) : new f.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });
    if (!full) {
      const dets = await f.detectAllFaces(src.canvas, opt);
      return dets.map((d) => Object.assign(mapBox(src, d.box.x, d.box.y, d.box.width, d.box.height), { score: d.score }));
    }
    const res = await f.detectAllFaces(src.canvas, opt).withFaceLandmarks().withFaceExpressions().withAgeAndGender().withFaceDescriptors();
    return res.map((r) => {
      const b = r.detection.box;
      const out = Object.assign(mapBox(src, b.x, b.y, b.width, b.height), { score: r.detection.score });
      const who = whoIs(r.descriptor);
      out.name = who.name; out.match = who.match;
      out.age = Math.round(r.age); out.age_group = ageGroup(r.age);
      out.gender = r.gender; out.gender_sure = Math.round(r.genderProbability * 100);
      const ex = r.expressions, emotions = {};
      let top = 'neutral', topV = 0;
      for (const k of Object.keys(ex)) { if (typeof ex[k] !== 'number') continue; const v = Math.round(ex[k] * 100); emotions[k] = v; if (v > topV) { topV = v; top = k; } }
      out.emotion = top; out.emotions = emotions;
      const P = r.landmarks.positions.map((p) => [mapX(src, p.x), mapY(src, p.y)]);
      out.points = { jaw: P.slice(0, 17), left_brow: P.slice(17, 22), right_brow: P.slice(22, 27), nose: P.slice(27, 36), left_eye: P.slice(36, 42), right_eye: P.slice(42, 48), mouth: P.slice(48, 68) };
      return out;
    });
  }

  async function descriptorOf(canvas) {
    const f = await faceApi(true);
    const opt = new f.SsdMobilenetv1Options({ minConfidence: 0.4 });
    const all = await f.detectAllFaces(canvas, opt).withFaceLandmarks().withFaceDescriptors();
    if (!all.length) return null;
    all.sort((a, b) => b.detection.box.area - a.detection.box.area);
    return all[0].descriptor;
  }

  async function teachFace(name, count) {
    count = clamp(Number(count) || 5, 1, 20);
    await faceApi(true);
    await cameraStart();
    const got = [];
    const t0 = Date.now();
    stage.banner = { text: `Teaching the AI: ${name}\nLook at the camera 🙂`, color: 'purple' };
    for (const n of ['3', '2', '1']) { stage.big = n; tone(660, 0.1); await sleep(600); }
    stage.big = null;
    while (got.length < count && Date.now() - t0 < 40000) {
      checkStop();
      const d = await descriptorOf(await grabFrame());
      if (d) { got.push(Array.from(d)); tone(990, 0.06); stage.banner = { text: `📸 ${name}: ${got.length} / ${count}  (move your head a little)`, color: 'purple' }; await sleep(350); }
      else { stage.banner = { text: `I can't see a face… come closer 👀`, color: 'orange' }; await sleep(150); }
    }
    stage.banner = null;
    if (got.length) { const s = faceStore(); s[name] = (s[name] || []).concat(got).slice(-30); saveFaceStore(); }
    return { count: got.length };
  }

  async function compare(a, b) {
    const pa = getPhoto(a), pb = getPhoto(b);
    const da = await withBusy('🔍 Comparing faces…', () => descriptorOf(pa.canvas));
    const db = await withBusy('🔍 Comparing faces…', () => descriptorOf(pb.canvas));
    if (!da || !db) return -1;
    return simFromDist(euclid(da, db));
  }

  // ------------------------------------------------------------ MediaPipe (hands, pose, objects, classify, embed)
  const mp = { lib: null, files: null, tasks: {} };
  async function mpTask(kind) {
    if (mp.tasks[kind]) return mp.tasks[kind];
    const names = { gesture: '✋ hand', pose: '🤸 body', objects: '📦 object', classifier: '🔎 picture', embedder: '🎓 teachable' };
    return withBusy(`🧠 Loading the ${names[kind]} AI… (first time only)`, async () => {
      if (!mp.lib) {
        try {
          const lib = await import(/* webpackIgnore: true */ CFG.mediapipe);
          mp.files = await lib.FilesetResolver.forVisionTasks(CFG.mediapipeWasm);
          mp.lib = lib;
        } catch (e) { console.error(e); throw new Error('Could not load the MediaPipe AI. Check the internet connection and press Run again.'); }
      }
      const L = mp.lib, M = CFG.models;
      const make = async (delegate) => {
        const base = { baseOptions: { modelAssetPath: M[kind], delegate }, runningMode: 'IMAGE' };
        if (kind === 'gesture') return L.GestureRecognizer.createFromOptions(mp.files, Object.assign(base, { numHands: 6 }));
        if (kind === 'pose') return L.PoseLandmarker.createFromOptions(mp.files, Object.assign(base, { numPoses: 4 }));
        if (kind === 'objects') return L.ObjectDetector.createFromOptions(mp.files, Object.assign(base, { scoreThreshold: 0.4, maxResults: 12 }));
        if (kind === 'classifier') return L.ImageClassifier.createFromOptions(mp.files, Object.assign(base, { maxResults: 5 }));
        if (kind === 'embedder') return L.ImageEmbedder.createFromOptions(mp.files, Object.assign(base, { l2Normalize: true }));
      };
      let t;
      try { t = await make('GPU'); } catch (e) {
        try { t = await make('CPU'); } catch (e2) {
          console.error(e2);
          throw new Error(`Could not load the ${names[kind]} AI model. Check the internet connection and press Run again.`);
        }
      }
      mp.tasks[kind] = t;
      return t;
    });
  }

  async function hands(photoId) {
    const t = await mpTask('gesture');
    const src = await source(photoId);
    const r = t.recognize(src.canvas);
    const cw = src.canvas.width, ch = src.canvas.height;
    return (r.landmarks || []).map((lm, i) => {
      let side = (r.handedness[i] && r.handedness[i][0] && r.handedness[i][0].categoryName) || '?';
      if (!src.mirrored) side = side === 'Left' ? 'Right' : side === 'Right' ? 'Left' : side;
      const g = (r.gestures[i] && r.gestures[i][0]) || { categoryName: 'None', score: 0 };
      return { points: lm.map((p) => [mapX(src, p.x * cw), mapY(src, p.y * ch)]), side, gesture: g.categoryName || 'None', gesture_score: g.score || 0, score: 1 };
    });
  }
  async function bodies(photoId) {
    const t = await mpTask('pose');
    const src = await source(photoId);
    const r = t.detect(src.canvas);
    const cw = src.canvas.width, ch = src.canvas.height;
    let out = (r.landmarks || []).map((lm) => ({ points: lm.map((p) => [mapX(src, p.x * cw), mapY(src, p.y * ch), p.visibility == null ? 1 : p.visibility]) }));
    if (src.mirrored) {
      // body parts are the person's own left/right; on a mirrored (selfie) picture the model sees a flipped person
      out = out.map((b) => { const p = b.points.slice(); const swap = [[1, 4], [2, 5], [3, 6], [7, 8], [9, 10], [11, 12], [13, 14], [15, 16], [17, 18], [19, 20], [21, 22], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32]]; for (const [a, c] of swap) { const t2 = p[a]; p[a] = p[c]; p[c] = t2; } return { points: p }; });
    }
    if (r.close) r.close();
    return out;
  }
  async function objects(photoId) {
    const t = await mpTask('objects');
    const src = await source(photoId);
    const r = t.detect(src.canvas);
    return r.detections.map((d) => {
      const b = d.boundingBox, c = d.categories[0];
      return Object.assign(mapBox(src, b.originX, b.originY, b.width, b.height), { name: c.categoryName, score: c.score });
    });
  }
  async function classify(photoId) {
    const t = await mpTask('classifier');
    const src = await source(photoId);
    const r = t.classify(src.canvas);
    const cats = (r.classifications[0] && r.classifications[0].categories) || [];
    const top = cats.map((c) => [c.displayName || c.categoryName, c.score * 100]);
    return top.length ? { name: top[0][0], score: top[0][1], top } : { name: 'nothing', score: 0, top: [] };
  }
  const teach = { examples: [] };
  async function embedOf(canvas) {
    const t = await mpTask('embedder');
    const r = t.embed(canvas);
    return r.embeddings[0];
  }
  async function teachObject(label, count) {
    count = clamp(Number(count) || 15, 1, 60);
    await mpTask('embedder'); await cameraStart();
    stage.banner = { text: `Teaching: "${label}"\nHold it in front of the camera`, color: 'purple' };
    for (const n of ['3', '2', '1']) { stage.big = n; tone(660, 0.1); await sleep(600); }
    stage.big = null;
    let got = 0;
    while (got < count) {
      checkStop();
      const e = await embedOf(await grabFrame());
      teach.examples.push({ label, e }); got++;
      tone(990, 0.04);
      stage.banner = { text: `📸 "${label}": ${got} / ${count}  (turn it slowly)`, color: 'purple' };
      await sleep(180);
    }
    stage.banner = null;
    return { count: got };
  }
  async function guessObject(photoId) {
    if (!teach.examples.length) throw new Error('Teach me first! Use teach_object("name") before guess_object().');
    const src = await source(photoId);
    const e = await embedOf(src.canvas);
    const sims = teach.examples.map((x) => ({ label: x.label, s: mp.lib.ImageEmbedder.cosineSimilarity(e, x.e) })).sort((a, b) => b.s - a.s);
    const k = sims.slice(0, 5), votes = {};
    k.forEach((x) => (votes[x.label] = (votes[x.label] || 0) + x.s));
    const total = Object.values(votes).reduce((a, b) => a + b, 0) || 1;
    const top = Object.entries(votes).map(([l, v]) => [l, (v / total) * 100]).sort((a, b) => b[1] - a[1]);
    return { name: top[0][0], score: top[0][1], top };
  }

  // ------------------------------------------------------------ OCR + QR
  let ocrWorker = null;
  async function ocr(photoId) {
    const src = await source(photoId);
    let c = src.mirrored ? flipped(src.canvas) : src.canvas;
    const s = Math.max(1, Math.min(3, 1600 / Math.max(c.width, c.height)));
    const big = makeCanvas(c.width * s, c.height * s), g = ctx2d(big);
    g.filter = 'grayscale(1) contrast(1.4)'; g.drawImage(c, 0, 0, big.width, big.height);
    return withBusy('📖 Reading the text…', async () => {
      if (!ocrWorker) {
        try {
          await loadScript(CFG.tesseract);
          ocrWorker = await window.Tesseract.createWorker('eng', 1, { workerPath: CFG.tesseractWorker, corePath: CFG.tesseractCore, langPath: CFG.tesseractLang, errorHandler: (e) => console.error(e) });
        } catch (e) { console.error(e); ocrWorker = null; throw new Error('Could not load the text-reading AI. Check the internet connection.'); }
      }
      const r = await ocrWorker.recognize(big);
      return (r.data.text || '').trim();
    });
  }
  async function qr(photoId) {
    const src = await source(photoId);
    const c = src.mirrored ? flipped(src.canvas) : src.canvas;
    if (!window.jsQR) await withBusy('🔳 Loading QR reader…', () => loadScript(CFG.jsqr));
    const d = ctx2d(c).getImageData(0, 0, c.width, c.height);
    const r = window.jsQR(d.data, d.width, d.height);
    return r ? r.data : '';
  }

  // ------------------------------------------------------------ voice + sound
  let audio = null;
  function tone(freq, secs) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = clamp(Number(freq) || 880, 50, 4000); o.type = 'sine';
      g.gain.setValueAtTime(0.2, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + clamp(Number(secs) || 0.15, 0.03, 5));
      o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + clamp(Number(secs) || 0.15, 0.03, 5));
    } catch (_) {}
  }
  function say(a) {
    return new Promise((resolve) => {
      if (!window.speechSynthesis) { resolve(null); return; }
      const u = new SpeechSynthesisUtterance(String(a.text));
      u.lang = a.lang || 'en-IN'; u.rate = clamp(Number(a.rate) || 1, 0.3, 2);
      const voices = speechSynthesis.getVoices();
      const v = voices.find((x) => x.lang === u.lang) || voices.find((x) => x.lang && x.lang.startsWith(u.lang.slice(0, 2)));
      if (v) u.voice = v;
      if (a.wait) { u.onend = () => resolve(null); u.onerror = () => resolve(null); setTimeout(() => resolve(null), 30000); }
      speechSynthesis.speak(u);
      if (!a.wait) resolve(null);
    });
  }
  function listen(a) {
    return new Promise((resolve) => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { stage.banner = { text: 'Voice listening needs Chrome or Edge 🎤', color: 'orange' }; resolve(''); return; }
      const rec = new SR();
      rec.lang = a.lang || 'en-IN'; rec.interimResults = false; rec.maxAlternatives = 1;
      let done = false, heard = '';
      const prevBanner = stage.banner;
      stage.banner = { text: '🎤 Listening… speak now!', color: 'pink' };
      const finish = () => { if (done) return; done = true; stage.banner = prevBanner; try { rec.stop(); } catch (_) {} resolve(heard); };
      rec.onresult = (e) => { heard = e.results[0][0].transcript; finish(); };
      rec.onerror = (e) => { if (e.error === 'not-allowed') stage.banner = { text: 'Microphone is blocked. Allow it in the address bar 🎤', color: 'red' }; finish(); };
      rec.onend = finish;
      pendingAbort = finish;
      try { rec.start(); } catch (_) { finish(); }
      setTimeout(finish, clamp(Number(a.seconds) || 6, 1, 30) * 1000);
    });
  }

  // ------------------------------------------------------------ stage UI: buttons, modals
  const ui = { pressed: null, waiter: null };
  function setButtons(labels) {
    const box = $('#stageButtons'); box.innerHTML = '';
    (labels || []).forEach((l, i) => {
      const b = document.createElement('button');
      b.className = 'stage-btn c' + (i % 6); b.textContent = l;
      b.onclick = () => { ui.pressed = l; tone(700, 0.05); if (ui.waiter) { const w = ui.waiter; ui.waiter = null; w(l); } };
      box.appendChild(b);
    });
  }
  function waitClick(labels) {
    if (labels && labels.length) setButtons(labels);
    ui.pressed = null;
    return new Promise((res) => { ui.waiter = res; pendingAbort = () => res(null); });
  }

  function modal(html, onReady) {
    return new Promise((resolve) => {
      const m = $('#aivModal');
      m.querySelector('.modal-body').innerHTML = html;
      m.classList.add('open');
      const close = (v) => { m.classList.remove('open'); pendingAbort = null; resolve(v); };
      pendingAbort = () => close(null);
      onReady(m, close);
    });
  }
  function askInput(prompt) {
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    return modal(`<div class="ask-q">💬 ${esc(prompt || 'Type your answer:')}</div>
      <input class="ask-in" type="text" autocomplete="off" maxlength="500">
      <div class="modal-actions"><button class="btn primary ask-ok">OK ✔</button></div>`, (m, close) => {
      const inp = m.querySelector('.ask-in');
      setTimeout(() => inp.focus(), 50);
      const ok = () => close(inp.value);
      m.querySelector('.ask-ok').onclick = ok;
      inp.onkeydown = (e) => { if (e.key === 'Enter') ok(); };
    });
  }
  function uploadPhoto(message) {
    return modal(`<div class="ask-q">🖼️ ${String(message || 'Choose a photo').replace(/</g, '&lt;')}</div>
      <label class="btn primary file-pick">📂 Choose photo<input type="file" accept="image/*" hidden></label>
      <div class="modal-actions"><button class="btn ghost up-cancel">Cancel</button></div>`, (m, close) => {
      const inp = m.querySelector('input');
      m.querySelector('.up-cancel').onclick = () => close(null);
      inp.onchange = () => {
        const f = inp.files[0]; if (!f) return;
        const img = new Image();
        img.onload = () => { const c = makeCanvas(img.width, img.height); c.getContext('2d').drawImage(img, 0, 0); URL.revokeObjectURL(img.src); close(addPhoto(copyCanvas(c, 1600), false)); };
        img.onerror = () => close(null);
        img.src = URL.createObjectURL(f);
      };
    }).then((r) => { if (!r) throw new Error('No photo was chosen.'); return r; });
  }

  async function countdownN(n) {
    for (let i = clamp(Number(n) || 3, 1, 10); i > 0; i--) { checkStop(); stage.big = String(i); tone(660, 0.1); await sleep(800); }
    stage.big = null; tone(1200, 0.2);
  }

  // ------------------------------------------------------------ sheets (tables)
  const SHEET_KEY = 'aiv8_sheets_v1';
  let sheets = {};
  try { sheets = JSON.parse(localStorage.getItem(SHEET_KEY) || '{}'); } catch (_) { sheets = {}; }
  function saveSheets() { try { localStorage.setItem(SHEET_KEY, JSON.stringify(sheets)); } catch (_) {} document.dispatchEvent(new CustomEvent('aiv-sheets')); }
  const pad = (n) => String(n).padStart(2, '0');
  const todayStr = () => { const d = new Date(); return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`; };
  const timeStr = () => new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).toUpperCase();
  function sheet(name) { if (!sheets[name]) throw new Error(`No sheet called "${name}". Make it with Sheet("${name}")`); return sheets[name]; }
  function sheetInit(a) {
    if (!sheets[a.name] || a.fresh) sheets[a.name] = { columns: [], rows: [], addTime: a.add_time !== false };
    const s = sheets[a.name];
    for (const c of a.columns || []) if (!s.columns.includes(c)) s.columns.push(c);
    s.addTime = a.add_time !== false;
    saveSheets();
  }
  function sheetAdd(a) {
    const s = sheet(a.name), row = {};
    (a.values || []).forEach((v, i) => { const col = s.columns[i] || `Column ${i + 1}`; row[col] = v; });
    Object.assign(row, a.named || {});
    if (s.addTime) { row.Date = row.Date || todayStr(); row.Time = row.Time || timeStr(); }
    for (const k of Object.keys(row)) if (!s.columns.includes(k)) s.columns.push(k);
    s.rows.push(row);
    if (s.rows.length > 5000) s.rows.shift();
    saveSheets();
    document.dispatchEvent(new CustomEvent('aiv-sheet-row', { detail: a.name }));
    return s.rows.length;
  }
  function sheetHas(a) {
    const s = sheet(a.name), t = todayStr(), v = String(a.value).toLowerCase();
    return s.rows.some((r) => (!a.today_only || r.Date === t) && (a.column ? String(r[a.column] || '').toLowerCase() === v : Object.values(r).some((x) => String(x).toLowerCase() === v)));
  }
  function csvOf(s) {
    const q = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    return [s.columns.map(q).join(',')].concat(s.rows.map((r) => s.columns.map((c) => q(r[c])).join(','))).join('\r\n');
  }
  function downloadSheet(name) {
    const blob = new Blob(['﻿' + csvOf(sheet(name))], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `${name}_${todayStr()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // ------------------------------------------------------------ bridge (Python worker <-> engine)
  let stopFlag = false, pendingAbort = null;
  function checkStop() { if (stopFlag) throw { __stop: true }; }

  function present(ops) {
    if (!Array.isArray(ops)) return;
    const keep = [];
    const pg = stage.paint.getContext('2d');
    for (const o of ops) {
      if (o.t === 'paint') { pg.fillStyle = colorOf(o.color); pg.beginPath(); pg.arc(o.x, o.y, Math.max(1, o.r || 8), 0, Math.PI * 2); pg.fill(); }
      else if (o.t === 'clear_paint') pg.clearRect(0, 0, W, H);
      else keep.push(o);
    }
    stage.ops = keep.slice(0, 3000);
  }

  const handlers = {
    present: () => null,
    camera_start: () => cameraStart(),
    camera_stop: () => { cameraStop(); return null; },
    camera_show: async () => { await cameraStart(); stage.bg = 'camera'; return null; },
    camera_is_on: () => cam.ready,
    snap: async () => { const c = await grabFrame(); return addPhoto(copyCanvas(c), true); },
    upload_photo: (a) => uploadPhoto(a.message),
    photo_op: (a) => photoOp(a.id, a.op, a.args || {}),
    photo_show: (a) => { getPhoto(a.id); stage.bg = 'photo'; stage.bgPhoto = a.id; return null; },
    photo_save: (a) => { savePng(getPhoto(a.id).canvas, a.name); return null; },
    photo_pixels: (a) => photoPixels(a.id, a.size),
    photo_color_at: (a) => photoColorAt(a.id, a.x, a.y),
    make_card: (a) => makeCard(a),
    faces: (a) => detectFaces(a.photo, a.mode),
    teach_face: (a) => teachFace(a.name, a.count),
    teach_face_photo: async (a) => { const d = await withBusy('🎓 Learning the face…', () => descriptorOf(getPhoto(a.photo).canvas)); if (!d) return false; const s = faceStore(); s[a.name] = (s[a.name] || []).concat([Array.from(d)]).slice(-30); saveFaceStore(); return true; },
    known_faces: () => { const s = faceStore(), o = {}; for (const k in s) o[k] = s[k].length; return o; },
    forget_faces: (a) => { const s = faceStore(); if (a.name) delete s[a.name]; else for (const k in s) delete s[k]; saveFaceStore(); return null; },
    compare: (a) => compare(a.a, a.b),
    hands: (a) => hands(a.photo),
    bodies: (a) => bodies(a.photo),
    objects: (a) => objects(a.photo),
    classify: (a) => classify(a.photo),
    teach_object: (a) => teachObject(a.label, a.count),
    guess_object: (a) => guessObject(a.photo),
    taught_objects: () => { const o = {}; teach.examples.forEach((x) => (o[x.label] = (o[x.label] || 0) + 1)); return o; },
    forget_objects: () => { teach.examples = []; return null; },
    ocr: (a) => ocr(a.photo),
    qr: (a) => qr(a.photo),
    say: (a) => say(a),
    listen: (a) => listen(a),
    beep: (a) => { tone(a.freq, a.secs); return null; },
    input: (a) => askInput(a.prompt),
    show: (a) => { stage.banner = a.text ? { text: a.text, color: a.color } : null; return null; },
    buttons: (a) => { setButtons(a.labels); return null; },
    pressed: () => { const p = ui.pressed; ui.pressed = null; return p; },
    wait_click: (a) => waitClick(a.labels),
    countdown: (a) => countdownN(a.n),
    last_key: () => { const k = stage.lastKey; stage.lastKey = null; return k; },
    last_click: () => { const k = stage.lastClick; stage.lastClick = null; return k; },
    now: () => timeStr(),
    today: () => todayStr(),
    sheet_init: (a) => { sheetInit(a); return null; },
    sheet_add: (a) => sheetAdd(a),
    sheet_has: (a) => sheetHas(a),
    sheet_rows: (a) => sheet(a.name).rows,
    sheet_clear: (a) => { sheet(a.name).rows = []; saveSheets(); return null; },
    sheet_show: (a) => { document.dispatchEvent(new CustomEvent('aiv-sheet-show', { detail: a.name })); return null; },
    sheet_download: (a) => { downloadSheet(a.name); return null; },
  };

  const bridge = { sab: null, ctrl: null, data: null, enc: new TextEncoder(), token: 0 };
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
  async function handleCall(fn, argsJson) {
    const token = bridge.token;
    if (stopFlag) { reply(token, { __stop__: true }); return; }
    let args = {};
    try { args = JSON.parse(argsJson || '{}') || {}; } catch (_) {}
    if (args._ops) { present(args._ops); delete args._ops; }
    const h = handlers[fn];
    if (!h) { reply(token, { __error__: 'Unknown command: ' + fn }); return; }
    try {
      const r = await h(args);
      reply(token, stopFlag ? { __stop__: true } : r);
    } catch (e) {
      if (e && e.__stop) reply(token, { __stop__: true });
      else { console.error(e); reply(token, { __error__: String((e && e.message) || e) }); }
    }
  }

  window.AIVEngine = {
    W, H, stage, cam, photos,
    init() { initStage(); },
    attach(sab) { bridge.sab = sab; bridge.ctrl = new Int32Array(sab, 0, 2); bridge.data = new Uint8Array(sab, 8); },
    handleCall,
    resetForRun() {
      stopFlag = false; pendingAbort = null; bridge.token = 0;
      stage.ops = []; stage.banner = null; stage.big = null; stage.busy = null;
      stage.paint.getContext('2d').clearRect(0, 0, W, H);
      ui.pressed = null; ui.waiter = null; setButtons([]);
      if (stage.bg === 'photo') stage.bg = cam.ready ? 'camera' : 'none';
      if (window.speechSynthesis) speechSynthesis.cancel();
    },
    stop() {
      stopFlag = true;
      stage.big = null; stage.busy = null;
      if (pendingAbort) { try { pendingAbort(); } catch (_) {} pendingAbort = null; }
      $('#aivModal').classList.remove('open');
      if (window.speechSynthesis) speechSynthesis.cancel();
      reply(bridge.token, { __stop__: true });
    },
    runEnded() { stopFlag = false; },
    cameraStart, cameraStop,
    snapshotStage() { savePng(stage.canvas, 'stage_' + todayStr()); },
    sheets: () => sheets, csvOf, downloadSheet,
    clearSheet(name) { if (sheets[name]) { sheets[name].rows = []; saveSheets(); } },
    deleteSheet(name) { delete sheets[name]; saveSheets(); },
    knownFaces: () => faceStore(),
    forgetFaces() { face.store = {}; saveFaceStore(); },
    exportData() { return { faces: faceStore(), sheets }; },
    importData(d) {
      const s = faceStore();
      for (const k in (d.faces || {})) if (Array.isArray(d.faces[k])) s[k] = d.faces[k].filter((v) => Array.isArray(v) && v.length === 128).slice(-30);
      saveFaceStore();
      for (const k in (d.sheets || {})) { const sh = d.sheets[k]; if (sh && Array.isArray(sh.rows) && Array.isArray(sh.columns)) sheets[k] = sh; }
      saveSheets();
    },
  };
})();

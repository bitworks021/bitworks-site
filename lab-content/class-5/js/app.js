/* AI Vision Code IDE (browser edition) - the IDE page.
 * Same IDE as the desktop version, but Python runs in a Web Worker (js/pyworker.js)
 * and the camera + face AI run in this page (js/engine.js). Work is kept in
 * localStorage under "aiv5_" keys, which the BITworks lab bridge syncs to the
 * student's account (except "aiv5_faces": face photos never leave this computer).
 */
(() => {
  "use strict";
  const E = window.AIVEngine, CFG = window.AIV_CONFIG;
  function bootError(html) {
    let box = document.querySelector(".boot-error");
    if (!box) { box = document.createElement("div"); box.className = "boot-error"; document.body.appendChild(box); }
    box.innerHTML = html + '<br><button class="btn ghost small" onclick="location.reload()">↻ Reload page</button>';
  }
  window.addEventListener("error", ev => bootError("⚠️ Something went wrong in the IDE page: <code>" + (ev.message || "error") + "</code><br>Press <b>Ctrl+Shift+R</b> to reload."));
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const store = {
    get(k, d) { try { const v = localStorage.getItem("aiv5_" + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem("aiv5_" + k, JSON.stringify(v)); return true; } catch { return false; } },
    del(k) { try { localStorage.removeItem("aiv5_" + k); } catch { /* storage off */ } },
  };

  // ---------- state ----------
  let EXPS = [], LEVELS = [], REF = [], current = null, mode = "exp", programName = null;
  const done = new Set(store.get("done", []));
  let running = false, lineBuf = "", runStart = 0, hadError = false, runTimer = null;
  let errMark = null, audioCtx = null;
  let needFilter = "all";

  // ---------- editor ----------
  const editor = CodeMirror.fromTextArea($("#code"), {
    mode: "python", theme: store.get("theme", "vision"), lineNumbers: true, indentUnit: 4, tabSize: 4,
    indentWithTabs: false, matchBrackets: true, autoCloseBrackets: true, styleActiveLine: true,
    extraKeys: {
      "Ctrl-Enter": run, "Cmd-Enter": run, "Ctrl-S": save, "Cmd-S": save, "Esc": stop,
      "Ctrl-Space": "autocomplete",
      Tab: cm => cm.somethingSelected() ? cm.indentSelection("add") : cm.replaceSelection("    ", "end"),
      "Shift-Tab": cm => cm.indentSelection("subtract"),
    },
  });
  let fontSize = store.get("font", 15);
  const applyFont = () => { $(".editor-wrap .CodeMirror").style.fontSize = fontSize + "px"; editor.refresh(); };
  applyFont();

  const PY_WORDS = ["print", "input", "range", "len", "int", "str", "float", "list", "dict", "set", "round", "enumerate",
    "sorted", "max", "min", "sum", "abs", "for", "while", "if", "elif", "else", "def", "return", "import", "from",
    "True", "False", "None", "and", "or", "not", "in", "break", "continue", "random", "time"];
  CodeMirror.registerHelper("hint", "aiv", cm => {
    const cur = cm.getCursor(), line = cm.getLine(cur.line);
    let s = cur.ch; while (s && /[\w.]/.test(line[s - 1])) s--;
    const word = line.slice(s, cur.ch).toLowerCase();
    const names = REF.flatMap(g => g.items.map(i => ({ text: i.name, displayText: i.signature })))
      .concat(PY_WORDS.map(w => ({ text: w, displayText: w })));
    const list = names.filter(n => n.text.toLowerCase().startsWith(word));
    return { list: list.length ? list : names, from: CodeMirror.Pos(cur.line, s), to: CodeMirror.Pos(cur.line, cur.ch) };
  });
  editor.setOption("hintOptions", { hint: CodeMirror.hint.aiv, completeSingle: false });
  editor.on("inputRead", (cm, ch) => { if (/^[a-z_]$/i.test(ch.text[0]) && ch.origin === "+input") {
    const cur = cm.getCursor(), tok = cm.getTokenAt(cur);
    if (tok.string.length >= 3 && tok.type !== "string" && tok.type !== "comment") cm.showHint();
  } });
  editor.on("change", () => {
    clearErr();
    if (mode === "exp" && current) {
      // keep a draft only when the code was really edited, so updated
      // experiment code from the server still shows up for unedited ones
      const v = editor.getValue();
      if (v === current.code) store.del("draft:" + current.id);
      else store.set("draft:" + current.id, v);
    }
    if (mode === "blank") store.set("draft:blank", editor.getValue());
  });

  // ---------- Code / Output tabs ----------
  function showPane(name) {
    $$(".ptab").forEach(t => t.classList.toggle("on", t.dataset.pane === name));
    $$(".pane").forEach(p => p.classList.toggle("on", p.dataset.pane === name));
    if (name === "code") setTimeout(() => { editor.refresh(); editor.focus(); }, 10);
    if (name === "output" && !$("#stdin").disabled) setTimeout(() => $("#stdin").focus(), 10);
  }
  $$(".ptab").forEach(t => t.addEventListener("click", () => showPane(t.dataset.pane)));
  $("#btnFix").addEventListener("click", () => {
    showPane("code");
    if (errMark !== null) setTimeout(() => { editor.setCursor({ line: errMark, ch: 0 }); editor.scrollIntoView({ line: errMark, ch: 0 }, 80); }, 30);
  });

  // ---------- helpers ----------
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), 2600); }
  const levelOf = e => LEVELS.find(l => l.id === e.level);
  const needIcon = n => ({ console: "🖥️", screen: "🖼️", camera: "📷" }[n] || "");

  // ---------- sidebar ----------
  function renderSidebar() {
    const q = $("#search").value.trim().toLowerCase();
    const closed = store.get("closed", []);
    $("#levels").innerHTML = LEVELS.map(l => {
      const items = EXPS.filter(e => e.level === l.id &&
        (needFilter === "all" || e.needs === needFilter) &&
        (!q || (e.title + " " + e.objective + " " + e.learn.join(" ") + " " + e.id).toLowerCase().includes(q)));
      if (!items.length) return "";
      const all = EXPS.filter(e => e.level === l.id), nDone = all.filter(e => done.has(e.id)).length;
      const isClosed = closed.includes(l.id) && !q;
      return `<div class="level ${isClosed ? "closed" : ""}" data-level="${l.id}">
        <button class="level-head"><span class="level-icon" style="background:${l.color}">${l.icon}</span>
          <span class="level-meta"><div class="level-name">Level ${l.id} · ${l.name}</div>
          <div class="level-sub">${nDone} of ${all.length} done</div>
          <div class="level-bar"><i style="width:${nDone / all.length * 100}%;background:${l.color}"></i></div></span>
          <span class="caret">▼</span></button>
        <ul class="exp-list">${items.map(e => `<li class="exp-item ${done.has(e.id) ? "done" : ""} ${current && mode === "exp" && current.id === e.id ? "active" : ""}" data-id="${e.id}" title="${esc(e.objective)}">
          <span class="exp-n">${done.has(e.id) ? "✓" : e.id}</span><span class="exp-t">${esc(e.title)}</span><span class="exp-need">${needIcon(e.needs)}</span></li>`).join("")}</ul></div>`;
    }).join("") || `<div class="empty">No experiments match “${esc(q)}”.</div>`;
    const n = done.size;
    $("#progFill").style.width = (n / EXPS.length * 100) + "%";
    $("#progText").textContent = `${n} / ${EXPS.length} done`;
  }
  $("#levels").addEventListener("click", ev => {
    const item = ev.target.closest(".exp-item");
    if (item) { openExp(+item.dataset.id); closeDrawers(); return; }
    const head = ev.target.closest(".level-head");
    if (head) {
      const lv = +head.parentElement.dataset.level, closed = store.get("closed", []);
      store.set("closed", closed.includes(lv) ? closed.filter(x => x !== lv) : [...closed, lv]);
      head.parentElement.classList.toggle("closed");
    }
  });
  $("#search").addEventListener("input", renderSidebar);
  $("#needFilter").addEventListener("click", ev => {
    const b = ev.target.closest(".chip"); if (!b) return;
    needFilter = b.dataset.need; $$("#needFilter .chip").forEach(c => c.classList.toggle("on", c === b)); renderSidebar();
  });

  // ---------- lesson ----------
  function pipelineFor(e) {
    let steps;
    if (e.needs === "console") steps = [["Your code"], ["Python runs it line by line"], ["Console"]];
    else if (e.needs === "screen") steps = [["Your code"], ["Picture maths (pixels)"], ["show()"], ["AI Vision Screen"]];
    else if (e.level < 4) steps = [["📷 Camera"], ["Frame (picture)"], ["Vision tools"], ["Draw results"], ["show()"]];
    else steps = [["📷 Camera"], ["Frame"], ["🧠 AI model", true], ["Result (faces, names, moods)"], ["Draw & alert"], ["show()"]];
    return steps.map(([t, ai]) => `<span class="pipe ${ai ? "ai" : ""}">${t}</span>`).join('<span class="pipe-arrow">→</span>');
  }
  function showLesson(e) {
    const l = levelOf(e);
    document.documentElement.style.setProperty("--lvl", l.color);
    $("#lesson").hidden = false;
    $("#lvlBadge").textContent = `Level ${l.id} · ${l.name}`;
    $("#expNum").textContent = "#" + e.id;
    $("#expTitle").textContent = e.title;
    $("#expStars").textContent = "★".repeat(e.stars) + "☆".repeat(5 - e.stars);
    $("#expStars").title = `Difficulty ${e.stars} of 5`;
    $("#projTag").hidden = !e.project; $("#projTag").textContent = e.project ? "🏆 " + e.project : "";
    $("#expObjective").textContent = e.objective;
    $("#expLearn").innerHTML = e.learn.map(x => `<span class="concept">${esc(x)}</span>`).join(" ");
    $("#expHow").textContent = e.how;
    $("#pipeline").innerHTML = pipelineFor(e);
    $("#expHints").innerHTML = e.hints.map(h => `<li>${esc(h)}</li>`).join("") || "<li>You can do it! 💪</li>";
    $("#expChallenge").textContent = e.challenge || "Change the code and make it your own!";
    selectTab("learn");
  }
  function selectTab(name) {
    $$(".tab").forEach(t => t.classList.toggle("on", t.dataset.tab === name));
    $$(".tab-panel").forEach(p => p.classList.toggle("on", p.dataset.panel === name));
  }
  $$(".tab").forEach(t => t.addEventListener("click", () => selectTab(t.dataset.tab)));
  $("#btnCollapse").addEventListener("click", () => { $("#lesson").classList.toggle("collapsed"); setTimeout(() => editor.refresh(), 50); });

  function openExp(id) {
    const e = EXPS.find(x => x.id === id); if (!e) return;
    current = e; mode = "exp"; programName = null;
    $("#paneOutput").classList.toggle("console-mode", e.needs === "console");
    store.set("last", id);
    showLesson(e);
    let draft = store.get("draft:" + id, null);
    // a draft that is just an old, unedited version of the code -> use the new code
    if (draft !== null && (e.old_codes || []).includes(draft)) { store.del("draft:" + id); draft = null; }
    editor.setValue(draft === null ? e.code : draft);
    editor.clearHistory();
    $("#fileName").textContent = `experiment_${String(id).padStart(2, "0")}.py`;
    $("#btnReset").disabled = false;
    updateDoneBtn(); renderSidebar(); showPane("code");
    const act = $(".exp-item.active"); if (act) act.scrollIntoView({ block: "nearest" });
  }
  $("#btnPrev").addEventListener("click", () => current && openExp(Math.max(1, current.id - 1)));
  $("#btnNext").addEventListener("click", () => current && openExp(Math.min(EXPS.length, current.id + 1)));
  $("#btnBlank").addEventListener("click", () => {
    mode = "blank"; programName = null; renderSidebar();
    $("#paneOutput").classList.remove("console-mode");
    $("#lesson").hidden = true;
    editor.setValue(store.get("draft:blank", "from aivision import *\n\n# Write your own AI Vision program here!\n\n"));
    showPane("code"); editor.setCursor(editor.lineCount(), 0); editor.focus();
    $("#fileName").textContent = "my_program.py";
    updateDoneBtn();
  });
  $("#btnReset").addEventListener("click", () => {
    if (mode !== "exp" || !current) return;
    if (editor.getValue() !== current.code && !confirm("Get the original code back? Your changes will be lost.")) return;
    editor.setValue(current.code); toast("↺ Original code restored");
  });

  function updateDoneBtn() {
    const b = $("#btnDone");
    b.hidden = mode !== "exp";
    if (mode !== "exp") return;
    const d = done.has(current.id);
    b.classList.toggle("is-done", d);
    b.textContent = d ? "✅ Done!" : "☐ Mark as done";
  }
  function setDone(id, val = true) {
    val ? done.add(id) : done.delete(id);
    store.set("done", [...done]); updateDoneBtn(); renderSidebar();
  }
  $("#btnDone").addEventListener("click", () => setDone(current.id, !done.has(current.id)));

  // ---------- run / stop ----------
  function setStatus(kind, text) { const s = $("#status"); s.className = "status " + kind; $("b", s).textContent = text; }
  function setRunning(on) {
    running = on;
    $("#btnRun").classList.toggle("running", on);
    $("#btnRun").innerHTML = on ? "↻ Restart" : "▶ Run";
    $("#btnStop").disabled = !on;
    if (!on) $("#stdin").disabled = true;
  }
  function beepSound() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = "square"; o.frequency.value = 880; g.gain.value = 0.08;
      o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.18);
    } catch { /* no audio */ }
  }
  function speak(text) {
    if (!("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(text); u.rate = 0.95; u.pitch = 1.1;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  }
  function clearErr() { if (errMark !== null) { editor.removeLineClass(errMark, "background", "err-line"); errMark = null; } }

  function lineClass(l) {
    if (/^❌|^Traceback/.test(l)) return "c-err";
    if (/^💡/.test(l)) return "c-hint";
    if (/^(✅|🧠|📝|🏅|🎉)/.test(l)) return "c-ok";
    if (/^(📷|🔊|📸|💾|ℹ️|⚠️|🙂|⏹)/.test(l)) return "c-sys";
    return "";
  }
  function writeConsole(text, cls) {
    const out = $("#console");
    const atBottom = out.scrollHeight - out.scrollTop - out.clientHeight < 40;
    if (out.dataset.fresh === "1") { out.innerHTML = ""; out.dataset.fresh = "0"; }
    const span = document.createElement("span");
    if (cls) span.className = cls;
    span.textContent = text;
    out.appendChild(span);
    if (out.childNodes.length > 3000) for (let i = 0; i < 500; i++) out.removeChild(out.firstChild);
    if (atBottom) out.scrollTop = out.scrollHeight;
  }
  function handleMsg(tag, val) {
    if (tag === "BEEP") beepSound();
    else if (tag === "SAY") speak(val);
    else if (tag === "ERRLINE") {
      hadError = true; clearErr();
      const n = +val - 1; if (n >= 0 && n < editor.lineCount()) { errMark = n; editor.addLineClass(n, "background", "err-line"); editor.scrollIntoView({ line: n, ch: 0 }, 80); }
    } else if (tag === "CAMERA") {
      const note = $("#camNote");
      note.hidden = val !== "demo";
      note.textContent = "No webcam – showing DEMO pictures";
    }
  }
  function handleLine(line) {
    if (/^❌/.test(line)) hadError = true;
    writeConsole(line + "\n", lineClass(line));
  }
  function consume(text) {
    const pend = $("#console .pending"); if (pend) pend.remove();
    lineBuf += text;
    const parts = lineBuf.split("\n");
    lineBuf = parts.pop();
    parts.forEach(p => handleLine(p.replace(/\r/g, "")));
  }

  // ---------- Python worker ----------
  const py = { worker: null, ready: false, sab: null, intSab: null, intBuf: null, pixSab: null, lib: null, killT: null, info: {} };
  function bootMsg(text) { $("#bootMsg").textContent = text; }
  function bootDone() { $("#bootOverlay").hidden = true; }
  function startWorker() {
    py.ready = false;
    $("#btnRun").disabled = true;
    py.worker = new Worker("js/pyworker.js");
    py.sab = new SharedArrayBuffer(8 + 4 * 1024 * 1024);
    py.intSab = new SharedArrayBuffer(4); py.intBuf = new Int32Array(py.intSab);
    py.pixSab = py.pixSab || new SharedArrayBuffer(16 * 1024 * 1024);
    E.attach(py.sab, py.pixSab);
    py.worker.onmessage = ev => {
      const m = ev.data;
      if (m.type === "call") E.handleCall(m.fn, m.args);
      else if (m.type === "show") E.showFrame(m.w, m.h, m.px);
      else if (m.type === "out") consume(m.text);
      else if (m.type === "msg") handleMsg(m.tag, m.value);
      else if (m.type === "fs") vfs.apply(m.files, m.all);
      else if (m.type === "done") finish(m.result, m.seconds);
      else if (m.type === "boot") { bootMsg(m.text); $("#statusbar").textContent = m.text; }
      else if (m.type === "ready") {
        py.ready = true; REF = m.ref.groups; py.info = m;
        $("#btnRun").disabled = false;
        renderStatus(); bootDone();
      } else if (m.type === "fatal") {
        bootDone();
        writeConsole("❌ Python could not start: " + m.error + "\nCheck the internet connection and reload the page.\n", "c-err");
        $("#statusbar").textContent = "Python could not start";
        if (running) finish("error", 0);
      }
    };
    py.worker.onerror = ev => { bootDone(); writeConsole("❌ Python worker error: " + (ev.message || ev) + "\n", "c-err"); };
    py.worker.postMessage({ type: "init", sab: py.sab, intSab: py.intSab, pixSab: py.pixSab, pyodideURL: CFG.pyodide,
      libSource: py.lib, files: vfs.all(), base: new URL(".", location.href).href });
  }
  function renderStatus() {
    const s = py.info;
    $("#statusbar").innerHTML = `<span><b>AI Vision Code Lab</b></span><span>🐍 Python ${esc(s.python || "")} (in your browser)</span><span>👁️ OpenCV ${esc(s.opencv || "")}</span>` +
      `<span class="ok">✔ Face AI</span><span class="ok">✔ Face recognition</span><span class="ok">✔ Emotion AI</span>` +
      `<span style="margin-left:auto">${EXPS.length} experiments · ${LEVELS.length} levels</span>`;
  }

  let restartAfterStop = false;
  function finish(result, seconds) {
    clearInterval(runTimer); clearTimeout(py.killT);
    if (lineBuf) { handleLine(lineBuf); lineBuf = ""; }
    const pend = $("#console .pending"); if (pend) pend.remove();
    E.runEnded();
    setRunning(false);
    $("#inputForm").classList.remove("waiting");
    $("#runTime").textContent = `⏱ ${Math.round(seconds || 0)}s`;
    const stopped = result === "stopped";
    if (hadError || result === "error") {
      setStatus("error", "Error");
      $("#btnFix").hidden = false;
    } else {
      setStatus("done", stopped ? "Stopped" : "Finished");
      if (!stopped) writeConsole("\n✅ Program finished.\n", "c-ok");
      if (mode === "exp" && current && !done.has(current.id) && (!stopped || seconds >= 5)) {
        setDone(current.id); toast(`🎉 Experiment ${current.id} complete! Great work.`);
      }
    }
    // "Restart" while running = stop, then run again as soon as the old run has ended.
    if (restartAfterStop) { restartAfterStop = false; setTimeout(() => { if (py.ready) run(); else toast("⏳ Restarting Python…"); }, 60); }
  }
  function run() {
    if (!py.ready) { toast("⏳ Python is still starting – one moment…"); return; }
    if (running) { restartAfterStop = true; stop(); return; }
    try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch { /* */ }
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    clearErr(); hadError = false; lineBuf = "";
    const out = $("#console"); out.innerHTML = ""; out.dataset.fresh = "0";
    writeConsole(`▶ Running ${$("#fileName").textContent} …\n`, "c-dim");
    $("#camNote").hidden = true;
    $("#btnFix").hidden = true;
    showPane("output");
    setRunning(true); setStatus("running", "Running");
    runStart = Date.now();
    clearInterval(runTimer);
    runTimer = setInterval(() => { $("#runTime").textContent = `⏱ ${Math.round((Date.now() - runStart) / 1000)}s`; }, 500);
    E.resetForRun();
    py.worker.postMessage({ type: "run", code: editor.getValue() });
  }
  function stop() {
    if (!running) return;
    py.intBuf[0] = 2;            // KeyboardInterrupt inside Python
    E.stop();                    // answer any call Python is waiting for
    clearTimeout(py.killT);
    py.killT = setTimeout(() => {   // a program stuck in a long calculation: restart Python
      if (!running) return;
      py.worker.terminate();
      writeConsole("\n⏹ The program was stuck, so Python was restarted.\n", "c-sys");
      finish("stopped", (Date.now() - runStart) / 1000);
      startWorker();
    }, 2500);
  }
  $("#btnRun").addEventListener("click", run);
  $("#btnStop").addEventListener("click", () => { restartAfterStop = false; stop(); });
  $("#btnClear").addEventListener("click", () => { $("#console").innerHTML = ""; });

  // input(): the worker asks, the student types in the box under the console
  document.addEventListener("aiv-input", ev => {
    if (ev.detail) writeConsole(ev.detail, "pending");
    $("#inputForm").classList.add("waiting");
    $("#stdin").disabled = false;
    showPane("output");
    setTimeout(() => $("#stdin").focus(), 20);
  });
  $("#inputForm").addEventListener("submit", ev => {
    ev.preventDefault();
    if (!E.waitingForInput) return;
    const v = $("#stdin").value; $("#stdin").value = "";
    const pend = $("#console .pending"); if (pend) pend.classList.remove("pending");
    writeConsole(v + "\n", "c-in");
    $("#inputForm").classList.remove("waiting");
    $("#stdin").disabled = true;
    E.resolveInput(v);
  });
  document.addEventListener("keydown", ev => {
    if (ev.key === "Escape" && running) stop();
    if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter" && !editor.hasFocus()) { ev.preventDefault(); run(); }
    if ((ev.ctrlKey || ev.metaKey) && ev.key === "1") { ev.preventDefault(); showPane("code"); }
    if ((ev.ctrlKey || ev.metaKey) && ev.key === "2") { ev.preventDefault(); showPane("output"); }
  });

  // ---------- screen ----------
  $("#btnFull").addEventListener("click", () => { const b = $("#screenBox"); document.fullscreenElement ? document.exitFullscreen() : b.requestFullscreen(); });
  $("#btnSnap").addEventListener("click", () => {
    if (!E.shown) return toast("Run a program that shows a picture first");
    E.snapshot(blob => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `ai_vision_${Date.now()}.jpg`; a.click(); });
  });

  // ---------- save / download ----------
  function download() {
    const blob = new Blob([editor.getValue()], { type: "text/x-python" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = $("#fileName").textContent; a.click();
  }
  $("#btnDownload").addEventListener("click", download);
  function save() {
    openDrawer("programs");
    const n = $("#saveName");
    n.value = programName || (mode === "exp" && current ? current.title.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) : "my_program");
    n.focus(); n.select();
  }
  $("#btnSave").addEventListener("click", save);
  $("#saveForm").addEventListener("submit", ev => {
    ev.preventDefault();
    const name = ($("#saveName").value || "").replace(/[^a-zA-Z0-9 _-]/g, "").trim().replace(/ /g, "_").slice(0, 60) || "my_program";
    const progs = store.get("progs", {});
    progs[name] = { code: editor.getValue(), modified: Date.now() };
    if (!store.set("progs", progs)) { toast("⚠️ Storage is full – download your program with ⬇ .py instead"); return; }
    programName = name; toast(`💾 Saved as ${name}.py`); loadPrograms();
  });
  const fmtTime = t => new Date(t).toLocaleString(undefined, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  function loadPrograms() {
    const progs = Object.entries(store.get("progs", {})).sort((a, b) => b[1].modified - a[1].modified);
    $("#progList").innerHTML = progs.length ? progs.map(([name, p]) =>
      `<div class="prog" data-name="${esc(name)}">📄 <b>${esc(name)}.py</b><small>${fmtTime(p.modified)}</small></div>`).join("")
      : `<div class="empty">No saved programs yet.<br>Write some code and press Save!</div>`;
  }
  $("#progList").addEventListener("click", ev => {
    const p = ev.target.closest(".prog"); if (!p) return;
    const prog = store.get("progs", {})[p.dataset.name]; if (!prog) return;
    mode = "program"; programName = p.dataset.name; $("#lesson").hidden = true;
    $("#paneOutput").classList.remove("console-mode");
    editor.setValue(prog.code); $("#fileName").textContent = programName + ".py";
    updateDoneBtn(); renderSidebar(); closeDrawers(); showPane("code"); toast(`📂 Opened ${programName}.py`);
  });

  // ---------- files (photos, face datasets, CSV logs made by programs) ----------
  // Kept in localStorage so they survive a reload: "aiv5_files" is synced to the
  // student's account, "aiv5_faces" (the faces/ folder) never leaves this computer.
  const toB64 = u8 => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const fromB64 = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
  const LIMIT = 1600000;          // characters per storage key (browsers allow ~5 MB per site)
  const vfs = {
    mem: new Map(),               // path -> Uint8Array (everything, including what did not fit in storage)
    warned: false,
    load() {
      for (const key of ["files", "faces"]) {
        const m = store.get(key, {});
        for (const p of Object.keys(m)) { try { vfs.mem.set(p, fromB64(m[p])); } catch { /* broken entry */ } }
      }
    },
    all() { const o = {}; vfs.mem.forEach((v, k) => { o[k] = v; }); return o; },
    apply(files, all) {
      for (const [p, u8] of Object.entries(files || {})) vfs.mem.set(p, u8);
      if (all) for (const p of [...vfs.mem.keys()]) if (!all.includes(p)) vfs.mem.delete(p);
      vfs.save();
      if ($("#drawer-files").classList.contains("on")) loadFiles();
    },
    save() {
      const out = { files: {}, faces: {} }, size = { files: 0, faces: 0 };
      let skipped = 0;
      const entries = [...vfs.mem.entries()].sort((a, b) => a[1].length - b[1].length);   // small files first
      for (const [p, u8] of entries) {
        const key = p.startsWith("faces/") ? "faces" : "files", b = toB64(u8);
        if (size[key] + b.length > LIMIT) { skipped++; continue; }
        out[key][p] = b; size[key] += b.length;
      }
      const ok = store.set("files", out.files) && store.set("faces", out.faces);
      if ((skipped || !ok) && !vfs.warned) {
        vfs.warned = true;
        toast("⚠️ Storage is full: some photos are only kept until you close this page. Delete old files in 🗂️ Files.");
      }
    },
  };
  function loadFiles() {
    const icon = p => /\.(jpe?g|png)$/i.test(p) ? "🖼️" : /\.csv$/i.test(p) ? "📊" : "📄";
    const files = [...vfs.mem.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    $("#fileList").innerHTML = files.length ? files.map(([p, u8]) =>
      `<div class="file" data-path="${esc(p)}">${icon(p)} ${esc(p)}<small>${(u8.length / 1024).toFixed(1)} KB</small></div>`).join("")
      : `<div class="empty">No files yet. Photos, face datasets and CSV logs your programs make will appear here.</div>`;
    $("#fileView").innerHTML = "";
  }
  $("#btnRefreshFiles").addEventListener("click", loadFiles);
  $("#fileList").addEventListener("click", ev => {
    const f = ev.target.closest(".file"); if (!f) return;
    const p = f.dataset.path, u8 = vfs.mem.get(p); if (!u8) return;
    const type = /\.png$/i.test(p) ? "image/png" : /\.jpe?g$/i.test(p) ? "image/jpeg" : "text/plain";
    const url = URL.createObjectURL(new Blob([u8], { type }));
    const view = $("#fileView");
    const name = p.split("/").pop();
    const tools = `<div style="display:flex;gap:8px;margin:8px 0"><a class="btn ghost small" href="${url}" download="${esc(name)}">⬇ Download</a>` +
      `<button class="btn ghost small" data-del="${esc(p)}">🗑 Delete</button></div>`;
    if (/\.(jpe?g|png)$/i.test(p)) view.innerHTML = tools + `<img src="${url}" alt="${esc(p)}">`;
    else if (/\.(csv|txt|py)$/i.test(p)) {
      const txt = new TextDecoder().decode(u8);
      if (/\.csv$/i.test(p)) {
        const rows = txt.trim().split(/\r?\n/).map(r => r.split(","));
        view.innerHTML = tools + `<table>${rows.slice(0, 300).map((r, i) => `<tr>${r.map(c => i ? `<td>${esc(c)}</td>` : `<th>${esc(c)}</th>`).join("")}</tr>`).join("")}</table>`;
      } else view.innerHTML = tools + `<pre>${esc(txt)}</pre>`;
    } else view.innerHTML = tools;
  });
  $("#fileView").addEventListener("click", ev => {
    const b = ev.target.closest("[data-del]"); if (!b) return;
    if (running) return toast("Stop the program first");
    if (!confirm(`Delete ${b.dataset.del}?`)) return;
    py.worker.postMessage({ type: "delete", path: b.dataset.del });
    toast("🗑 Deleted " + b.dataset.del);
  });

  // ---------- function library ----------
  function renderLibrary() {
    const q = $("#libSearch").value.trim().toLowerCase();
    $("#libList").innerHTML = REF.map(g => {
      const items = g.items.filter(i => !q || (i.name + i.doc).toLowerCase().includes(q));
      if (!items.length) return "";
      return `<div class="lib-group"><h3>${g.group}</h3>${items.map(i => `<div class="fn">
        <div class="fn-top"><span class="fn-sig">${esc(i.signature)}</span>
        <button class="btn ghost small" data-insert="${esc(i.name)}">Insert</button></div>
        <div class="fn-doc ${i.doc.length > 160 ? "short" : ""}">${esc(i.doc || "")}</div></div>`).join("")}</div>`;
    }).join("") || `<div class="empty">Nothing found.</div>`;
  }
  $("#libSearch").addEventListener("input", renderLibrary);
  $("#libList").addEventListener("click", ev => {
    const b = ev.target.closest("[data-insert]");
    if (b) {
      const item = REF.flatMap(g => g.items).find(i => i.name === b.dataset.insert);
      let text = item.name + "(" + (item.kind === "class" ? ")" : ")");
      if (item.name === "Camera") text = "cam = Camera()";
      editor.replaceSelection(text); closeDrawers(); editor.focus(); toast(`➕ Inserted ${item.name}`);
      return;
    }
    const d = ev.target.closest(".fn-doc"); if (d) d.classList.toggle("short");
  });

  // ---------- drawers & modal ----------
  function openDrawer(name) {
    closeDrawers(false);
    $("#drawer-" + name).classList.add("on"); $("#drawerBg").classList.add("on");
    if (name === "programs") loadPrograms();
    if (name === "files") loadFiles();
    if (name === "library") { renderLibrary(); setTimeout(() => $("#libSearch").focus(), 100); }
  }
  function closeDrawers() { $$(".drawer").forEach(d => d.classList.remove("on")); $("#drawerBg").classList.remove("on"); $("#sidebar").classList.remove("on"); }
  $$("[data-drawer]").forEach(b => b.addEventListener("click", () => openDrawer(b.dataset.drawer)));
  $$("[data-close]").forEach(b => b.addEventListener("click", closeDrawers));
  $("#drawerBg").addEventListener("click", closeDrawers);
  $("#btnMenu").addEventListener("click", () => { $("#sidebar").classList.toggle("on"); $("#drawerBg").classList.toggle("on", $("#sidebar").classList.contains("on")); });
  const help = $("#helpModal");
  $("#btnHelp").addEventListener("click", () => { help.hidden = false; });
  $$("[data-close-modal]").forEach(b => b.addEventListener("click", () => { help.hidden = true; store.set("seenHelp", true); }));
  help.addEventListener("click", ev => { if (ev.target === help) { help.hidden = true; store.set("seenHelp", true); } });

  $("#btnFontPlus").addEventListener("click", () => { fontSize = Math.min(26, fontSize + 1); store.set("font", fontSize); applyFont(); });
  $("#btnFontMinus").addEventListener("click", () => { fontSize = Math.max(11, fontSize - 1); store.set("font", fontSize); applyFont(); });
  $("#btnTheme").addEventListener("click", () => {
    const t = editor.getOption("theme") === "vision" ? "paper" : "vision";
    editor.setOption("theme", t); store.set("theme", t);
  });

  // ---------- start ----------
  async function init() {
    if (!window.crossOriginIsolated || typeof SharedArrayBuffer === "undefined") {
      $("#bootOverlay").hidden = true;
      bootError("⚠️ This browser cannot run the AI lab here. Please use the latest <b>Chrome</b> or <b>Edge</b> on a laptop or desktop.");
      return;
    }
    try {
      const [ex, lib] = await Promise.all([
        fetch("data/experiments.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }),
        fetch("py/aivision.py").then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }),
      ]);
      EXPS = ex.experiments; LEVELS = ex.levels; py.lib = lib;
    } catch (err) {
      $("#bootOverlay").hidden = true;
      bootError("⚠️ The lab could not load its experiments. Check the internet connection and reload. (" + esc(String(err)) + ")");
      return;
    }
    vfs.load();
    openExp(store.get("last", 1));
    if (window.innerHeight < 700) $("#lesson").classList.add("collapsed");   // more room for code on small screens
    if (!store.get("seenHelp", false)) help.hidden = false;
    $("#bootMsg").textContent = "Starting Python in your browser… (the first visit downloads about 25 MB)";
    startWorker();
  }
  init();
})();

/* AI Vision Pro 8 – the IDE (editor, files, run/stop, shell, tables, models) */
(function () {
  'use strict';
  const CFG = window.AIV_CONFIG;
  const E = window.AIVEngine;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const VERSION = '1.0.0';

  // ------------------------------------------------------------ toast + dialogs
  let toastT = null;
  function toast(msg, ms) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms || 2200);
  }
  function dialog(html, setup) {
    return new Promise((resolve) => {
      const m = $('#appModal');
      m.querySelector('.modal-body').innerHTML = html;
      m.classList.add('open');
      const close = (v) => { m.classList.remove('open'); resolve(v); };
      m.onclick = (e) => { if (e.target === m) close(null); };
      setup(m, close);
    });
  }
  function promptBox(title, value) {
    return dialog(`<div class="ask-q">${esc(title)}</div><input class="ask-in" value="${esc(value || '')}" maxlength="60">
      <div class="modal-actions"><button class="btn ghost no">Cancel</button><button class="btn primary yes">OK</button></div>`, (m, close) => {
      const i = m.querySelector('input'); setTimeout(() => { i.focus(); i.select(); }, 30);
      m.querySelector('.no').onclick = () => close(null);
      m.querySelector('.yes').onclick = () => close(i.value.trim() || null);
      i.onkeydown = (e) => { if (e.key === 'Enter') close(i.value.trim() || null); if (e.key === 'Escape') close(null); };
    });
  }
  function confirmBox(title, yes, danger) {
    return dialog(`<div class="ask-q">${esc(title)}</div>
      <div class="modal-actions"><button class="btn ghost no">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'} yes">${esc(yes || 'Yes')}</button></div>`, (m, close) => {
      m.querySelector('.no').onclick = () => close(false);
      m.querySelector('.yes').onclick = () => close(true);
    });
  }

  // ------------------------------------------------------------ files (saved in the browser)
  const FILES_KEY = 'aiv8_files_v1', CUR_KEY = 'aiv8_current_v1';
  let files = {};
  try { files = JSON.parse(localStorage.getItem(FILES_KEY) || '{}'); } catch (_) { files = {}; }
  let current = localStorage.getItem(CUR_KEY) || 'main.py';
  let currentProject = null;
  const STARTER = `# 👋 Welcome to AI Vision Pro 8!
# Press ▶ Run to start.  Then try the 🧪 Practical Models button.

from aivision import *

name = ask("What is your name?")
print("Hello", name, "👋")
say("Hello " + name + ". Welcome to the AI lab!")

camera.start()
while True:
    faces = find_faces()
    for face in faces:
        draw_box(face, "Hi " + name, "lime")
    show("I can see " + str(len(faces)) + " face(s)", "blue")
`;
  function persistFiles() {
    try { localStorage.setItem(FILES_KEY, JSON.stringify(files)); localStorage.setItem(CUR_KEY, current); }
    catch (e) { toast('⚠️ Browser storage is full. Download some files and delete old ones.'); }
  }
  function cleanName(n) {
    n = String(n || '').replace(/[\\/:*?"<>|]+/g, '').trim();
    if (!n) return null;
    return /\.py$/i.test(n) ? n : n + '.py';
  }

  // ------------------------------------------------------------ editor
  let cm = null, fontSize = Number(localStorage.getItem('aiv8_font') || 16), saveT = null, errorLine = null;
  async function loadEditor() {
    const base = CFG.codemirror;
    loadCss(base + 'lib/codemirror.css');
    loadCss(base + 'theme/dracula.css');
    loadCss(base + 'addon/hint/show-hint.css');
    await loadScript(base + 'lib/codemirror.js');
    await Promise.all(['mode/python/python.js', 'addon/edit/closebrackets.js', 'addon/edit/matchbrackets.js',
      'addon/selection/active-line.js', 'addon/hint/show-hint.js', 'addon/comment/comment.js'].map((p) => loadScript(base + p)));
    cm = window.CodeMirror($('#editor'), {
      value: '', mode: { name: 'python', version: 3 }, theme: 'dracula', lineNumbers: true, indentUnit: 4,
      tabSize: 4, indentWithTabs: false, smartIndent: true, autoCloseBrackets: true, matchBrackets: true,
      styleActiveLine: true, lineWrapping: false,
      extraKeys: {
        Tab: (c) => (c.somethingSelected() ? c.indentSelection('add') : c.replaceSelection('    ', 'end')),
        'Shift-Tab': (c) => c.indentSelection('subtract'),
        'Ctrl-Enter': () => run(), 'Cmd-Enter': () => run(),
        'Ctrl-S': () => saveNow(true), 'Cmd-S': () => saveNow(true),
        'Ctrl-/': 'toggleComment', 'Cmd-/': 'toggleComment',
        'Ctrl-Space': 'autocomplete',
      },
      hintOptions: { hint: hint, completeSingle: false },
    });
    cm.on('change', () => {
      $('#dirty').hidden = false;
      clearErrorLine();
      clearTimeout(saveT); saveT = setTimeout(() => saveNow(false), 700);
    });
    cm.on('inputRead', (c, ch) => { if (/[\w.]/.test(ch.text[0] || '')) c.showHint({ completeSingle: false }); });
    setFont(fontSize);
  }
  const WORDS = (window.AIV_DOCS ? window.AIV_DOCS.words : []).concat(['print', 'input', 'range', 'len', 'str', 'int', 'float', 'list', 'dict', 'True', 'False', 'None', 'while', 'for', 'if', 'elif', 'else', 'def', 'return', 'import', 'from', 'break', 'continue', 'and', 'or', 'not', 'in', 'round', 'max', 'min', 'sum', 'sorted', 'append']);
  function hint(c) {
    const cur = c.getCursor(), line = c.getLine(cur.line);
    let s = cur.ch; while (s > 0 && /\w/.test(line[s - 1])) s--;
    const w = line.slice(s, cur.ch);
    if (w.length < 2) return null;
    const own = (c.getValue().match(/[A-Za-z_]\w{2,}/g) || []);
    const list = Array.from(new Set(WORDS.concat(own))).filter((x) => x.startsWith(w) && x !== w).sort().slice(0, 30);
    return list.length ? { list, from: { line: cur.line, ch: s }, to: cur } : null;
  }
  function setFont(n) {
    fontSize = Math.max(11, Math.min(30, n));
    localStorage.setItem('aiv8_font', fontSize);
    if (cm) { cm.getWrapperElement().style.fontSize = fontSize + 'px'; cm.refresh(); }
  }
  function clearErrorLine() { if (errorLine !== null && cm) { cm.removeLineClass(errorLine, 'background', 'cm-error-line'); errorLine = null; } }
  function markErrorLine(n) {
    if (!cm || n < 1 || n > cm.lineCount()) return;
    clearErrorLine(); errorLine = n - 1;
    cm.addLineClass(errorLine, 'background', 'cm-error-line');
    cm.scrollIntoView({ line: errorLine, ch: 0 }, 80);
  }

  function openFile(name) {
    if (!files[name]) files[name] = { code: '', updated: Date.now() };
    current = name;
    currentProject = files[name].project || null;
    cm.setValue(files[name].code); cm.clearHistory();
    $('#fileName').textContent = name; $('#dirty').hidden = true;
    renderProjectInfo();
    persistFiles();
  }
  function saveNow(announce) {
    if (!cm) return;
    files[current] = Object.assign(files[current] || {}, { code: cm.getValue(), updated: Date.now() });
    persistFiles();
    $('#dirty').hidden = true;
    if (announce) toast('💾 Saved "' + current + '" in this browser');
  }
  async function newFile() {
    const n = cleanName(await promptBox('📄 Name for the new file:', 'my_project'));
    if (!n) return;
    if (files[n] && !(await confirmBox(`"${n}" already exists. Open it?`, 'Open'))) return;
    saveNow(false);
    if (!files[n]) files[n] = { code: '# ' + n + '\nfrom aivision import *\n\n', updated: Date.now() };
    openFile(n);
  }
  async function saveAs() {
    const n = cleanName(await promptBox('💾 Save as (file name):', current));
    if (!n) return;
    if (n !== current) {
      if (files[n] && !(await confirmBox(`Replace the existing "${n}"?`, 'Replace', true))) return;
      files[n] = { code: cm.getValue(), updated: Date.now(), project: currentProject };
      current = n; $('#fileName').textContent = n;
    }
    saveNow(true);
  }
  function download() {
    const blob = new Blob([cm.getValue()], { type: 'text/x-python' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = current; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function uploadPy(file) {
    if (!file) return;
    if (file.size > 500000) { toast('That file is too big for a Python program.'); return; }
    const r = new FileReader();
    r.onload = () => { saveNow(false); const n = cleanName(file.name); files[n] = { code: String(r.result), updated: Date.now() }; openFile(n); toast('📂 Opened ' + n); };
    r.readAsText(file);
  }
  function renderFiles() {
    const names = Object.keys(files).sort((a, b) => files[b].updated - files[a].updated);
    $('#fileList').innerHTML = names.map((n) => `<div class="frow" data-n="${esc(n)}">
      <span class="fname">🐍 ${esc(n)}</span><span class="fdate">${new Date(files[n].updated).toLocaleString('en-IN')}</span>
      <button class="mini" data-a="open">Open</button><button class="mini" data-a="ren">✏️</button><button class="mini" data-a="del">🗑️</button></div>`).join('')
      || '<p class="dim">No files yet.</p>';
  }
  $('#fileList').addEventListener('click', async (e) => {
    const row = e.target.closest('.frow'); if (!row) return;
    const n = row.dataset.n, a = e.target.dataset.a || (e.target.classList.contains('fname') ? 'open' : null);
    if (a === 'open') { saveNow(false); openFile(n); $('#filesModal').classList.remove('open'); }
    if (a === 'ren') {
      const nn = cleanName(await promptBox('New name:', n));
      if (nn && nn !== n && !files[nn]) { files[nn] = files[n]; delete files[n]; if (current === n) { current = nn; $('#fileName').textContent = nn; } persistFiles(); renderFiles(); }
    }
    if (a === 'del') {
      if (!(await confirmBox(`Delete "${n}" for ever? This cannot be undone.`, 'Delete', true))) return;
      delete files[n];
      if (current === n) { const left = Object.keys(files); if (!left.length) files['main.py'] = { code: STARTER, updated: Date.now() }; openFile(Object.keys(files)[0]); }
      persistFiles(); renderFiles();
    }
  });

  // backup / restore (move work and taught faces between lab computers)
  $('#backupBtn').onclick = () => {
    saveNow(false);
    const data = Object.assign({ app: 'aivision-pro-8', version: VERSION, saved: new Date().toISOString(), files }, E.exportData());
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'aivision_backup_' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('⬇️ Backup downloaded (files, taught faces and tables)');
  };
  $('#restoreIn').onchange = (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) { toast('That backup file is too big.'); return; }
    const r = new FileReader();
    r.onload = async () => {
      let d;
      try { d = JSON.parse(r.result); } catch (_) { toast('❌ That is not an AI Vision Pro 8 backup'); return; }
      if (!d || d.app !== 'aivision-pro-8') { toast('❌ That is not an AI Vision Pro 8 backup'); return; }
      if (!(await confirmBox('Restore this backup? Files with the same name will be replaced.', 'Restore'))) return;
      for (const n in (d.files || {})) { const fl = d.files[n]; if (fl && typeof fl.code === 'string') files[cleanName(n)] = { code: fl.code, updated: fl.updated || Date.now(), project: fl.project || null }; }
      persistFiles();
      E.importData(d);
      renderFiles();
      toast('✅ Backup restored');
    };
    r.readAsText(f);
  };

  // ------------------------------------------------------------ project info panel
  function renderProjectInfo() {
    const box = $('#projectInfo');
    const p = currentProject && (window.AIV_PROJECTS || []).find((x) => x.id === currentProject);
    if (!p) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = `<div class="pi-actions"><button class="mini" id="piReset" title="Get the original code back">↺ Original</button><button class="mini" id="piHide">✕</button></div>
      <h3>${p.emoji} #${p.id} ${esc(p.title)} <small>${'⭐'.repeat(p.level)}</small></h3>
      <div>${esc(p.desc)}</div>
      <div class="learn">🧠 <b>AI idea:</b> ${esc(p.learn)}</div>
      ${p.tryit ? `<div class="try">🚀 <b>Try this:</b> ${esc(p.tryit)}</div>` : ''}`;
    $('#piHide').onclick = () => { box.hidden = true; };
    $('#piReset').onclick = async () => { if (await confirmBox('Replace your code with the original project code?', 'Replace')) { cm.setValue(p.code); saveNow(true); } };
  }

  // ------------------------------------------------------------ Practical Models browser
  const CATS = window.AIV_CATEGORIES || [];
  let activeCat = 'all';
  function renderCats() {
    const P = window.AIV_PROJECTS || [];
    $('#catList').innerHTML = `<button class="cat ${activeCat === 'all' ? 'active' : ''}" data-c="all">🌈 All projects<span class="n">${P.length}</span></button>` +
      CATS.map((c) => `<button class="cat ${activeCat === c.id ? 'active' : ''}" data-c="${c.id}">${c.emoji} ${esc(c.name)}<span class="n">${P.filter((p) => p.cat === c.id).length}</span></button>`).join('');
  }
  function renderModels() {
    const q = $('#modelSearch').value.trim().toLowerCase();
    const P = (window.AIV_PROJECTS || []).filter((p) => (activeCat === 'all' || p.cat === activeCat) &&
      (!q || (p.title + ' ' + p.desc + ' ' + p.learn + ' ' + p.id).toLowerCase().includes(q)));
    let html = '', last = null;
    for (const p of P) {
      if (activeCat === 'all' && !q && p.cat !== last) { const c = CATS.find((x) => x.id === p.cat); html += `<h3 class="cat-head">${c ? c.emoji + ' ' + esc(c.name) : ''}</h3>`; last = p.cat; }
      html += `<div class="mcard ${p.star ? 'star' : ''}" data-id="${p.id}"><span class="num">#${p.id}</span><span class="em">${p.emoji}</span>
        <b>${esc(p.title)}</b><p>${esc(p.desc)}</p><span class="lvl">${'⭐'.repeat(p.level)} ${['', 'Easy', 'Medium', 'Challenge'][p.level]}${p.star ? ' • 🏆 Main project' : ''}</span></div>`;
    }
    $('#modelGrid').innerHTML = html || '<p class="dim">No project matches your search.</p>';
  }
  async function openProject(id) {
    const p = (window.AIV_PROJECTS || []).find((x) => x.id === id); if (!p) return;
    const name = `P${String(p.id).padStart(3, '0')}_${p.title.replace(/[^\w ]+/g, '').trim().replace(/\s+/g, '_').toLowerCase()}.py`;
    saveNow(false);
    if (!files[name]) files[name] = { code: p.code, updated: Date.now(), project: p.id };
    files[name].project = p.id;
    $('#modelsModal').classList.remove('open');
    openFile(name);
    toast(`${p.emoji} "${p.title}" is ready – press ▶ Run!`);
  }
  $('#catList').addEventListener('click', (e) => { const b = e.target.closest('.cat'); if (!b) return; activeCat = b.dataset.c; renderCats(); renderModels(); });
  $('#modelGrid').addEventListener('click', (e) => { const c = e.target.closest('.mcard'); if (c) openProject(Number(c.dataset.id)); });
  $('#modelSearch').addEventListener('input', renderModels);

  // ------------------------------------------------------------ console + shell
  const out = { el: $('#console'), shell: $('#shellLog'), target: 'console', pending: [], raf: null };
  function write(text, cls, where) {
    out.pending.push([where || out.target, text, cls]);
    if (!out.raf) out.raf = requestAnimationFrame(flushWrite);
  }
  function flushWrite() {
    out.raf = null;
    for (const [where, text, cls] of out.pending) {
      const el = where === 'shell' ? out.shell : out.el;
      const span = document.createElement('span'); if (cls) span.className = cls; span.textContent = text;
      el.appendChild(span);
      while (el.childNodes.length > 1500) el.removeChild(el.firstChild);
      el.scrollTop = el.scrollHeight;
    }
    out.pending = [];
  }
  function showTab(name) {
    $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
    $$('.tab-body').forEach((b) => b.classList.toggle('active', b.id === 'tab-' + name));
    if (name === 'table') { $('#tableBadge').hidden = true; renderSheets(); }
    if (name === 'shell') setTimeout(() => $('#shellInput').focus(), 30);
  }
  $$('.tab').forEach((t) => (t.onclick = () => showTab(t.dataset.tab)));
  $('#clearOut').onclick = () => { out.el.innerHTML = ''; out.shell.innerHTML = ''; };

  const HINTS = [
    [/NameError: name '(\w+)' is not defined/, (m) => `💡 Python does not know "${m[1]}". Check the spelling (small/CAPITAL letters matter), or add  from aivision import *  at the top.`],
    [/IndentationError|unexpected indent|expected an indented block/, () => '💡 Lines inside  if / for / while / def  must be pushed in with 4 spaces (press Tab).'],
    [/SyntaxError/, () => '💡 Check your brackets ( ), quotes " ", and the colon : at the end of if / for / while / def lines.'],
    [/TypeError: .*argument/, () => '💡 A function got the wrong number of values. Look at the Help tab to see what it needs.'],
    [/TypeError: can only concatenate str/, () => '💡 To join text and numbers use  str(number)  e.g.  "Score: " + str(score)'],
    [/AttributeError: '(\w+)' object has no attribute '(\w+)'/, (m) => `💡 A ${m[1]} does not have ".${m[2]}". Check the Help tab for what it has.`],
    [/IndexError/, () => '💡 You asked for an item number that is not in the list. Is the list empty? Use  if len(items) > 0:'],
    [/ZeroDivisionError/, () => '💡 You cannot divide by zero!'],
  ];
  function showError(msg) {
    if (/KeyboardInterrupt/.test(msg)) { write('⏹ Program stopped.\n', 'hint'); return; }
    const lines = msg.split('\n');
    const keep = [];
    let lineNo = null;
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/File "<(?:main\.py|stdin)>", line (\d+)/);
      if (m) {
        lineNo = Number(m[1]);
        const src = cm && lineNo <= cm.lineCount() ? cm.getLine(lineNo - 1).trim() : '';
        keep.push(`  👉 line ${lineNo}:  ${src}`);
      }
    }
    const last = (lines.filter((l) => l.trim()).pop() || msg).replace(/^aivision\.AIVisionError: /, '🤖 ');
    if (/SyntaxError|IndentationError/.test(last)) {
      const m = msg.match(/line (\d+)/g); if (m) lineNo = Number(m[m.length - 1].split(' ')[1]);
    }
    write('❌ Oops! ' + last + '\n', 'err');
    if (keep.length) write(keep.join('\n') + '\n', 'dim');
    for (const [re, f] of HINTS) { const m = msg.match(re); if (m) { write(f(m) + '\n', 'hint'); break; } }
    if (lineNo) markErrorLine(lineNo);
  }

  // ------------------------------------------------------------ Python worker
  const py = { worker: null, ready: false, running: null, sab: null, intSab: null, intBuf: null, lib: null, jobs: 0 };
  function setStatus(text, cls) { const s = $('#pyStatus'); s.textContent = text; s.className = 'pill ' + cls; }
  function startWorker() {
    py.ready = false; setStatus('⏳ Python loading…', 'wait');
    $('#btnRun').disabled = true;
    py.worker = new Worker('js/pyworker.js?v=' + VERSION);
    py.sab = new SharedArrayBuffer(8 + 8 * 1024 * 1024);
    py.intSab = new SharedArrayBuffer(4); py.intBuf = new Int32Array(py.intSab);
    E.attach(py.sab);
    py.worker.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'call') E.handleCall(m.fn, m.args);
      else if (m.type === 'out') write(m.text);
      else if (m.type === 'err') write(m.text + '\n', 'err');
      else if (m.type === 'ready') {
        py.ready = true; setStatus('✅ Python ready', 'ok'); $('#btnRun').disabled = false;
        bootDone();
      } else if (m.type === 'done') finishRun(m);
      else if (m.type === 'fatal') { setStatus('❌ Python failed', 'bad'); write('Python could not start: ' + m.error + '\n', 'err'); bootDone(); }
    };
    py.worker.onerror = (e) => { setStatus('❌ Python failed', 'bad'); write('Worker error: ' + (e.message || e) + '\n', 'err'); bootDone(); };
    py.worker.postMessage({ type: 'init', sab: py.sab, intSab: py.intSab, pyodideURL: CFG.pyodide, libSource: py.lib });
  }
  function run() {
    if (!py.ready || py.running) return;
    saveNow(false);
    clearErrorLine();
    E.resetForRun();
    out.target = 'console';
    out.el.innerHTML = '';
    write(`▶ Running ${current}   (${new Date().toLocaleTimeString('en-IN')})\n`, 'ok');
    showTab('output');
    py.running = { kind: 'run', id: ++py.jobs, t: Date.now() };
    $('#btnRun').disabled = true; $('#btnStop').disabled = false; setStatus('🏃 Running…', 'busy');
    py.worker.postMessage({ type: 'run', code: cm.getValue(), filename: '<main.py>', id: py.jobs });
  }
  function runRepl(code) {
    if (!py.ready || py.running) { write('(wait – a program is running. Press ■ Stop first)\n', 'hint', 'shell'); return; }
    write('>>> ' + code + '\n', 'ok', 'shell');
    out.target = 'shell';
    py.running = { kind: 'repl', id: ++py.jobs, t: Date.now() };
    $('#btnStop').disabled = false;
    py.worker.postMessage({ type: 'repl', code, filename: '<stdin>', id: py.jobs });
  }
  function finishRun(m) {
    const job = py.running; py.running = null;
    clearTimeout(py.killT);
    E.runEnded();
    if (!m.ok) { if (job && job.kind === 'repl') { const last = (m.error || '').split('\n').filter((l) => l.trim()).pop(); write((/KeyboardInterrupt/.test(m.error) ? '⏹ stopped' : '❌ ' + last) + '\n', 'err', 'shell'); } else showError(m.error || 'Error'); }
    else if (job && job.kind === 'run') write(`✅ Finished in ${((Date.now() - job.t) / 1000).toFixed(1)} s\n`, 'ok');
    out.target = 'console';
    $('#btnRun').disabled = !py.ready; $('#btnStop').disabled = true;
    setStatus('✅ Python ready', 'ok');
  }
  function stop() {
    if (!py.running) return;
    py.intBuf[0] = 2;
    E.stop();
    clearTimeout(py.killT);
    py.killT = setTimeout(() => {
      if (!py.running) return;
      write('⏹ The program was stuck, restarting Python…\n', 'hint');
      py.worker.terminate(); py.running = null; E.runEnded();
      $('#btnStop').disabled = true;
      startWorker();
    }, 2500);
  }

  // ------------------------------------------------------------ tables
  function renderSheets() {
    const S = E.sheets(), names = Object.keys(S), sel = $('#sheetSel');
    const keep = sel.value;
    sel.innerHTML = names.map((n) => `<option>${esc(n)}</option>`).join('') || '<option value="">(no sheets yet)</option>';
    if (names.includes(keep)) sel.value = keep;
    const s = S[sel.value];
    if (!s || !s.rows.length) { $('#sheetView').innerHTML = '<div class="empty">📊 No rows yet. Programs that use <b>Sheet(...)</b> or <b>record(...)</b> will fill this table.</div>'; return; }
    $('#sheetView').innerHTML = `<table><thead><tr><th>#</th>${s.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>` +
      s.rows.slice().reverse().slice(0, 1000).map((r, i) => `<tr><td>${s.rows.length - i}</td>${s.columns.map((c) => `<td>${esc(r[c] == null ? '' : r[c])}</td>`).join('')}</tr>`).join('') + '</tbody></table>';
  }
  $('#sheetSel').onchange = renderSheets;
  $('#sheetDownload').onclick = () => { if ($('#sheetSel').value) E.downloadSheet($('#sheetSel').value); };
  $('#sheetClear').onclick = async () => { const n = $('#sheetSel').value; if (n && (await confirmBox(`Clear all rows of "${n}"?`, 'Clear', true))) { E.clearSheet(n); renderSheets(); } };
  $('#sheetDelete').onclick = async () => { const n = $('#sheetSel').value; if (n && (await confirmBox(`Delete the sheet "${n}"?`, 'Delete', true))) { E.deleteSheet(n); renderSheets(); } };
  document.addEventListener('aiv-sheets', () => { if ($('#tab-table').classList.contains('active')) renderSheets(); });
  document.addEventListener('aiv-sheet-row', (e) => {
    if ($('#tab-table').classList.contains('active')) { $('#sheetSel').value = e.detail; renderSheets(); } else $('#tableBadge').hidden = false;
  });
  document.addEventListener('aiv-sheet-show', (e) => { showTab('table'); $('#sheetSel').value = e.detail; renderSheets(); });

  // ------------------------------------------------------------ help
  function renderHelp() {
    const D = window.AIV_DOCS; if (!D) return;
    $('#helpView').innerHTML = `<input id="helpSearch" type="search" placeholder="🔎 Search the library: face, say, sheet…">
      <div class="ai-box">${D.intro}</div>` +
      D.groups.map((g) => `<div class="hgroup"><h3>${g.title}</h3>` + g.items.map((it) =>
        `<div class="fn" data-k="${esc((it[0] + ' ' + it[1]).toLowerCase())}"><code class="sig" title="Click to copy">${esc(it[0])}</code><div>${esc(it[1])}</div>${it[2] ? `<code>${esc(it[2])}</code>` : ''}</div>`).join('') + '</div>').join('');
    $('#helpSearch').oninput = (e) => {
      const q = e.target.value.toLowerCase();
      $$('#helpView .fn').forEach((f) => (f.hidden = q && !f.dataset.k.includes(q)));
      $$('#helpView .hgroup').forEach((g) => (g.hidden = q && !g.querySelector('.fn:not([hidden])')));
    };
    $('#helpView').addEventListener('click', (e) => {
      if (e.target.classList.contains('sig') && cm) { cm.replaceSelection(e.target.textContent); cm.focus(); toast('📋 Added to your code'); }
    });
  }

  // ------------------------------------------------------------ layout: splitter, fullscreen, camera
  (function splitter() {
    const sp = $('#splitter'), left = $('#editorPane'), ws = $('#workspace');
    let drag = false;
    sp.addEventListener('pointerdown', (e) => { drag = true; sp.setPointerCapture(e.pointerId); });
    sp.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const r = ws.getBoundingClientRect();
      const pct = Math.max(25, Math.min(75, ((e.clientX - r.left) / r.width) * 100));
      left.style.flex = `0 0 ${pct}%`; $('#rightPane').style.flex = '1 1 0';
      if (cm) cm.refresh();
    });
    sp.addEventListener('pointerup', () => { drag = false; });
  })();
  $('#stageFull').onclick = () => { const w = document.querySelector('.stage-wrap'); if (document.fullscreenElement) document.exitFullscreen(); else if (w.requestFullscreen) w.requestFullscreen(); };
  $('#stageSnap').onclick = () => E.snapshotStage();
  $('#camToggle').onclick = async () => {
    if (E.cam.ready) E.cameraStop();
    else { try { await E.cameraStart(); } catch (e) { toast('📷 ' + e.message, 5000); } }
  };
  document.addEventListener('aiv-camera', (e) => { $('#camToggle').textContent = e.detail ? '📷 Camera off' : '📷 Camera on'; });

  // ------------------------------------------------------------ wiring
  $('#btnRun').onclick = run;
  $('#btnStop').onclick = stop;
  $('#btnNew').onclick = newFile;
  $('#btnSave').onclick = saveAs;
  $('#btnDownload').onclick = download;
  $('#fileUpload').onchange = (e) => { uploadPy(e.target.files[0]); e.target.value = ''; };
  $('#btnFiles').onclick = () => { saveNow(false); renderFiles(); $('#filesModal').classList.add('open'); };
  $('#btnModels').onclick = () => { renderCats(); renderModels(); $('#modelsModal').classList.add('open'); setTimeout(() => $('#modelSearch').focus(), 50); };
  $$('[data-close]').forEach((b) => (b.onclick = () => $('#' + b.dataset.close).classList.remove('open')));
  $$('.overlay').forEach((o) => o.addEventListener('click', (e) => { if (e.target === o && o.id !== 'aivModal' && o.id !== 'appModal') o.classList.remove('open'); }));
  $('#fontMinus').onclick = () => setFont(fontSize - 1);
  $('#fontPlus').onclick = () => setFont(fontSize + 1);
  const shellHist = []; let histI = 0;
  $('#shellInput').addEventListener('keydown', (e) => {
    const i = e.target;
    if (e.key === 'Enter' && i.value.trim()) { shellHist.push(i.value); histI = shellHist.length; runRepl(i.value); i.value = ''; }
    else if (e.key === 'ArrowUp' && histI > 0) { i.value = shellHist[--histI]; e.preventDefault(); }
    else if (e.key === 'ArrowDown') { histI = Math.min(shellHist.length, histI + 1); i.value = shellHist[histI] || ''; }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { $('#modelsModal').classList.remove('open'); $('#filesModal').classList.remove('open'); }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveNow(true); }
  });
  window.addEventListener('beforeunload', () => saveNow(false));

  // ------------------------------------------------------------ boot
  let booted = false;
  function bootDone() { if (booted) return; booted = true; $('#boot').classList.add('done'); setTimeout(() => $('#boot').remove(), 600); }
  async function boot() {
    E.init();
    renderHelp();
    if (CFG.fontCss) loadCss(CFG.fontCss);
    try {
      $('#bootMsg').textContent = 'Loading the code editor…';
      await loadEditor();
    } catch (e) {
      $('#bootMsg').textContent = '⚠️ Could not load the editor. Check the internet connection and refresh.';
      return;
    }
    if (!files[current]) { if (!files['main.py']) files['main.py'] = { code: STARTER, updated: Date.now() }; current = 'main.py'; }
    openFile(current);
    if (!window.crossOriginIsolated || typeof SharedArrayBuffer === 'undefined') {
      setStatus('❌ Needs secure headers', 'bad');
      write('⚠️ This page must be served with the security headers from netlify.toml (Cross-Origin-Opener-Policy / Cross-Origin-Embedder-Policy).\n' +
        'On Netlify this is automatic. On your own computer run:  python serve.py\n', 'err');
      bootDone();
      return;
    }
    $('#bootMsg').textContent = 'Waking up Python… (first visit takes a few seconds)';
    try {
      py.lib = await (await fetch('py/aivision.py?v=' + VERSION)).text();
    } catch (e) { write('Could not load the aivision library.\n', 'err'); bootDone(); return; }
    startWorker();
    setTimeout(bootDone, 8000);
  }
  boot();
  window.AIV_APP = { run, stop, openProject, showTab, get cm() { return cm; }, get ready() { return py.ready; }, get running() { return !!py.running; } };
})();

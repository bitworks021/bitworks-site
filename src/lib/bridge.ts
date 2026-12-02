import type { LabConfig } from "@/lib/labs";

/**
 * Builds the small script that is loaded FIRST in every lab page. It:
 *  1. clears this lab's browser storage if a different student used the computer last,
 *  2. restores the student's saved work from their account (if newer than the local copy),
 *  3. saves the work back to the account every 15 s and when the page is hidden,
 *  4. adds a small "My dashboard" button.
 * Keys in `localOnly` (face prints) never leave the computer and are wiped on a student change.
 */
export function buildBridge(opts: {
  uid: string; grade: number; lab: LabConfig; sync: boolean; label: string;
  snapshot: Record<string, string> | null; snapshotAt: string | null;
}) {
  const cfg = {
    uid: opts.uid, grade: opts.grade, prefixes: opts.lab.prefixes, localOnly: opts.lab.localOnly,
    sync: opts.sync, label: opts.label, snap: opts.snapshot ?? {}, snapAt: opts.snapshotAt ? Date.parse(opts.snapshotAt) : 0,
    endpoint: `/api/lab-state/${opts.grade}`,
  };
  // JSON inside a JS file: escape "<" so the payload can never close a tag.
  const json = JSON.stringify(cfg).replace(/</g, "\\u003c");
  return `/* BITworks lab bridge */
(function () {
  var C = ${json};
  var OWNER = "bw_owner_" + C.grade, SYNCED = "bw_synced_" + C.grade;
  var ls; try { ls = window.localStorage; } catch (e) { return; }
  function mine(k) { for (var i = 0; i < C.prefixes.length; i++) if (k.indexOf(C.prefixes[i]) === 0) return true; return false; }
  function keys() { var out = []; for (var i = 0; i < ls.length; i++) { var k = ls.key(i); if (k && mine(k)) out.push(k); } return out; }
  try {
    var newStudent = ls.getItem(OWNER) !== C.uid;
    var serverNewer = C.snapAt > Number(ls.getItem(SYNCED) || 0);
    if (newStudent || serverNewer) {
      keys().forEach(function (k) { if (newStudent || C.localOnly.indexOf(k) < 0) ls.removeItem(k); });
      Object.keys(C.snap).forEach(function (k) { if (mine(k) && C.localOnly.indexOf(k) < 0) ls.setItem(k, C.snap[k]); });
      ls.setItem(OWNER, C.uid);
      ls.setItem(SYNCED, String(C.snapAt || Date.now()));
    }
  } catch (e) { /* storage full or blocked: the lab still works */ }

  function collect() {
    var o = {}; keys().forEach(function (k) { if (C.localOnly.indexOf(k) < 0) o[k] = ls.getItem(k); });
    return JSON.stringify(o);
  }
  var last = collect(), failed = false;
  function push(leaving) {
    if (!C.sync) return;
    var body = collect();
    if (body === last && !failed) return;
    if (body.length > 4000000) { note("Your work is too big to save online – use Download/Export in the lab."); return; }
    if (leaving && navigator.sendBeacon && body.length < 60000) {
      if (navigator.sendBeacon(C.endpoint, new Blob([body], { type: "application/json" }))) { last = body; ls.setItem(SYNCED, String(Date.now())); }
      return;
    }
    fetch(C.endpoint, { method: "PUT", body: body, credentials: "same-origin", keepalive: body.length < 60000,
      headers: { "Content-Type": "application/json" } })
      .then(function (r) {
        if (r.ok) {
          last = body; failed = false; setDot("saved");
          r.json().then(function (j) { ls.setItem(SYNCED, String(Date.parse(j.updatedAt) || Date.now())); }).catch(function () {});
        }
        else { failed = true; setDot("error"); if (r.status === 401) note("You were signed out – sign in again to keep saving."); }
      })
      .catch(function () { failed = true; setDot("error"); });
  }
  setInterval(push, 15000);
  addEventListener("pagehide", function () { push(true); });
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") push(true); });

  var dot, msg;
  function setDot(state) { if (dot) { dot.style.background = state === "saved" ? "#22c55e" : "#f97316"; dot.title = state === "saved" ? "Saved to your account" : "Not saved yet – retrying"; } }
  function note(text) { if (msg) { msg.textContent = text; msg.style.display = "block"; } }
  function ui() {
    var wrap = document.createElement("div");
    wrap.setAttribute("style", "position:fixed;left:12px;bottom:12px;z-index:2147483647;display:flex;flex-direction:column;gap:6px;align-items:flex-start;font:600 12px/1.2 system-ui,sans-serif");
    msg = document.createElement("div");
    msg.setAttribute("style", "display:none;max-width:260px;background:#1e1b4b;color:#fff;padding:8px 10px;border-radius:10px;box-shadow:0 6px 20px rgba(0,0,0,.25)");
    var a = document.createElement("a");
    a.href = "/learn/" + C.grade;
    a.setAttribute("aria-label", "Back to my class page");
    a.setAttribute("style", "display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:999px;background:rgba(30,27,75,.86);color:#fff;text-decoration:none;backdrop-filter:blur(6px);box-shadow:0 4px 14px rgba(0,0,0,.2);opacity:.75");
    a.onmouseenter = function () { a.style.opacity = "1"; }; a.onmouseleave = function () { a.style.opacity = ".75"; };
    dot = document.createElement("span");
    dot.setAttribute("style", "width:8px;height:8px;border-radius:50%;background:" + (C.sync ? "#22c55e" : "#a5b4fc"));
    dot.title = C.sync ? "Your work saves to your account" : "Preview – work is not saved";
    a.appendChild(document.createTextNode("\\u2190 " + C.label));
    a.appendChild(dot);
    wrap.appendChild(msg); wrap.appendChild(a);
    document.body.appendChild(wrap);
    if (!C.sync) { note("Teacher/admin preview – work in this lab is not saved to an account."); setTimeout(function () { msg.style.display = "none"; }, 6000); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ui); else ui();
})();
`;
}

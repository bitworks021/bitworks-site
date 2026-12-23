/**
 * A small 3D scene drawn on a 2D canvas: a line-following robot driving round its track.
 * No 3D library: every part is a convex solid, drawn back to front with flat shading.
 */
type Vec = [number, number, number];
type Face = Vec[];
type Place = (p: Vec) => Vec;

export type RobotScene = {
  setRunning(on: boolean): void;
  /** Turns the camera, in radians. */
  turn(by: number): void;
  destroy(): void;
};

const C = { mat: "#ffffff", line: "#16130a", robot: "#1740e0", accent: "#f2502c", board: "#24242c", metal: "#d3d6de", wheel: "#34323a", lens: "#111111", ink: "#16130a" };
const CAMERA = 18;                         // distance from the scene
const LABEL_SPACE = 84;                    // px kept free above the mat for the part names
const LIGHT: Vec = [0.37, 0.84, 0.4];
const same: Place = (p) => p;

const mean = (pts: Vec[]): Vec => {
  const s = pts.reduce<Vec>((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0]);
  return [s[0] / pts.length, s[1] / pts.length, s[2] / pts.length];
};

function shade(hex: string, k: number) {
  const rgb = [1, 3, 5].map((i) => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k)));
  return `rgb(${rgb.join(",")})`;
}

/** The six faces of a box: centre x,y,z and size a,b,c. */
function box(at: Place, x: number, y: number, z: number, a: number, b: number, c: number): Face[] {
  const q = (i: number, j: number, k: number) => at([x + (i * a) / 2, y + (j * b) / 2, z + (k * c) / 2]);
  return [
    [q(-1, 1, -1), q(1, 1, -1), q(1, 1, 1), q(-1, 1, 1)], [q(-1, -1, -1), q(1, -1, -1), q(1, -1, 1), q(-1, -1, 1)],
    [q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1)], [q(-1, -1, -1), q(1, -1, -1), q(1, 1, -1), q(-1, 1, -1)],
    [q(1, -1, -1), q(1, -1, 1), q(1, 1, 1), q(1, 1, -1)], [q(-1, -1, -1), q(-1, -1, 1), q(-1, 1, 1), q(-1, 1, -1)],
  ];
}

function wheel(at: Place, x: number, y: number, z: number): Face[] {
  const n = 16, r = 0.36, width = 0.24;
  const ring = (s: number) => Array.from({ length: n }, (_, i) =>
    at([x + (s * width) / 2, y + r * Math.sin((i * 2 * Math.PI) / n), z + r * Math.cos((i * 2 * Math.PI) / n)]));
  const a = ring(-1), b = ring(1);
  return [a, b, ...a.map((_, i): Face => { const j = (i + 1) % n; return [a[i], a[j], b[j], b[i]]; })];
}

const track = (t: number): [number, number] => [4.2 * Math.cos(t), 2.2 * Math.sin(t) + 0.4 * Math.sin(2 * t)];

export function createRobotScene(canvas: HTMLCanvasElement): RobotScene {
  const g = canvas.getContext("2d");
  let t = 0.9, yaw = 0.5, pitch = 0.66;
  let running = false, onScreen = true, frame = 0, last = 0;
  let drag: { x: number; y: number; yaw: number; pitch: number } | null = null;

  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!g || !w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.lineJoin = "round";

    // ---- camera: turn the world, then fit the mat to the space under the labels
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const view = ([x, y, z]: Vec): Vec => { const a = x * cy - z * sy, b = x * sy + z * cy; return [a, y * cp - b * sp, y * sp + b * cp]; };
    const corners = [-6, 6].flatMap((x) => [-3.8, 3.8].flatMap((z) => [-0.35, 0].map((y) => view([x, y, z]))));
    const xs = corners.map((v) => v[0] / (CAMERA - v[2])), ys = corners.map((v) => -v[1] / (CAMERA - v[2]));
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const zoom = Math.min((w - 12) / (x1 - x0), (h - LABEL_SPACE - 14) / (y1 - y0));
    const ox = w / 2 - (zoom * (x0 + x1)) / 2, oy = (LABEL_SPACE + h - 14) / 2 - (zoom * (y0 + y1)) / 2;
    const project = (p: Vec): [number, number] => { const v = view(p), s = zoom / (CAMERA - v[2]); return [ox + v[0] * s, oy - v[1] * s]; };
    const depth = (p: Vec) => view(p)[2];

    // ---- drawing helpers
    const outline = (pts: Vec[]) => {
      g.beginPath();
      pts.forEach((p, i) => { const [x, y] = project(p); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      g.closePath();
    };
    const solid = (faces: Face[], color: string) => {
      const c = mean(faces.map(mean));
      for (const f of faces) {
        const m = mean(f), n: Vec = [m[0] - c[0], m[1] - c[1], m[2] - c[2]];
        const vm = view(m), vn = view(n);
        if (-vn[0] * vm[0] - vn[1] * vm[1] + vn[2] * (CAMERA - vm[2]) <= 0) continue;   // faces away
        const lit = (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) / (Math.hypot(...n) || 1);
        const k = 0.6 + 0.46 * Math.max(0, lit);
        outline(f);
        g.fillStyle = shade(color, k); g.fill();
        g.strokeStyle = shade(color, k * 0.82); g.lineWidth = 1; g.stroke();
      }
    };
    const farFirst = (parts: [Face[], string][]) =>
      parts.map(([f, color]) => ({ f, color, d: depth(mean(f.map(mean))) })).sort((a, b) => a.d - b.d).forEach((p) => solid(p.f, p.color));

    // ---- mat and line
    solid(box(same, 0, -0.18, 0, 12, 0.34, 7.6), C.mat);
    outline(Array.from({ length: 121 }, (_, i): Vec => { const [x, z] = track((i * Math.PI) / 60); return [x, 0.01, z]; }));
    g.strokeStyle = C.line; g.lineWidth = (0.34 * zoom) / CAMERA; g.stroke();

    // ---- where the robot is, and which way it faces
    const [px, pz] = track(t), [nx, nz] = track(t + 0.12);
    const len = Math.hypot(nx - px, nz - pz), fx = (nx - px) / len, fz = (nz - pz) / len, size = 1.3;
    const bot: Place = ([x, y, z]) => [px + size * (x * fz + z * fx), size * y, pz + size * (-x * fx + z * fz)];
    outline([bot([-0.95, 0.01, -1.05]), bot([0.95, 0.01, -1.05]), bot([0.95, 0.01, 1.2]), bot([-0.95, 0.01, 1.2])]);
    g.fillStyle = "rgba(0,0,0,.2)"; g.fill();
    outline([bot([0, 1.2, 0.95]), bot([-1, 0.02, 3]), bot([1, 0.02, 3])]);               // what the camera sees
    g.globalAlpha = 0.22; g.fillStyle = C.accent; g.fill(); g.globalAlpha = 1;

    const robot = () => {
      farFirst([
        [box(bot, 0, 0.42, 0, 1.3, 0.2, 2), C.robot], [box(bot, 0, 0.2, 1.04, 1.1, 0.1, 0.22), C.accent],
        [wheel(bot, -0.8, 0.36, -0.58), C.wheel], [wheel(bot, 0.8, 0.36, -0.58), C.wheel],
        [wheel(bot, -0.8, 0.36, 0.52), C.wheel], [wheel(bot, 0.8, 0.36, 0.52), C.wheel],
      ]);
      solid(box(bot, 0, 0.56, 0.12, 0.9, 0.07, 0.74), C.board);
      solid(box(bot, 0, 0.66, 0.16, 0.46, 0.13, 0.42), C.metal);
      farFirst([
        [box(bot, 0, 0.67, -0.62, 0.94, 0.3, 0.56), C.accent], [box(bot, 0, 0.8, 0.78, 0.16, 0.56, 0.12), C.metal],
        [box(bot, 0, 1.2, 0.8, 0.6, 0.4, 0.3), C.robot], [box(bot, 0, 1.2, 0.98, 0.24, 0.24, 0.08), C.lens],
      ]);
    };
    [
      { d: depth([px, 0.5, pz]), go: robot },
      { d: depth([0.5, 0.5, 0.1]), go: () => solid(box(same, 0.5, 0.5, 0.1, 1, 1, 1), C.accent) },
      { d: depth([-0.9, 0.35, -0.2]), go: () => solid(box(same, -0.9, 0.35, -0.2, 0.7, 0.7, 0.7), C.robot) },
    ].sort((a, b) => a.d - b.d).forEach((o) => o.go());

    // ---- part names along the top, each with a line to its part
    const names: [string, Vec][] = [["Motors", [-0.92, 0.4, -0.58]], ["ESP32 board", [0, 0.73, 0.16]], ["Camera", [0, 1.42, 0.8]], ["Line sensors", [0, 0.22, 1.15]]];
    const slots = [0.13, 0.4, 0.64, 0.87];
    g.font = `700 ${w < 480 ? 13 : 16}px ${getComputedStyle(canvas).fontFamily}`;
    g.textAlign = "center"; g.textBaseline = "top"; g.strokeStyle = g.fillStyle = C.ink; g.lineWidth = 1.5;
    names.map(([name, p]) => ({ name, at: project(bot(p)) })).sort((a, b) => a.at[0] - b.at[0]).forEach(({ name, at }, i) => {
      const x = w * slots[i];
      g.beginPath(); g.moveTo(x, 26); g.lineTo(at[0], at[1]); g.stroke();
      g.beginPath(); g.arc(at[0], at[1], 4, 0, 7); g.fill();
      g.fillText(name, x, 4);
    });
  }

  function tick(now: number) {
    t += Math.min(50, now - (last || now)) * 0.00045;
    last = now;
    draw();
    frame = requestAnimationFrame(tick);
  }
  /** Animates only while running and visible, so it costs nothing further down the page. */
  function update() {
    const go = running && onScreen;
    if (go && !frame) { last = 0; frame = requestAnimationFrame(tick); }
    if (!go && frame) { cancelAnimationFrame(frame); frame = 0; }
  }

  const down = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY, yaw, pitch }; canvas.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    yaw = drag.yaw - (e.clientX - drag.x) * 0.008;
    pitch = Math.max(0.4, Math.min(1.2, drag.pitch + (e.clientY - drag.y) * 0.005));
    draw();
  };
  const up = () => { drag = null; };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  const resize = new ResizeObserver(draw);
  resize.observe(canvas);
  const visible = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; update(); });
  visible.observe(canvas);
  document.fonts?.ready.then(draw);

  return {
    setRunning(on) { running = on; update(); },
    turn(by) { yaw += by; draw(); },
    destroy() {
      running = false; update();
      resize.disconnect(); visible.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
    },
  };
}

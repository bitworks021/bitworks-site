"use client";
import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Hand, Loader2, ShieldCheck } from "lucide-react";

const TASKS = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.34";
const MODEL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const LINKS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];

type Pt = { x: number; y: number; z: number };
type Landmarker = { detectForVideo: (v: HTMLVideoElement, t: number) => { landmarks: Pt[][]; handedness: { categoryName: string }[][] }; close: () => void };

/** Counts raised fingers from the 21 hand points (same idea students code in Class 6). */
function countFingers(p: Pt[], side: string) {
  let n = 0;
  const thumbOut = side === "Right" ? p[4].x < p[3].x : p[4].x > p[3].x;   // video is mirrored
  if (thumbOut) n++;
  for (const [tip, pip] of [[8, 6], [12, 10], [16, 14], [20, 18]]) if (p[tip].y < p[pip].y) n++;
  return n;
}

/**
 * Live "try AI now" demo for the landing page. Runs Google MediaPipe entirely in
 * the visitor's browser; nothing is uploaded. Starts only when the visitor clicks.
 */
export function HandDemo() {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stop = useRef<() => void>(() => {});
  const [status, setStatus] = useState<"idle" | "loading" | "live" | "denied" | "error">("idle");
  const [fingers, setFingers] = useState<number | null>(null);

  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; stop.current(); };
  }, []);

  async function start() {
    setStatus("loading");
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" }, audio: false });
      const v = video.current;
      if (!mounted.current || !v) { stream.getTracks().forEach((t) => t.stop()); return; }
      v.srcObject = stream;
      await v.play();
      const vision = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${TASKS}/vision_bundle.mjs`);
      const files = await vision.FilesetResolver.forVisionTasks(`${TASKS}/wasm`);
      const lm: Landmarker = await vision.HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: MODEL, delegate: "GPU" }, runningMode: "VIDEO", numHands: 2,
      });
      // The visitor may have left the page while the model was downloading.
      const liveStream = stream;
      const cleanup = () => { lm.close(); liveStream.getTracks().forEach((t) => t.stop()); };
      const ctx = canvas.current?.getContext("2d");
      if (!mounted.current || !ctx) { cleanup(); return; }
      setStatus("live");
      let raf = 0, last = -1;
      const loop = () => {
        const c = canvas.current;
        if (!c) { cancelAnimationFrame(raf); return; }
        raf = requestAnimationFrame(loop);
        if (v.currentTime === last) return;
        last = v.currentTime;
        c.width = v.videoWidth; c.height = v.videoHeight;
        ctx.clearRect(0, 0, c.width, c.height);
        const res = lm.detectForVideo(v, performance.now());
        let total = 0;
        res.landmarks.forEach((pts, i) => {
          total += countFingers(pts, res.handedness[i]?.[0]?.categoryName ?? "Right");
          ctx.lineWidth = 4; ctx.strokeStyle = "rgba(255,255,255,.85)";
          for (const [a, b] of LINKS) { ctx.beginPath(); ctx.moveTo(pts[a].x * c.width, pts[a].y * c.height); ctx.lineTo(pts[b].x * c.width, pts[b].y * c.height); ctx.stroke(); }
          pts.forEach((p, j) => { ctx.beginPath(); ctx.fillStyle = [4, 8, 12, 16, 20].includes(j) ? "#ff6b4a" : "#7c6cff"; ctx.arc(p.x * c.width, p.y * c.height, j % 4 === 0 ? 7 : 5, 0, 7); ctx.fill(); });
        });
        setFingers(res.landmarks.length ? total : null);
      };
      loop();
      stop.current = () => { cancelAnimationFrame(raf); cleanup(); };
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      if (!mounted.current) return;
      setStatus((e as Error)?.name === "NotAllowedError" ? "denied" : "error");
    }
  }

  function end() { stop.current(); stop.current = () => {}; setStatus("idle"); setFingers(null); }

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[28px] border border-white/10 bg-[#0f0d24] shadow-lift">
      <video ref={video} playsInline muted className={`absolute inset-0 size-full -scale-x-100 object-cover ${status === "live" ? "opacity-100" : "opacity-0"}`} />
      <canvas ref={canvas} className="absolute inset-0 size-full -scale-x-100 object-cover" aria-hidden />

      {status !== "live" && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-white">
          <div className="dotgrid absolute inset-0 opacity-20" aria-hidden />
          <div className="absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-[#7c6cff]/40 to-transparent animate-scan" aria-hidden />
          <div className="relative max-w-xs">
            <div className="mx-auto mb-4 grid size-16 place-items-center rounded-2xl bg-white/10 animate-float"><Hand className="size-8" /></div>
            <h3 className="font-display text-2xl font-bold">Try real AI, right now</h3>
            <p className="mt-2 text-sm text-white/75">Show your hand and the AI finds 21 points and counts your fingers. It runs in your browser; nothing is uploaded.</p>
            {status === "denied" && <p className="mt-3 text-sm text-amber-300">Camera permission was blocked. Allow it in the address bar to try.</p>}
            {status === "error" && <p className="mt-3 text-sm text-amber-300">This browser couldn&apos;t start the demo. Try Chrome or Edge.</p>}
            <button onClick={start} disabled={status === "loading"}
              className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 font-semibold text-[#14132b] transition hover:scale-[1.03] disabled:opacity-70">
              {status === "loading" ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
              {status === "loading" ? "Loading the AI model…" : "Turn on camera"}
            </button>
          </div>
        </div>
      )}

      {status === "live" && (
        <>
          <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-black/45 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">
            <span className="size-2 animate-pulse rounded-full bg-red-500" /> LIVE · on-device AI
          </div>
          <button onClick={end} className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur hover:bg-black/60">
            <CameraOff className="size-3.5" /> Stop
          </button>
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-black/70 to-transparent p-5 text-white">
            <div aria-live="polite">
              <p className="text-xs uppercase tracking-wider text-white/70">Fingers up</p>
              <p className="font-display text-6xl font-extrabold tabular-nums">{fingers ?? "–"}</p>
            </div>
            <p className="flex max-w-[12rem] items-center gap-1.5 text-right text-xs text-white/75"><ShieldCheck className="size-4 shrink-0" /> Video stays on this device</p>
          </div>
        </>
      )}
    </div>
  );
}

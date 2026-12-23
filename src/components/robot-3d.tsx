"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createRobotScene, type RobotScene } from "@/lib/robot-scene";

const QUERY = "(prefers-reduced-motion: reduce)";
const subscribe = (cb: () => void) => {
  const mq = matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

/** The 3D line-following robot. Drag it, or use the buttons, to turn the view. */
export function Robot3D() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<RobotScene | null>(null);
  const still = useSyncExternalStore(subscribe, () => matchMedia(QUERY).matches, () => true);
  const [choice, setChoice] = useState<boolean | null>(null);   // the visitor's own Drive / Pause
  const running = choice ?? !still;

  useEffect(() => {
    if (!canvas.current) return;
    const s = createRobotScene(canvas.current);
    scene.current = s;
    return () => { s.destroy(); scene.current = null; };
  }, []);
  useEffect(() => scene.current?.setRunning(running), [running]);

  const button = "min-h-11 rounded-full border-2 border-ink px-4 text-[15px] font-bold transition hover:bg-ink hover:text-white";
  return (
    <div>
      <canvas ref={canvas} role="img" aria-label="3D robot with an ESP32 board, camera, line sensors and motors, following a black line round a track."
        className="block h-[340px] w-full cursor-grab touch-pan-y active:cursor-grabbing sm:h-[460px]" />
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => scene.current?.turn(0.35)} className={button}>Turn left</button>
        <button type="button" onClick={() => setChoice(!running)} className={button}>{running ? "Pause" : "Drive"}</button>
        <button type="button" onClick={() => scene.current?.turn(-0.35)} className={button}>Turn right</button>
      </div>
    </div>
  );
}

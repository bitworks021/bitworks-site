"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Code2, Brain, FlaskConical, HeartHandshake } from "lucide-react";
import clsx from "clsx";
import { classMeta, type Grade } from "@/lib/config";

const STRANDS = [
  { key: "C", name: "Coding", icon: Code2, color: "#6366f1",
    steps: { 3: "Blocks: connect speech, text and chatbots", 4: "Blocks: connect, run, see the answer", 5: "Python: variables, loops, lists, functions, files", 6: "Event-driven code: update() every frame, state machines", 7: "Bigger programs: functions, error handling, data tables", 8: "Classes, recursion and algorithms – and how fast they are" } },
  { key: "L", name: "How AI learns", icon: Brain, color: "#06b6d4",
    steps: { 3: "How speech, text and chatbots use AI pipelines", 4: "Rules vs learning, teaching with photos", 5: "Pre-trained neural networks, confidence, thresholds", 6: "Hand landmarks, and code your own nearest-neighbour model", 7: "k-NN on pixels and a mini language model you build", 8: "Neurons, backpropagation, convolution, attention and RAG – coded from scratch" } },
  { key: "D", name: "Data & testing", icon: FlaskConical, color: "#f59e0b",
    steps: { 3: "Try examples, compare answers and spot mistakes", 4: "More, better photos; spotting an AI that only guesses", 5: "Train vs test split, accuracy %, fair experiments", 6: "Accuracy per gesture, confusion tables, conditions", 7: "Scorecards, unbalanced data → bias, fairness audits", 8: "Confusion matrices, precision & recall, cross-validation, overfitting" } },
  { key: "R", name: "Responsible AI", icon: HeartHandshake, color: "#10b981",
    steps: { 3: "Ask before using someone’s voice or words", 4: "Photos belong to people; is the AI always right?", 5: "Consent camera, privacy, see and delete your data", 6: "Privacy by design, fairness between people", 7: "Ethics vote, hallucinations, honest use of GenAI", 8: "Prompt injection, bias in data, privacy with noise, model cards" } },
] as const;

export function StrandExplorer() {
  const [active, setActive] = useState(0);
  const s = STRANDS[active];
  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <div role="tablist" aria-label="Learning strands" className="flex gap-2 overflow-x-auto lg:flex-col">
        {STRANDS.map((x, i) => (
          <button key={x.key} role="tab" aria-selected={i === active} aria-controls="strand-panel" onClick={() => setActive(i)}
            className={clsx("flex shrink-0 items-center gap-3 rounded-2xl border px-4 py-3 text-left font-semibold transition",
              i === active ? "border-transparent bg-elev shadow-soft" : "border-line text-ink-2 hover:bg-elev")}>
            <span className="grid size-9 place-items-center rounded-xl" style={{ background: `color-mix(in oklab, ${x.color} 16%, transparent)`, color: x.color }}><x.icon className="size-5" /></span>
            {x.name}
          </button>
        ))}
      </div>
      <div id="strand-panel" role="tabpanel" className="relative">
        <div className="absolute left-[22px] top-4 bottom-4 w-0.5 bg-line sm:left-1/2" aria-hidden />
        <ol className="space-y-4">
          {([3, 4, 5, 6, 7, 8] as Grade[]).map((g, i) => (
            <motion.li key={`${s.key}-${g}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}
              className={clsx("relative flex items-start gap-4 sm:w-1/2", i % 2 ? "sm:ml-auto sm:pl-8" : "sm:flex-row-reverse sm:pr-8 sm:text-right")}>
              <span className="relative z-10 grid size-11 shrink-0 place-items-center rounded-full text-sm font-bold text-white shadow-soft sm:absolute sm:top-2"
                style={{ background: classMeta[g].color, [i % 2 ? "left" : "right"]: "-22px" } as React.CSSProperties}>{g}</span>
              <div className="card flex-1 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: classMeta[g].color }}>Class {g}</p>
                <p className="mt-1 font-medium">{s.steps[g]}</p>
              </div>
            </motion.li>
          ))}
        </ol>
      </div>
    </div>
  );
}

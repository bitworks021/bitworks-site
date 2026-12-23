import "server-only";
import { cache } from "react";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import type { Grade } from "@/lib/config";

export type Course = { grade: Grade; slug: string; title: string; tagline: string; description: string; lab_name: string; price_paise: number; is_active: boolean };

// Used only until the database is connected (same values as supabase/seed.sql).
export const FALLBACK: Course[] = [
  { grade: 3, slug: "class-3", title: "Class 3 · What can AI do with words and sounds?", tagline: "Meet AI through speech, text and chatbots", description: "Connect blocks into AI pipelines, use speech and text, and build chatbots that respond. Learn how computers hear, read, understand and speak without writing code.", lab_name: "AI Starter IDE", price_paise: 199900, is_active: true },
  { grade: 4, slug: "class-4", title: "Class 4 · What is AI?", tagline: "Teach a computer to see, no typing needed", description: "Build vision models with blocks. Learn the difference between rules and learning, teach the AI with your own photos and find out why it sometimes fails.", lab_name: "AI Vision Studio", price_paise: 199900, is_active: true },
  { grade: 5, slug: "class-5", title: "Class 5 · Python that sees faces", tagline: "Real Python + computer vision", description: "Learn Python properly, then build face detection, face-to-name recognition, emotion and mask projects, and test them like an AI scientist.", lab_name: "AI Vision Code Lab", price_paise: 249900, is_active: true },
  { grade: 6, slug: "class-6", title: "Class 6 · Hands, gestures & teaching AI", tagline: "Code games you control with your hands", description: "Event-driven Python with hand tracking: finger counters, air drawing, gesture games, and your own nearest-neighbour model.", lab_name: "AI Gesture Studio", price_paise: 249900, is_active: true },
  { grade: 7, slug: "class-7", title: "Class 7 · Building & judging real AI", tagline: "From face ID to your own language model", description: "Face recognition, ID verification, body pose, objects, voice, a mini language model, fairness audits and responsible AI.", lab_name: "AI Vision Pro", price_paise: 299900, is_active: true },
  { grade: 8, slug: "class-8", title: "Class 8 · Build the brain", tagline: "Code neural networks, search engines and chatbots from scratch", description: "Build a neuron, a neural network, convolution filters, a tokenizer and a RAG chatbot in plain Python, test them with confusion matrices and cross-validation, and audit them for bias, privacy and safety.", lab_name: "AI Vision Pro 8", price_paise: 299900, is_active: true },
];

export const getCourses = cache(async (): Promise<Course[]> => {
  if (!env.isConfigured()) return FALLBACK;
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("courses").select("*").order("grade");
    return (data as Course[])?.length ? (data as Course[]) : FALLBACK;
  } catch {
    return FALLBACK;
  }
});

export async function getCourse(grade: Grade) {
  return (await getCourses()).find((c) => c.grade === grade) ?? null;
}

export type Curriculum = {
  bigQuestion: string;
  outcomes: { strand: "C" | "L" | "D" | "R"; text: string }[];
  units: { title: string; lessons: { n: string; title: string; experiments: string; strands: string[]; goal: string }[] }[];
  extensions: string;
};

export const getCurriculum = cache(async (grade: Grade): Promise<Curriculum | null> => {
  try {
    const all = JSON.parse(await readFile(join(process.cwd(), "lab-content", "curriculum.json"), "utf8"));
    return all[grade] ?? null;
  } catch {
    return null;
  }
});

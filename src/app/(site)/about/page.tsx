import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About us",
  description: "BITworks teaches AI and robotics to school children in Classes 3 to 8 by having them build, code and test real projects.",
};

const wrap = "mx-auto max-w-7xl px-4 sm:px-6";
const heading = "text-balance text-[34px] font-extrabold leading-[1.05] sm:text-5xl";
const pill = "inline-block rounded-full px-7 py-3.5 font-bold transition";

const BELIEFS = [
  ["Make it fun to start", "A game you play with your hands, or a robot that stops for a ball, gives a child a reason to learn the code behind it."],
  ["Keep each step small", "Children begin with blocks and move to Python in Class 5. Every new idea builds on one they have already used."],
  ["Show how it really works", "By Class 8, students code a neural network themselves. They also find out where AI goes wrong, and why."],
  ["Use AI with care", "In the AI labs, camera pictures stay on the student's own computer. Children learn to ask before using anyone's photo."],
];

/** Photos: add them to /public and show them beside the name. */
const TEACHERS = [
  {
    name: "Sai Saandeep",
    role: "Robotics and electronics",
    about: "Sai Saandeep has more than 10 years of experience in robotics and electronics, and is a director at Vishishta Innovators, Guntur.",
    work: ["Taught as visiting faculty at the National Institute of Design", "Led a workshop on embedded systems and IoT for faculty at JNTU Kakinada"],
  },
];

export default function AboutPage() {
  return (
    <div className="text-lg">
      <section className="bg-sun">
        <div className={`${wrap} py-[72px]`}>
          <h1 className="max-w-[900px] text-balance text-[42px] font-extrabold leading-none sm:text-6xl xl:text-[68px]">Children learn AI best by building it</h1>
          <p className="mt-6 max-w-[640px] text-xl">BITworks teaches AI and robotics to school children in Classes 3 to 8. They train a computer with their own examples, wire up a robot, and test what they made.</p>
        </div>
      </section>

      <section className="bg-elev">
        <div className={`${wrap} grid gap-x-16 gap-y-6 py-[72px] lg:grid-cols-[1fr_1.6fr]`}>
          <h2 className={heading}>Our story</h2>
          <div className="grid max-w-[680px] gap-4 text-xl">
            <p>We started BITworks in Guntur in 2026 to teach AI and robotics to school children in a practical, innovative and engaging way.</p>
            <p>Children already talk to AI and see robots in videos. Few get to open one up and find out how it works.</p>
            <p>So our classes start with something to make. In the AI labs, that can be a program that counts fingers or recognises a face. In robotics, it is a small robot with an ESP32 board that follows a line, drives a route or spots an object.</p>
            <p>When it doesn&apos;t work the first time, they look for the reason and fix it. That is where much of the learning happens.</p>
          </div>
        </div>
      </section>

      <section className="bg-brand text-white">
        <div className={`${wrap} grid gap-x-16 gap-y-12 py-[72px] md:grid-cols-2`}>
          <div><h2 className="text-[28px] font-bold leading-tight text-sun">Our mission</h2><p className="mt-3 text-balance text-2xl font-semibold leading-snug sm:text-[32px]">Help every student build working AI and robotics projects, and explain how they work.</p></div>
          <div><h2 className="text-[28px] font-bold leading-tight text-sun">Our vision</h2><p className="mt-3 text-balance text-2xl font-semibold leading-snug sm:text-[32px]">Children who grow up making technology, and asking good questions about it.</p></div>
        </div>
      </section>

      <section className="bg-elev">
        <div className={`${wrap} py-[72px]`}>
          <h2 className={heading}>What we believe in</h2>
          <dl className="mt-9 grid gap-x-16 gap-y-8 md:grid-cols-2">
            {BELIEFS.map(([name, text]) => <div key={name}><dt className="text-[26px] font-bold leading-tight">{name}</dt><dd className="mt-2 max-w-[520px]">{text}</dd></div>)}
          </dl>
        </div>
      </section>

      <section id="teachers" className="scroll-mt-16 bg-bg">
        <div className={`${wrap} grid gap-x-16 gap-y-6 py-[72px] lg:grid-cols-[1fr_1.6fr]`}>
          <h2 className={heading}>Who teaches</h2>
          {TEACHERS.map((t) => (
            <article key={t.name} className="max-w-[680px] lg:col-start-2">
              <h3 className="text-[32px] font-bold leading-tight">{t.name}</h3>
              <p className="font-semibold text-brand">{t.role}</p>
              <p className="mt-4 text-xl">{t.about}</p>
              <ul className="mt-4 list-disc space-y-1 pl-5">{t.work.map((w) => <li key={w}>{w}</li>)}</ul>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-sun">
        <div className={`${wrap} py-[72px]`}>
          <h2 className={heading}>Have a question for us?</h2>
          <p className="mt-3 max-w-[560px] text-xl">Tell us your child&apos;s class and what they enjoy, and we&apos;ll help you choose.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/contact" className={`${pill} border-2 border-ink bg-ink text-white hover:border-brand hover:bg-brand`}>Contact us</Link>
            <Link href="/courses" className={`${pill} border-2 border-ink hover:bg-ink hover:text-white`}>See the courses</Link>
          </div>
        </div>
      </section>
    </div>
  );
}

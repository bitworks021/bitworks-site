import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { site, siteUrl } from "@/lib/config";

export const metadata: Metadata = {
  title: "AI and robotics classes for children in Guntur",
  description: "BITworks teaches AI and robotics to school children in Guntur, Classes 3 to 8. See what they build, who teaches, and how to choose the right AI school for your child.",
};

const wrap = "mx-auto max-w-7xl px-4 sm:px-6";
const heading = "text-balance text-[34px] font-extrabold leading-[1.05] sm:text-5xl";
const pill = "inline-block rounded-full border-2 border-ink px-7 py-3.5 font-bold transition";

const CHECKS = [
  ["Will my child build something?", "Ask to see a finished student project. At BITworks, children train their own AI programs and build robots with sensors and motors."],
  ["Who is teaching?", "Ask about the teacher's own work in the subject. You can read about our robotics teacher on the About page."],
  ["Does it suit their class?", "A Class 4 child and a Class 8 child need different lessons. Ours begin with blocks, move to Python in Class 5 and reach neural networks in Class 8."],
  ["Do they learn to use AI safely?", "Ask what happens to your child's photos. In our AI labs, camera pictures stay on the student's own computer."],
];

export default function GunturPage() {
  return (
    <div className="text-lg">
      <JsonLd data={{ "@type": "EducationalOrganization", "@id": `${siteUrl}/#school`, name: site.name, url: `${siteUrl}/`, areaServed: { "@type": "City", name: "Guntur" } }} />
      <section className="bg-sun">
        <div className={`${wrap} py-[72px]`}>
          <h1 className="max-w-[900px] text-balance text-[42px] font-extrabold leading-none sm:text-6xl xl:text-[68px]">AI and robotics classes for children in Guntur</h1>
          <p className="mt-6 max-w-[640px] text-xl">BITworks teaches school children in Classes 3 to 8 to write AI programs and build robots. Courses can be in person, live online or recorded. Ask us which are open now.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/contact" className={`${pill} bg-ink text-white hover:border-brand hover:bg-brand`}>Ask about classes</Link>
            <Link href="/courses" className={`${pill} hover:bg-ink hover:text-white`}>See the courses</Link>
          </div>
        </div>
      </section>

      <section className="bg-brand text-white">
        <div className={`${wrap} grid gap-x-16 gap-y-12 py-[72px] md:grid-cols-2`}>
          <div><h2 className={heading}>AI labs</h2><p className="mt-4 max-w-[520px] text-xl">Children teach a computer with their own examples. They go on to write Python that finds faces, reads hand gestures and answers questions.</p><Link href="/#ai" className="mt-4 inline-block font-bold text-sun underline underline-offset-4">See what each class learns</Link></div>
          <div><h2 className={heading}>Robotics</h2><p className="mt-4 max-w-[520px] text-xl">Children build robots that follow a line, drive a planned path and detect objects, using an ESP32 board, sensors, motors and a camera.</p><Link href="/#robotics" className="mt-4 inline-block font-bold text-sun underline underline-offset-4">See the robots</Link></div>
        </div>
      </section>

      <section className="bg-elev">
        <div className={`${wrap} py-[72px]`}>
          <h2 className={`${heading} max-w-[800px]`}>How to choose the best AI school for your child in Guntur</h2>
          <p className="mt-4 max-w-[620px] text-xl">Put these four questions to any school you are considering, including us.</p>
          <dl className="mt-9 grid gap-x-16 gap-y-8 md:grid-cols-2">
            {CHECKS.map(([q, a]) => <div key={q}><dt className="text-[26px] font-bold leading-tight">{q}</dt><dd className="mt-2 max-w-[520px]">{a}</dd></div>)}
          </dl>
          <Link href="/about#teachers" className="mt-9 inline-block font-bold text-brand underline underline-offset-4">Meet our teacher</Link>
        </div>
      </section>
    </div>
  );
}

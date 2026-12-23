import Link from "next/link";
import { ClassPath, type PathStop } from "@/components/class-path";
import { HandDemo } from "@/components/hand-demo";
import { Robot3D } from "@/components/robot-3d";
import { getCatalog, type CatalogCourse } from "@/lib/catalog";
import { OPENING_SOON, preview, site, siteUrl } from "@/lib/config";
import { JsonLd } from "@/components/json-ld";

const wrap = "mx-auto max-w-7xl px-4 sm:px-6";
const heading = "text-balance text-[34px] font-extrabold leading-[1.05] sm:text-5xl";
const pill = "inline-block rounded-full px-7 py-3.5 font-bold transition";

/** What each class learns. The course page, price and dates come from the catalog. */
const CLASSES: Omit<PathStop, "href" | "action">[] = [
  { n: 3, title: "AI starter", text: "Meet AI through speech, text and chatbots that you put together yourself.", question: "What is AI, and how do computers hear, read, understand and speak?", tool: "AI Starter IDE", code: "Blocks" },
  { n: 4, title: "What is AI?", text: "Teach a computer with your own photos, then find out why it sometimes gets things wrong.", question: "How can a computer learn from examples?", tool: "AI Vision Studio", code: "Blocks, no typing" },
  { n: 5, title: "Python that sees faces", text: "Learn Python properly, then build face detection and test it like a scientist.", question: "How do I write Python that sees, and how do I know if it works?", tool: "AI Vision Code Lab", code: "Python and OpenCV" },
  { n: 6, title: "Hands and gestures", text: "Code games you control with your hands, then teach the computer a new sign.", question: "How can AI understand my hands?", tool: "AI Gesture Studio", code: "Python in the browser" },
  { n: 7, title: "Building and judging real AI", text: "Face ID, body pose and a mini language model, plus a fairness check on each.", question: "How are real AI systems built and checked, and should we build them?", tool: "AI Vision Pro", code: "Python in the browser" },
  { n: 8, title: "Build the brain", text: "Code a neural network, an image filter and a chatbot from scratch.", question: "How does an AI actually learn, and how do we keep it safe?", tool: "AI Vision Pro 8", code: "Python in the browser" },
];

const MODES = [
  ["In person", "Build at the bench with the trainer beside you."],
  ["Online, live", "Join at a fixed time and ask questions as you go."],
  ["Online, recorded", "Watch any time, pause and repeat the hard parts."],
];

const QUESTIONS = [
  ["Does my child need to know coding?", "No. Classes 3 and 4 use blocks. Python is taught from the start in Class 5."],
  ["Is the camera safe to use?", "Camera video stays on your computer. Children also learn to ask before using anyone's photo."],
  ["How will I know what they learned?", "Your account shows their courses, progress, payments and access dates. Each class ends in a project they can show you."],
  ["What do we need at home?", "For AI classes, a laptop with a webcam and Chrome or Edge. Each robotics course lists its own kit."],
];

const STEPS = [
  ["Choose a course", "Check the class, timing and how it is taught."],
  ["Register your child", "It is free. A parent fills the form and gives consent."],
  ["Pay online", "UPI, card or net banking. The course opens in your account once payment is done."],
];

function stopsFor(courses: CatalogCourse[]): PathStop[] {
  return CLASSES.map((c) => {
    const course = courses.find((x) => x.grade === c.n) ?? courses.find((x) => x.slug === `class-${c.n}`);
    return course
      ? { ...c, href: `/courses/${course.slug}`, action: `See Class ${c.n}` }
      : { ...c, href: "/contact", action: `Ask about Class ${c.n}` };
  });
}

export default async function Home() {
  const courses = await getCatalog();
  const robotics = courses.find((c) => /robot/i.test(`${c.slug} ${c.title}`));
  const roboticsLink = robotics
    ? { href: `/courses/${robotics.slug}`, label: "See the robotics course" }
    : { href: "/contact", label: "Ask about robotics" };

  return (
    <div className="text-lg">
      <JsonLd data={{ "@graph": [
        { "@type": "WebSite", "@id": `${siteUrl}/#website`, url: `${siteUrl}/`, name: site.name, alternateName: [site.short, "BIT Works", "BITworks AI Labs"], inLanguage: "en-IN" },
        { "@type": "EducationalOrganization", "@id": `${siteUrl}/#school`, url: `${siteUrl}/`, name: site.name, alternateName: [site.short, "BIT Works"], logo: `${siteUrl}/apple-icon.png`, email: site.supportEmail, telephone: site.supportPhone.replace(/\s/g, ""),
          description: "AI and robotics classes for school children in Classes 3 to 8.", areaServed: "IN", address: { "@type": "PostalAddress", streetAddress: site.address.street, addressLocality: site.address.city, addressRegion: site.address.state, postalCode: site.address.pin, addressCountry: "IN" }, foundingDate: "2026" },
      ] }} />
      {/* ------------------------------------------------------------ hero */}
      <section className="bg-sun">
        <div className={`${wrap} flex flex-wrap items-center gap-6 pb-12 pt-8`}>
          <div className="min-w-0 flex-[1_1_320px]">
            <h1 className="text-balance text-[42px] font-extrabold leading-none sm:text-6xl xl:text-[68px]">Build a robot. Teach it to see.</h1>
            <p className="mt-5 max-w-[480px] text-xl">BITworks teaches AI and robotics to school children in Classes 3 to 8. In our AI labs and robotics classes they write the code, wire the sensors and watch it work.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/#ai" className={`${pill} bg-brand text-white hover:bg-ink`}>Find your class</Link>
              <Link href="/#robotics" className={`${pill} border-2 border-ink hover:bg-ink hover:text-white`}>See robotics</Link>
            </div>
          </div>
          <div className="min-w-0 flex-[1_1_320px] lg:flex-[1.3_1_520px]"><Robot3D /></div>
        </div>
      </section>

      {/* ------------------------------------------------------------ ways to learn */}
      <section aria-label="Ways to learn" className="bg-ink text-white">
        <div className={`${wrap} grid gap-x-10 gap-y-6 py-8 md:grid-cols-3`}>
          {MODES.map(([name, text]) => (
            <div key={name}><h2 className="text-[26px] font-bold leading-tight text-sun">{name}</h2><p className="mt-1">{text}</p></div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------ AI classes */}
      <section id="ai" className="scroll-mt-16 bg-elev">
        <div className={`${wrap} py-[72px]`}>
          <h2 className={`${heading} max-w-[760px]`}>Follow the line from first blocks to neural networks</h2>
          <p className="mt-3 max-w-[620px]">Each class goes further than the one before. Pick yours.</p>
          <ClassPath stops={stopsFor(courses)} start={5} />
          <div className="mt-16 grid items-center gap-10 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <h2 className={heading}>Try the AI yourself</h2>
              <p className="mt-4 max-w-[480px]">Show your hand to the camera and the AI counts your fingers. Students in Class 6 learn to code this.</p>
              <Link href="/courses" className={`${pill} mt-6 bg-brand text-white hover:bg-ink`}>{preview ? "See all courses" : "See all courses and prices"}</Link>
            </div>
            <HandDemo />
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ robotics */}
      <section id="robotics" className="scroll-mt-16 bg-brand text-white">
        <div className={`${wrap} py-[72px]`}>
          <h2 className={`${heading} max-w-[720px]`}>Robotics: three robots, one ESP32 board</h2>
          <div className="mt-9 grid gap-8 md:grid-cols-3">
            <article>
              <svg viewBox="0 0 340 200" aria-hidden="true" className="block w-full rounded-3xl bg-white">
                <path d="M-10 160C70 160 70 60 160 60S260 150 350 130" fill="none" stroke="#16130a" strokeWidth="16" />
                <g transform="translate(160 60)">
                  <rect x="-38" y="-24" width="76" height="48" rx="10" fill="#1740e0" />
                  {[[-26, -32], [8, -32], [-26, 22], [8, 22]].map(([x, y]) => <rect key={`${x} ${y}`} x={x} y={y} width="20" height="10" rx="3" fill="#16130a" />)}
                  <rect x="36" y="-18" width="10" height="36" rx="3" fill="#f2502c" />
                </g>
              </svg>
              <h3 className="mt-4 text-[28px] font-bold leading-tight">Line follower</h3>
              <p className="mt-1.5">Line sensors read the floor and the code steers the motors to stay on the line.</p>
            </article>
            <article>
              <svg viewBox="0 0 340 200" aria-hidden="true" className="block w-full rounded-3xl bg-sun">
                <path d="M40 165V100H150V45H290" fill="none" stroke="#16130a" strokeWidth="6" strokeDasharray="14 12" />
                <circle cx="40" cy="165" r="11" fill="#16130a" /><circle cx="150" cy="100" r="11" fill="#16130a" />
                <path d="M290 70V22l30 12-30 12" fill="#f2502c" stroke="#16130a" strokeWidth="5" strokeLinejoin="round" />
                <g transform="translate(92 100)"><rect x="-30" y="-21" width="60" height="42" rx="9" fill="#1740e0" /><path d="M-8 -10L10 0L-8 10Z" fill="#fff" /></g>
              </svg>
              <h3 className="mt-4 text-[28px] font-bold leading-tight">Path follower</h3>
              <p className="mt-1.5">Plan a route, send it over Wi-Fi or Bluetooth, and the robot drives it turn by turn.</p>
            </article>
            <article>
              <svg viewBox="0 0 340 200" aria-hidden="true" className="block w-full rounded-3xl bg-white">
                <path d="M74 100L330 30V170Z" fill="#ffc629" />
                <rect x="22" y="68" width="62" height="64" rx="12" fill="#1740e0" />
                <circle cx="72" cy="100" r="19" fill="#16130a" /><circle cx="77" cy="94" r="6" fill="#fff" />
                <circle cx="242" cy="104" r="34" fill="#f2502c" />
                <path d="M196 78V58H216M268 58H288V78M288 130V150H268M216 150H196V130" fill="none" stroke="#16130a" strokeWidth="6" />
              </svg>
              <h3 className="mt-4 text-[28px] font-bold leading-tight">Object detector</h3>
              <p className="mt-1.5">A camera spots what is in front, and the robot decides whether to stop, turn or follow.</p>
            </article>
          </div>
          <p className="mt-9 text-xl"><strong>What they work with:</strong> ESP32 microcontroller, sensors, motors, Wi-Fi module, Bluetooth module and camera.</p>
          <Link href={roboticsLink.href} className={`${pill} mt-6 bg-sun text-ink hover:bg-white`}>{roboticsLink.label}</Link>
        </div>
      </section>

      {/* ------------------------------------------------------------ parents */}
      <section id="parents" className="scroll-mt-16 bg-elev">
        <div className={`${wrap} grid gap-x-16 gap-y-10 py-[72px] lg:grid-cols-[1fr_1.6fr]`}>
          <h2 className={heading}>What parents ask us first</h2>
          <dl className="grid gap-5">
            {QUESTIONS.map(([q, a]) => <div key={q}><dt className="text-[21px] font-bold">{q}</dt><dd className="mt-0.5">{a}</dd></div>)}
          </dl>
        </div>
      </section>

      {/* ------------------------------------------------------------ enrol */}
      <section className="bg-sun">
        <div className={`${wrap} py-[72px]`}>
          <h2 className={heading}>Enrol in three steps</h2>
          <ol className="mt-7 grid gap-x-10 gap-y-6 md:grid-cols-3">
            {STEPS.map(([name, text]) => <li key={name}><h3 className="text-[22px] font-bold">{name}</h3><p>{text}</p></li>)}
          </ol>
          <Link href={preview ? OPENING_SOON.href : "/register"} className={`${pill} mt-8 bg-ink text-xl text-white hover:bg-brand`}>{preview ? OPENING_SOON.label : "Register free"}</Link>
        </div>
      </section>
    </div>
  );
}

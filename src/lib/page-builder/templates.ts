import type { CatalogCourse } from "@/lib/catalog";
import type { PageData, PageItem, PageTemplateInfo } from "./types";

/** Templates that come with the website. Admins add their own with "Save as template" in the editor. */
export const BUILT_IN: (PageTemplateInfo & { for: "course" | "page" | "both" })[] = [
  { id: "robotics", name: "Robotics course", description: "3D robot, what they build, the parts in the kit, lesson plan, price and questions.", for: "course" },
  { id: "ai-class", name: "AI class", description: "What students will be able to do, the full lesson plan, what’s included, price and questions.", for: "course" },
  { id: "workshop", name: "Short workshop", description: "One short page: dates, what happens, what to bring and the price.", for: "course" },
  { id: "info", name: "Information page", description: "A banner, text, a picture with text and a closing button. For “About us”, events or news.", for: "page" },
  { id: "courses", name: "Courses landing page", description: "A banner with the robot, cards and the live course list. For a campaign or a school.", for: "page" },
  { id: "blank", name: "Blank page", description: "Start with nothing and add your own blocks.", for: "both" },
];

const noPicture = { src: "", alt: "" };
const enrol = { buttonKind: "enrol", buttonLabel: "", buttonHref: "" };
const none = { buttonKind: "none", buttonLabel: "", buttonHref: "" };
const link = (buttonLabel: string, buttonHref: string) => ({ buttonKind: "link", buttonLabel, buttonHref });

function blocks(id: string, title: string, c: CatalogCourse | null): [string, Record<string, unknown>][] {
  const banner = (visual: string, tone: string, extra = {}) => ["Banner", {
    eyebrow: c?.subtitle ?? "", title, text: c?.summary ?? "", visual, image: noPicture, showFacts: c ? "yes" : "no", tone, ...enrol, ...extra,
  }] as [string, Record<string, unknown>];
  const price = (tone: string): [string, Record<string, unknown>] => ["Price", { title: "", course: "", showIncluded: "yes", tone }];
  const plan = (t: string): [string, Record<string, unknown>] => ["LessonPlan", { title: t, source: "course", items: [], tone: "white" }];
  const faqs: [string, Record<string, unknown>] = ["Questions", { title: "Questions parents ask", source: "course", items: [], tone: "paper" }];
  const list = (t: string, source: string, tone: string): [string, Record<string, unknown>] => ["Checklist", { title: t, source, items: [], tone }];
  const closing: [string, Record<string, unknown>] = ["CallToAction", { title: `Ready to join ${title}?`, text: "", tone: "ink", ...enrol }];

  if (id === "robotics") return [
    banner("robot", "sun"),
    ["Cards", { title: "What they build", tone: "paper", items: [
      { icon: "〰️", title: "Line follower", text: "Sensors under the robot read a black line and keep it on the track.", href: "" },
      { icon: "🧭", title: "Path follower", text: "The robot drives a planned route and makes its own turns.", href: "" },
      { icon: "📷", title: "Object detection", text: "A camera lets the robot notice what is in front of it and react.", href: "" },
    ] }],
    ["Checklist", { title: "The parts they work with", source: "own", tone: "white", items: ["ESP32 microcontroller", "Sensors", "Camera", "Wi-Fi module", "Bluetooth module"].map((text) => ({ text })) }],
    plan("Lesson plan"), list("What students need", "requirements", "paper"), price("sun"), faqs, closing,
  ];
  if (id === "ai-class") return [banner("none", "blue"), list("What students will be able to do", "outcomes", "paper"), plan("Full lesson plan"), list("What students need", "requirements", "paper"), price("sun"), faqs, closing];
  if (id === "workshop") return [banner("image", "sun"), list("What students will be able to do", "outcomes", "paper"), plan("What happens"), list("What to bring", "requirements", "paper"), price("sun")];
  if (id === "info") return [
    banner("none", "sun", none), ["Text", { title: "", body: "<p>Write here.</p>", tone: "paper" }],
    ["PhotoText", { title: "Your heading", body: "<p>Write here.</p>", image: noPicture, side: "left", tone: "white", ...none }],
    ["CallToAction", { title: "Have a question?", text: "", tone: "ink", ...link("Contact us", "/contact") }],
  ];
  if (id === "courses") return [
    banner("robot", "sun", link("See our courses", "/courses")),
    ["Cards", { title: "What students learn", tone: "paper", items: [
      { icon: "🤖", title: "Robotics", text: "Build a robot that follows a line, follows a path and sees objects.", href: "" },
      { icon: "🧠", title: "AI", text: "Teach a computer with pictures, then test it and find its mistakes.", href: "" },
    ] }],
    ["CourseList", { title: "Our courses", tone: "white" }],
    ["CallToAction", { title: "Not sure which course fits?", text: "Write to us and we will help you choose.", tone: "ink", ...link("Contact us", "/contact") }],
  ];
  return [];
}

export function buildTemplate(id: string, title: string, course: CatalogCourse | null): PageData {
  const content: PageItem[] = blocks(id, title, course).map(([type, props], i) => ({ type, props: { id: `${type}-start-${i}`, ...props } }));
  return { root: { props: { title, description: (course?.subtitle || course?.summary || "").slice(0, 300) } }, content };
}

/** A saved template keeps its blocks; its first banner takes the name of the new page. */
export function fillSaved(data: PageData, title: string, course: CatalogCourse | null): PageData {
  let done = false;
  const content = data.content.map((b) => {
    if (b.type !== "Banner" || done) return b;
    done = true;
    return { ...b, props: { ...b.props, title, ...(course ? { eyebrow: course.subtitle, text: course.summary } : {}) } };
  });
  return { root: { props: { title, description: (course?.subtitle ?? "").slice(0, 300) } }, content };
}

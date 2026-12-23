import type { Config, Field, Fields } from "@puckeditor/core";
import type { ReactNode } from "react";
import * as B from "@/components/page-blocks";
import type { ButtonProps, PageRoot, Picture, Tone } from "./types";

type Slot = { type: string; props: { id: string } }[];
type Blocks = {
  Banner: B.BannerProps; Text: B.TextProps; PhotoText: B.PhotoTextProps; Picture: B.PictureProps; Gallery: B.GalleryProps; Video: B.VideoProps;
  Cards: B.CardsProps; LessonPlan: B.LessonPlanProps; Checklist: B.ChecklistProps; Questions: B.QuestionsProps;
  Price: B.PriceProps; CourseList: B.CourseListProps; CallToAction: B.CallToActionProps; Button: B.ButtonBlockProps;
  Columns: { layout: B.ColumnsView["layout"]; tone: Tone; left: Slot; middle: Slot; right: Slot };
};
export type BlockName = keyof Blocks;
export type PageConfig = Config<{ components: Blocks; root: PageRoot }>;

/** Fields that need the browser (picture upload, link suggestions). The live page never draws fields, so it leaves them out. */
export type EditorFields = { image: Field<Picture>; link: Field<string>; courses: { id: string; title: string }[]; onCoursePage: boolean };

const tone: Field<Tone> = { type: "select", label: "Background", options: [
  { label: "Paper", value: "paper" }, { label: "White", value: "white" }, { label: "Yellow", value: "sun" }, { label: "Black", value: "ink" }, { label: "Blue", value: "blue" },
] };
const yesNo = (label: string): Field<"yes" | "no"> => ({ type: "radio", label, options: [{ label: "Yes", value: "yes" }, { label: "No", value: "no" }] });
const title: Field<string> = { type: "text", label: "Heading", contentEditable: true };
const body: Field<ReactNode> = { type: "richtext", label: "Text", contentEditable: true, options: { heading: { levels: [2, 3] }, code: false, codeBlock: false } };
const noPicture: Picture = { src: "", alt: "" };
const noButton: ButtonProps = { buttonKind: "none", buttonLabel: "", buttonHref: "" };

/** Hides fields that the other choices make pointless, e.g. the link when the button follows the course. */
function hideUnused<P extends Record<string, unknown>>(hidden: (props: P) => (string | false | undefined)[]) {
  return (data: { props: unknown }, { fields }: { fields: Fields<P> }) => {
    const off = hidden(data.props as P);
    return Object.fromEntries(Object.entries(fields).filter(([k]) => !off.includes(k))) as Fields<P>;
  };
}
const buttonOff = (p: Partial<ButtonProps>) => [p.buttonKind === "none" && "buttonLabel", p.buttonKind !== "link" && "buttonHref"];

export function makeConfig(ed?: EditorFields): PageConfig {
  const image = ed?.image ?? ({ type: "object", objectFields: { src: { type: "text" }, alt: { type: "text" } } } as Field<Picture>);
  const link = ed?.link ?? ({ type: "text" } as Field<string>);
  const onCourse = ed?.onCoursePage ?? true;
  const source: Field<"course" | "own"> = { type: "radio", label: "Where it comes from", options: [{ label: "Course details", value: "course" }, { label: "Written here", value: "own" }] };
  const button = {
    buttonKind: { type: "select", label: "Button", options: [
      { label: "Enrol button (follows the course)", value: "enrol" }, { label: "My own link", value: "link" }, { label: "No button", value: "none" }] } as Field<ButtonProps["buttonKind"]>,
    buttonLabel: { type: "text", label: "Words on the button", placeholder: "Leave empty for the usual words" } as Field<string>,
    buttonHref: link,
  };
  const enrol: ButtonProps = onCourse ? { buttonKind: "enrol", buttonLabel: "", buttonHref: "" } : { buttonKind: "link", buttonLabel: "See our courses", buttonHref: "/courses" };
  const src = onCourse ? "course" : "own";
  const inColumns: BlockName[] = ["Text", "Picture", "Video", "Checklist", "Questions", "Price", "Button"];
  const slot = (label: string) => ({ type: "slot" as const, label, allow: inColumns });

  return {
    root: {
      fields: {
        title: { type: "text", label: "Page name (browser tab and search results)" },
        description: { type: "textarea", label: "Short description for search results" },
      },
      defaultProps: { title: "", description: "" },
      render: ({ children }) => <>{children}</>,
    },
    categories: {
      top: { title: "Top of the page", components: ["Banner"] },
      content: { title: "Words and pictures", components: ["Text", "PhotoText", "Picture", "Gallery", "Video", "Columns"] },
      lists: { title: "Lists", components: ["Cards", "LessonPlan", "Checklist", "Questions"] },
      sell: { title: "Price and buttons", components: ["Price", "CourseList", "CallToAction", "Button"] },
    },
    components: {
      Banner: {
        label: "Banner",
        fields: {
          eyebrow: { type: "text", label: "Small line above", contentEditable: true }, title, text: { type: "textarea", label: "Text", contentEditable: true },
          visual: { type: "select", label: "Beside the text", options: [{ label: "3D robot", value: "robot" }, { label: "Picture", value: "image" }, { label: "Nothing", value: "none" }] },
          image, ...button, showFacts: yesNo("Show dates, duration and how it is taught"), tone,
        },
        resolveFields: hideUnused((p) => [...buttonOff(p), p.visual !== "image" && "image", !onCourse && "showFacts"]),
        defaultProps: { eyebrow: "", title: "Your heading", text: "", visual: "robot", image: noPicture, ...enrol, showFacts: onCourse ? "yes" : "no", tone: "sun" },
        render: B.Banner,
      },
      Text: { label: "Text", fields: { title, body, tone }, defaultProps: { title: "", body: "<p>Write here.</p>", tone: "paper" }, render: B.TextBlock },
      PhotoText: {
        label: "Picture and text",
        fields: { title, body, image, side: { type: "radio", label: "Picture on the", options: [{ label: "Left", value: "left" }, { label: "Right", value: "right" }] }, ...button, tone },
        resolveFields: hideUnused((p) => buttonOff(p)),
        defaultProps: { title: "Your heading", body: "<p>Write here.</p>", image: noPicture, side: "left", ...noButton, tone: "white" },
        render: B.PhotoText,
      },
      Picture: {
        label: "Picture",
        fields: { image, caption: { type: "text", label: "Caption" }, width: { type: "radio", label: "Width", options: [{ label: "Like text", value: "text" }, { label: "Wide", value: "wide" }] } },
        defaultProps: { image: noPicture, caption: "", width: "wide" }, render: B.PictureBlock,
      },
      Gallery: {
        label: "Photo gallery",
        fields: { title, items: { type: "array", label: "Pictures", max: 24, arrayFields: { image, caption: { type: "text", label: "Caption" } }, defaultItemProps: { image: noPicture, caption: "" }, getItemSummary: (i, n) => i.caption || i.image?.alt || `Picture ${(n ?? 0) + 1}` }, tone },
        defaultProps: { title: "", items: [], tone: "paper" }, render: B.Gallery,
      },
      Video: { label: "Video (YouTube)", fields: { title, url: { type: "text", label: "YouTube link", placeholder: "https://youtu.be/…" } }, defaultProps: { title: "", url: "" }, render: B.Video },
      Cards: {
        label: "Cards",
        fields: { title, items: { type: "array", label: "Cards", max: 12, arrayFields: { icon: { type: "text", label: "Icon (an emoji)" }, title: { type: "text", label: "Title" }, text: { type: "textarea", label: "Text" }, href: link }, defaultItemProps: { icon: "", title: "New card", text: "", href: "" }, getItemSummary: (i, n) => i.title || `Card ${(n ?? 0) + 1}` }, tone },
        defaultProps: { title: "Your heading", items: [{ icon: "🤖", title: "First card", text: "", href: "" }, { icon: "📷", title: "Second card", text: "", href: "" }, { icon: "📡", title: "Third card", text: "", href: "" }], tone: "paper" },
        render: B.Cards,
      },
      LessonPlan: {
        label: "Lesson plan",
        fields: { title, source, items: { type: "array", label: "Steps", max: 40, arrayFields: { title: { type: "text", label: "Title" }, text: { type: "textarea", label: "Text" } }, defaultItemProps: { title: "New step", text: "" }, getItemSummary: (i, n) => `${(n ?? 0) + 1}. ${i.title}` }, tone },
        resolveFields: hideUnused((p) => [p.source === "course" && "items", !onCourse && "source"]),
        defaultProps: { title: "Lesson plan", source: src, items: [{ title: "First step", text: "" }], tone: "white" }, render: B.LessonPlan,
      },
      Checklist: {
        label: "Checklist",
        fields: {
          title,
          source: { type: "select", label: "Where it comes from", options: [{ label: "Written here", value: "own" }, { label: "Course: what’s included", value: "highlights" }, { label: "Course: what students will be able to do", value: "outcomes" }, { label: "Course: what students need", value: "requirements" }] },
          items: { type: "array", label: "Lines", max: 40, arrayFields: { text: { type: "text", label: "Text" } }, defaultItemProps: { text: "New line" }, getItemSummary: (i, n) => i.text || `Line ${(n ?? 0) + 1}` }, tone,
        },
        resolveFields: hideUnused((p) => [p.source !== "own" && "items", !onCourse && "source"]),
        defaultProps: { title: "What’s included", source: "own", items: [{ text: "First line" }], tone: "paper" }, render: B.Checklist,
      },
      Questions: {
        label: "Questions and answers",
        fields: { title, source, items: { type: "array", label: "Questions", max: 30, arrayFields: { q: { type: "text", label: "Question" }, a: { type: "textarea", label: "Answer" } }, defaultItemProps: { q: "New question", a: "" }, getItemSummary: (i, n) => i.q || `Question ${(n ?? 0) + 1}` }, tone },
        resolveFields: hideUnused((p) => [p.source === "course" && "items", !onCourse && "source"]),
        defaultProps: { title: "Questions", source: src, items: [{ q: "First question", a: "" }], tone: "paper" }, render: B.Questions,
      },
      Price: {
        label: "Price and enrol",
        fields: {
          title: { type: "text", label: "Heading", placeholder: "Leave empty for the course name" },
          course: { type: "select", label: "Course", options: [{ label: onCourse ? "This page’s course" : "Choose a course", value: "" }, ...(ed?.courses ?? []).map((c) => ({ label: c.title, value: c.id }))] },
          showIncluded: yesNo("Show what’s included"), tone,
        },
        defaultProps: { title: "", course: "", showIncluded: "yes", tone: "sun" }, render: B.Price,
      },
      CourseList: { label: "Course list", fields: { title, tone }, defaultProps: { title: "Our courses", tone: "paper" }, render: B.CourseList },
      CallToAction: {
        label: "Closing banner",
        fields: { title, text: { type: "textarea", label: "Text", contentEditable: true }, ...button, tone }, resolveFields: hideUnused((p) => buttonOff(p)),
        defaultProps: { title: "Ready to start?", text: "", ...enrol, tone: "ink" }, render: B.CallToAction,
      },
      Button: { label: "Button", fields: button, resolveFields: hideUnused((p) => buttonOff(p)), defaultProps: enrol, render: B.ButtonBlock },
      Columns: {
        label: "Columns",
        fields: {
          layout: { type: "select", label: "Layout", options: [{ label: "Two equal", value: "1-1" }, { label: "Narrow and wide", value: "1-2" }, { label: "Wide and narrow", value: "2-1" }, { label: "Three equal", value: "1-1-1" }] },
          left: slot("First column"), middle: slot("Middle column"), right: slot("Last column"), tone,
        },
        defaultProps: { layout: "1-1", left: [], middle: [], right: [], tone: "paper" },
        render: B.Columns,
      },
    },
  };
}

export const BLOCK_NAMES = Object.keys(makeConfig().components);
export const COLUMN_SLOTS = ["left", "middle", "right"] as const;

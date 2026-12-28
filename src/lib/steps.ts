/**
 * Short steps that fit the room the person really has. Nothing here knows a device: the number of questions on a
 * page comes from the window height, the font scale and the base size, so a short window or large text gives more,
 * shorter steps instead of smaller text or a scrolling page.
 */
export type BlockKind = "text" | "row" | "choice" | "date" | "file" | "multiline" | "switch" | "note";

export interface Block {
  id: string;
  kind: BlockKind;
  /** Error keys that belong to this block, so a page checks only its own questions. */
  fields?: string[];
  /** Length of a note in characters, to count its lines. */
  chars?: number;
}

export interface Metrics {
  /** Base size in dp (1rem). */
  rem: number;
  fontScale: number;
  /** Width the content has, in dp. */
  width: number;
  /** Minimum height of a tappable control, in dp. */
  control: number;
}

const textLine = (m: Metrics, size: number, line: number): number => m.rem * size * line * m.fontScale;

/** How tall a block is, in dp. */
export function blockHeight(b: Block, m: Metrics): number {
  const gap = m.rem;
  const label = textLine(m, 0.8125, 1.4);
  switch (b.kind) {
    case "text":
    case "date":
    case "row":
      return label + m.rem * 0.25 + Math.max(m.control, textLine(m, 0.9375, 1.42) + m.rem) + gap;
    case "choice":
      return Math.max(m.control, textLine(m, 0.9375, 1.42) + m.rem) + gap;
    case "file":
      return label + m.rem * 0.25 + Math.max(m.control * 2, m.rem * 5) + gap;
    case "multiline":
      return label + m.rem * 0.25 + m.rem * 6 + gap;
    case "switch":
      return Math.max(m.control, 2 * textLine(m, 0.8125, 1.4)) + gap;
    case "note": {
      const perLine = Math.max(8, m.width / (m.rem * 0.8125 * m.fontScale * 0.5));
      const lines = Math.max(1, Math.ceil((b.chars ?? 80) / perLine));
      return lines * textLine(m, 0.8125, 1.4) + gap;
    }
  }
}

/** Room for the questions: the window less the header, progress, summary, the step title and the button bar. */
export function roomForBlocks(windowHeight: number, m: Metrics, insets: { top: number; bottom: number }, withSummary = true): number {
  const small = textLine(m, 0.8125, 1.4);
  const nav = m.control + m.rem * 0.5;
  const progress = small + m.rem * 0.5;
  const summary = withSummary ? 2 * small + m.rem : 0;
  const title = textLine(m, 0.9688, 1.2) + m.rem * 0.5;
  const footer = m.control + m.rem * 2;
  return windowHeight - insets.top - insets.bottom - nav - progress - summary - title - footer - m.rem;
}

/** Fill each page with as many whole questions as fit, in order. A page always holds at least one. A note stays with the question after it. */
export function paginate(blocks: Block[], room: number, m: Metrics): Block[][] {
  // A note introduces the next question, so the two are packed together and never split over pages.
  const units: Block[][] = [];
  let lead: Block[] = [];
  for (const b of blocks) {
    if (b.kind === "note") lead.push(b);
    else {
      units.push([...lead, b]);
      lead = [];
    }
  }
  if (lead.length) units.push(lead);
  const pages: Block[][] = [];
  let page: Block[] = [];
  let used = 0;
  for (const unit of units) {
    const h = unit.reduce((sum, b) => sum + blockHeight(b, m), 0);
    if (page.length && used + h > room) {
      pages.push(page);
      page = [];
      used = 0;
    }
    page.push(...unit);
    used += h;
  }
  if (page.length) pages.push(page);
  return pages;
}

export interface StepGroup {
  /** Stable name of the group: "details", "license", "insurance", "message". */
  id: string;
  title: string;
  blocks: Block[];
}

export interface Page {
  group: string;
  title: string;
  blocks: Block[];
}

/** All pages, in order, for the groups that apply. The card is a page of its own, added last by the caller. */
export function pagesFor(groups: StepGroup[], room: number, m: Metrics): Page[] {
  return groups.flatMap((g) => paginate(g.blocks, room, m).map((blocks) => ({ group: g.id, title: g.title, blocks })));
}

/** Where a person is: a group and the page inside it. Kept like this so a resize keeps them in the same group. */
export interface Place {
  group: string;
  sub: number;
}

/** The index of a place among the pages; if the pages changed (a resize), the nearest page of the same group. */
export function pageIndex(pages: Page[], at: Place): number {
  const inGroup = pages.map((p, i) => ({ p, i })).filter((x) => x.p.group === at.group);
  if (!inGroup.length) return Math.min(pages.length - 1, 0);
  return inGroup[Math.min(at.sub, inGroup.length - 1)]!.i;
}

export function placeOf(pages: Page[], index: number): Place {
  const page = pages[index];
  if (!page) return { group: "", sub: 0 };
  return { group: page.group, sub: pages.slice(0, index).filter((p) => p.group === page.group).length };
}

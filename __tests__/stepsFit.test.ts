import { blockHeight, paginate, roomForBlocks, type Block, type Metrics } from "@/lib/steps";

const licenseBlocks: Block[] = [
  { id: "note", kind: "note", chars: 100 },
  { id: "number", kind: "text" },
  { id: "country", kind: "choice" },
  { id: "region", kind: "text" },
  { id: "expiry", kind: "date" },
  { id: "dob", kind: "date" },
  { id: "front", kind: "file" },
  { id: "back", kind: "file" },
];

/** Base size from the width the same way the theme does it, so the test never names a device. */
const metrics = (width: number, fontScale: number): Metrics => {
  const rem = Math.max(14, 0.793 * 16 + 0.00853 * width);
  return { rem, fontScale, width: width - 2 * rem * 1.25, control: rem * 3 };
};
const pages = (width: number, height: number, fontScale: number): Block[][] => {
  const m = metrics(width, fontScale);
  return paginate(licenseBlocks, roomForBlocks(height, m, { top: 24, bottom: 16 }), m);
};

describe("questions per page follow the room, not a device", () => {
  test("every question appears once, in order, on every window", () => {
    for (let h = 200; h <= 2400; h += 100) {
      for (const w of [280, 360, 480, 820, 1400]) {
        for (const fs of [0.85, 1, 1.3, 2]) {
          expect(pages(w, h, fs).flat().map((b) => b.id)).toEqual(licenseBlocks.map((b) => b.id));
        }
      }
    }
  });

  test("a page is never empty", () => {
    for (let h = 100; h <= 1500; h += 50) {
      for (const p of pages(360, h, 2)) expect(p.length).toBeGreaterThan(0);
    }
  });

  test("more height never means more pages, across a gradual change of height", () => {
    let last = Infinity;
    for (let h = 200; h <= 2400; h += 25) {
      const n = pages(390, h, 1).length;
      expect(n).toBeLessThanOrEqual(last);
      last = n;
    }
    expect(last).toBe(1);
  });

  test("larger text gives more pages, never smaller text", () => {
    const base = pages(390, 800, 1).length;
    expect(pages(390, 800, 1.3).length).toBeGreaterThanOrEqual(base);
    expect(pages(390, 800, 2).length).toBeGreaterThan(base);
  });

  test("a short window (sideways) gives more, shorter steps than a tall one", () => {
    expect(pages(800, 380, 1).length).toBeGreaterThan(pages(390, 850, 1).length);
  });

  test("a note takes more room when the text is longer or the width is narrower", () => {
    const m = metrics(360, 1);
    expect(blockHeight({ id: "n", kind: "note", chars: 400 }, m)).toBeGreaterThan(blockHeight({ id: "n", kind: "note", chars: 40 }, m));
    expect(blockHeight({ id: "n", kind: "note", chars: 200 }, metrics(300, 1))).toBeGreaterThanOrEqual(blockHeight({ id: "n", kind: "note", chars: 200 }, metrics(900, 1)));
  });
});

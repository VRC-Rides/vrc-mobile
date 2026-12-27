import fs from "fs";
import path from "path";

/** At the largest text size nothing may end in "..": text wraps instead (the bottom tab labels are fixed size). */
function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p) : /\.tsx$/.test(e.name) ? [p] : [];
  });
}

test("no text is cut off with numberOfLines", () => {
  const bad = [...files("app"), ...files("src")]
    .filter((f) => !f.replace(/\\/g, "/").endsWith("app/(tabs)/_layout.tsx"))
    .filter((f) => /numberOfLines=\{\d\}/.test(fs.readFileSync(f, "utf8")));
  expect(bad).toEqual([]);
});

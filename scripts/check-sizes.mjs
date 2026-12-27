// Fails when a fixed font size, line height or icon size is written outside src/theme/.
// Sizes must come from useTokens()/makeStyles() so they follow the screen width.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(import.meta.url), "..", "..");
const rules = [
  { re: /\b(fontSize|lineHeight)\s*:\s*-?\d/, what: "fixed font size or line height" },
  { re: /\bsize=\{\s*-?\d/, what: "fixed icon size" },
];
const found = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (relative(root, path).replace(/\\/g, "/") === "src/theme") continue;
      walk(path);
    } else if (/\.(tsx?|jsx?)$/.test(name)) {
      readFileSync(path, "utf8")
        .split("\n")
        .forEach((line, i) => {
          for (const rule of rules) {
            if (rule.re.test(line)) found.push(`${relative(root, path)}:${i + 1}  ${rule.what}: ${line.trim()}`);
          }
        });
    }
  }
}

for (const dir of ["app", "src"]) walk(join(root, dir));

if (found.length) {
  console.error("Fixed sizes found outside src/theme (use useTokens / makeStyles):\n" + found.join("\n"));
  process.exit(1);
}
console.log("check-sizes: no fixed font sizes outside src/theme");

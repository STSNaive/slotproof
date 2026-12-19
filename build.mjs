import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

function read(path) { return readFileSync(new URL(path, import.meta.url), "utf8"); }

// The three pure modules share one scope in the offline file.
// Only local one-line imports and named declarations are used.
export function build() {
  const examples = Object.fromEntries(["squeeze", "fits", "relay"].map(name => [
    name, read(`examples/${name}.txt`).replace(/^#.*\n/, "").trimEnd()
  ]));
  const code = ["src/input.mjs", "src/solve.mjs", "src/verify.mjs", "web/app.mjs"]
    .map(file => read(file).replace(/^import .*;$/gm, "").replace(/^export /gm, ""))
    .join("\n").replace("/*EXAMPLES*/", () => JSON.stringify(examples).replaceAll("<","\\u003c"));
  if (/<\/script/i.test(code)) throw new Error("Inline script delimiter in source");
  return read("web/template.html")
    .replace("/*STYLE*/", () => read("web/style.css"))
    .replace("/*SCRIPT*/", () => `"use strict";\n(() => {\n${code}\n})();`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(new URL("Slotproof.html", import.meta.url), build());
}

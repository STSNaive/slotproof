import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";
import { build } from "../build.mjs";

test("the offline build is byte-for-byte reproducible with no remote resources", () => {
  const file = readFileSync(new URL("../Slotproof.html", import.meta.url),"utf8");
  assert.equal(file, build());
  assert.doesNotMatch(file, /(?:src|href)\s*=\s*["'](?:https?:|\/\/)|@import|fetch\(/);
  const scripts = [...file.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1);
  assert.doesNotThrow(() => new Script(scripts[0][1]));
});

test("the proof checker does not import the planner", () => {
  const file = readFileSync(new URL("../src/verify.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(file, /solve\.mjs|\bsolve\(/);
});

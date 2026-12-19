import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { solve } from "../src/solve.mjs";
import { verify } from "../src/verify.mjs";
import { InputError } from "../src/input.mjs";

const read = name => readFileSync(new URL(`../examples/${name}.txt`, import.meta.url), "utf8");
const plan = name => verify(read(name), solve(read(name)));

test("unused time coexists with a provable shortage in the morning", () => {
  const x = plan("squeeze");
  assert.equal(x.assigned, 135);
  assert.equal(x.deficit, 15);
  assert.deepEqual(x.cut.ids, ["Capture", "Review"]);
  assert.equal(x.cut.capacity, 90);
  assert.equal(x.cut.needed, 105);
  assert.equal(plan("fits").assigned, 150);
  assert.equal(plan("relay").deficit, 0);
});

test("an early flexible allocation can be rerouted", () => {
  const p = "day 2026-01-01 Z\nopen 00:00 01:00\ntask A 30 00:00 01:00\ntask B 30 00:00 00:30";
  assert.equal(solve(p), "slotproof 1\nwork B 2026-01-01T00:00Z 2026-01-01T00:30Z\n"+
    "work A 2026-01-01T00:30Z 2026-01-01T01:00Z\n");
  assert.equal(verify(p, solve(p)).deficit, 0);
});

test("zero usable minutes and a million requested minutes", () => {
  const p = "day 2000-01-01 Z\nopen 12:00 12:01\ntask constructor 1000000 11:59 12:00";
  assert.equal(solve(p), "slotproof 1\ncut constructor\n");
  assert.equal(verify(p, solve(p)).deficit, 1000000);
});

test("the verifier accepts another optimal schedule and rejects false proofs", () => {
  const p = "day 2026-01-01 Z\nopen 09:00 09:10 09:15 09:20\ntask A 8 09:00 09:10\ntask B 6 09:00 09:10";
  const header = "slotproof 1\n";
  const work = (id, a,b) => `work ${id} 2026-01-01T09:${a}Z 2026-01-01T09:${b}Z\n`;
  const cert = header + work("B","00","06") + work("A","06","10") + "cut A B\n";
  assert.equal(verify(p,cert).deficit, 4);
  for (const fake of ["", "#", "slotproof 2", header, cert.replace("cut A B", "cut B"),
    cert.replace("cut A B", ""), cert + "cut A B", cert + "# ok\nwork X a b",
    cert.replace("cut A B", "cut A A B"), cert.replace("cut A B", "cut B C"),
    cert.replace("work B", "work X"), cert.replace("06Z", "07Z"), cert.replace("06Z", "05Z"),
    cert.replace("10Z", "09Z"), cert.replace("10Z", "16Z"), cert.replace("00Z", "00+00:00"),
    header + work("B","05","05"), header + work("A","15","19"),
    header + work("B","00","06") + work("A","05","09") + "cut A B",
    solve(read("fits")) + "cut A"]) {
    assert.throws(() => verify(p, fake), InputError);
  }
  assert.throws(() => verify(read("fits"), solve(read("fits")) + "cut Capture"), /Complete/);
});

test("long spans are not expanded into individual minutes", () => {
  const p = "open 0001-01-01T00:00Z 9999-12-31T23:59Z\ntask Wide 1000000 0001-01-01T00:00Z 9999-12-31T23:59Z";
  const r = verify(p, solve(p));
  assert.equal(r.assigned, 1000000);
  assert.equal(r.work.length, 1);
});

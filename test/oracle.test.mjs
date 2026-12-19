import test from "node:test";
import assert from "node:assert/strict";
import { solve } from "../src/solve.mjs";
import { verify } from "../src/verify.mjs";

// This oracle knows nothing about intervals, residual networks or cuts.
// At each minute, try idle and EVERY assignment to an unfinished task.
function brute(slots, open, masks, remaining, t = 0) {
  if (t === slots) return 0;
  let best = brute(slots, open, masks, remaining, t+1);
  if ((open >>> t) & 1) {
    for (let i = 0; i < masks.length; i++) {
      if (!remaining[i] || !((masks[i] >>> t) & 1)) continue;
      remaining[i]--;
      best = Math.max(best, 1 + brute(slots, open, masks, remaining, t+1));
      remaining[i]++;
    }
  }
  return best;
}

function windows(mask, slots) {
  const at = t => "00:" + String(t).padStart(2, "0");
  const out = [];
  for (let t = 0; t < slots; t++) {
    if ((mask >>> t) & 1) out.push(at(t), at(t+1));
  }
  return out.join(" ") || "10:00 10:01"; // wholly outside availability
}

function compare(slots, open, masks, demands) {
  const text = ["day 2024-02-29 +05:45", "open " + windows(open, slots),
    ...masks.map((m,i) => `task t${i} ${demands[i]} ${windows(m, slots)}`)].join("\n");
  const expected = brute(slots, open, masks, demands);
  const cert = solve(text);
  const result = verify(text, cert);
  assert.equal(result.assigned, expected, text + "\n" + cert);
  assert.equal(result.cut.needed - result.cut.capacity, result.deficit);
}

test("all 4,032 pairs of tasks on a 3-minute clock, including every nonempty availability", () => {
  for (let open=1; open<8; open++) for (let a=0; a<8; a++) for (let b=0; b<8; b++) {
    for (let x=1; x<=3; x++) for (let y=1; y<=3; y++) compare(3,open,[a,b],[x,y]);
  }
});

test("1,024 seeded fragmented calendars with 3–5 tasks match exhaustive search", () => {
  let seed = 0x682ac3d1;
  function rand(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed * n / 2**32);
  }
  for (let i=0; i<1024; i++) {
    const slots = 4 + rand(4), tasks = 3 + rand(3), range = 1 << slots;
    compare(slots,1+rand(range-1), Array.from({length:tasks}, () => rand(range)),
      Array.from({length:tasks}, () => 1+rand(4)));
  }
});

test("maximum number of tasks and pairs, all overlapping, with long Unicode IDs", () => {
  const times = Array.from({length:192}, (_,i) => {
    const time = k => String(Math.floor(k/60)).padStart(2,"0") + ":" + String(k%60).padStart(2,"0");
    return `${time(i*2)} ${time(i*2+1)}`;
  });
  const text = ["day 2026-12-31 Z", "open " + times.join(" "), ...Array.from({length:64},(_,i) =>
    `task ${"𐐀".repeat(38)}${i} 4 00:00 08:00`)].join("\n");
  const cert = solve(text), report = verify(text, cert);
  assert.equal(report.assigned, 192);
  assert.equal(report.deficit, 64);
  assert.equal(report.cut.ids.length, 64);
  assert.equal(solve(text), cert);
});

test("offset changes preserve the same physical schedule", () => {
  const a = "day 2026-06-30 Z\nopen 00:00 01:00\ntask A 80 00:10 01:00";
  const b = "day 2026-06-29 -03:30\nopen 20:30 21:30\ntask A 80 20:40 21:30";
  assert.equal(solve(a), solve(b));
  assert.equal(verify(a, solve(b)).deficit, 30);
});

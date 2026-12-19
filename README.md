# Slotproof

**Code Olympics Winter Championship 2026 · Precision**

Two reviews need 105 minutes before the same deadline. The calendar has 180 free
minutes and only 150 minutes of work, yet 15 minutes cannot fit. The remaining
45 free minutes are too late. Slotproof finds the tight group, shows a schedule
and gives you a small proof that no rearrangement can do better.

## Try the build

Download [Slotproof.html](Slotproof.html) and open it in a modern browser.
It is an offline build with a language switch. No installation, account or API key.

1. Start on **Collision**. Capture and Review compete for the same 90 minutes.
2. Open **Inspect & verify proof**, remove Review from the last line and verify
   again. Without Review the claimed lower bound is false. Reset and close.
3. Give Review the extra 15-minute window. The demand is unchanged and all
   work now fits. **Time zones** shows a cross-year handoff.
4. Type another problem, press **Check plan**, then save the input and proof.
   You can check the pair independently with the CLI.

## Clean checkout

Use **Node.js 22 or newer**. The test command needs no dependencies, download or build.

```sh
node --test
```

Generate or verify a certificate from the terminal. A dash reads one input from stdin.

```sh
node slotproof.mjs solve examples/squeeze.txt > plan.txt
node slotproof.mjs verify examples/squeeze.txt plan.txt
node slotproof.mjs solve examples/fits.txt
node build.mjs
```

The first command sends only the certificate to stdout. Its diagnostic on stderr
and the verifier's response should both read

```text
Verified 135/150 min, minimum shortfall 15 min (Capture, Review: 105 need, 90 available).
```

Exit codes are 0 for a verified answer (including a proven shortage), 2 for
invalid input or usage, and 1 for unexpected failures. The browser and CLI use
the same modules. The build command regenerates the checked-in HTML.

## Write a problem

```text
day 2026-12-20 +08:00
open 13:00 14:30
open 15:00 16:30
task Capture 55 13:00 14:30
task Review  50 13:00 14:30
task Notes   45 13:00 16:30
```

Each task has a unique ID, an integer minute demand and one or more start/end
pairs. Only intersections with open time count. Use a fixed offset for each timestamp. For dates outside the day line use a full stamp such as
`2026-12-21T01:10+08:00`. See [the contract and limits](SPEC.md) for details.

## Why the proof works

One person can switch tasks on any minute boundary. Split time only at window
endpoints. Within a resulting interval, the set of eligible tasks is constant.
A flow from source to tasks to intervals to sink models demand and available
time. Integral capacities give whole-minute allocations. Placing those minutes
consecutively in each interval produces a schedule without overlaps.

If a task still needs time, follow every edge with residual capacity from the
source. A task-to-interval edge has capacity larger than total demand, so all
time available to reachable tasks is reachable too. Every reachable interval
is full, or the sink would still be reachable. No unreachable task occupies
one of these intervals, because its reverse edge would make it reachable.
All unreachable tasks are satisfied. The reachable tasks therefore require
exactly the total missing minutes beyond their joint capacity.

[The verifier](src/verify.mjs) never runs max flow. It checks every assignment
against the input and counts the available minutes for the listed tasks by
sweeping interval endpoints. If their required time exceeds that capacity by
15 minutes, every plan must lose at least 15 minutes. A legal schedule losing
exactly 15 proves optimality. A complete plan needs no such witness.
The parser and time normalization are shared. The verifier does not certify
that the entered constraints are true in the real world.

## What the tests challenge

| Test | Independent check |
| --- | --- |
| [Oracle](test/oracle.test.mjs) | Tries every minute-level choice, including idling, on all 4,032 two-task cases in the specified 3-minute domain and 1,024 seeded larger cases. |
| [Proof](test/proof.test.mjs) | Reversing a greedy choice, overwriting work, gaps, overlaps, forged cuts, alternative optima and a calendar spanning millennia. |
| [Input](test/input.test.mjs) | Invalid leap dates, repeated local hours with explicit offsets, range overflow, Unicode normalization, byte and line bounds. |
| [CLI](test/cli.test.mjs) | Process isolation, pipes, invalid UTF-8, oversized streams, error status and missing files. |
| [Build](test/build.test.mjs) | Offline artifact drift, script syntax and checker separation. |

At most 256 input intervals give at most 511 elementary blocks, even across
centuries. With 64 tasks this caps forward task/block edges at 32,704. The
algorithm uses space linear in the graph. Dinic's general time bound is
O(V²E). The independent check needs no network graph.

The model excludes simultaneous workers, prerequisites, travel or setup costs,
minimum continuous sessions and profit maximization. A task may be interrupted.
Tied plans need not choose the same unfinished task. On-screen bars are scaled
separately for each open interval. Exact work times appear under Work intervals.
Pasted text is subject to the browser's newline normalization. The file loader
and CLI enforce the byte-level grammar.

## AI use and provenance

OpenAI Codex generated the design, implementation, examples, tests and
documentation during the event window. It ran the test commands and exercised
the browser interface. The algorithm is an original implementation of standard
max-flow and interval-sweep techniques. The tests use synthetic calendars.
There is no external model call in the application.

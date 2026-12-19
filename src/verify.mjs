import { parse, records, insist, instant, taskId } from "./input.mjs";

// Independent of the flow graph. Count the time covered by BOTH availability
// and at least one selected job using a sweep over changes in membership.
function capacityFor(open, selected) {
  const events = [];
  for (const [a,b] of open) events.push([a,1,0], [b,-1,0]);
  for (const job of selected) {
    for (const [a,b] of job.windows) events.push([a,0,1], [b,0,-1]);
  }
  events.sort((a,b) => a[0] - b[0]);
  let prev = events[0][0], available = 0, eligible = 0, total = 0;
  const spans = [];
  for (const [at, change, count] of events) {
    if (available && eligible && at > prev) {
      total += at - prev;
      if (spans.at(-1)?.[1] === prev) spans.at(-1)[1] = at;
      else spans.push([prev, at]);
    }
    available += change;
    eligible += count;
    prev = at;
  }
  return { total, spans };
}

export function verify(problem, certificate) {
  const data = parse(problem);
  const byId = new Map(data.jobs.map(j => [j.id, {...j, used:0}]));
  const work = [], cut = new Set();
  let header = false, assigned = 0, lastEnd = -Infinity;
  for (const [n, row] of records(certificate, true)) {
    if (!header) {
      insist(row.length === 2 && row[0] === "slotproof" && row[1] === "1", n, "Expected slotproof 1.");
      header = true;
      continue;
    }
    insist(!cut.size, n, "The cut must be the last record.");
    if (row[0] === "cut") {
      insist(row.length > 1, n, "Cut needs at least one task.");
      for (const raw of row.slice(1)) {
        const id = taskId(raw, n);
        insist(byId.has(id) && !cut.has(id), n, "Unknown or repeated task in cut.");
        cut.add(id);
      }
      continue;
    }
    insist(row.length === 4 && row[0] === "work", n, "Use work ID START END.");
    const id = taskId(row[1], n), job = byId.get(id);
    insist(job, n, "Unknown task in work record.");
    insist(row[2].endsWith("Z") && row[3].endsWith("Z"), n, "Work times must be full UTC stamps ending in Z.");
    const start = instant(row[2], n), end = instant(row[3], n);
    insist(start < end && start >= lastEnd, n, "Reversed, overlapping or out-of-order work.");
    const covers = ([a, b]) => a <= start && end <= b;
    insist(data.open.some(covers), n, "Work crosses unavailable time.");
    insist(job.windows.some(covers), n, "Work outside task windows.");
    job.used += end - start;
    insist(job.used <= job.need, n, "Work exceeds requested minutes.");
    lastEnd = end;
    assigned += end - start;
    work.push({id, start, end});
  }
  insist(header, 0, "Empty certificate.");
  const deficit = data.demand - assigned;
  insist(Boolean(deficit) === Boolean(cut.size), 0,
    deficit ? "Incomplete plan needs a cut proving optimality." : "Complete plan cannot have a cut.");
  const selected = [...cut].map(id => byId.get(id));
  const { total, spans } = capacityFor(data.open, selected);
  const needed = selected.reduce((n, job) => n + job.need, 0);
  insist(needed - total === deficit, 0, "Cut does not prove this shortfall.");
  return { ...data, jobs:[...byId.values()], work, assigned, deficit,
    cut: { ids:[...cut], needed, capacity:total, spans } };
}

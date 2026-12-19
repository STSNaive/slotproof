import { parse, stamp } from "./input.mjs";

// Dinic's algorithm on source → task → time block → sink.
// Reverse edges can move earlier allocations to make room for tighter jobs.
function network(size) {
  const adj = Array.from({ length: size }, () => []);
  function connect(u, v, capacity) {
    const f = { to: v, left: capacity, rev: adj[v].length };
    const r = { to: u, left: 0, rev: adj[u].length };
    adj[u].push(f);
    adj[v].push(r);
    return r; // its residual capacity is the final assignment
  }
  function run(source, sink) {
    const depth = new Int32Array(size), next = new Int32Array(size);
    function layers() {
      depth.fill(-1);
      depth[source] = 0;
      const queue = [source];
      for (let i = 0; i < queue.length; i++) {
        const u = queue[i];
        for (const e of adj[u]) if (e.left > 0 && depth[e.to] < 0) {
          depth[e.to] = depth[u] + 1;
          queue.push(e.to);
        }
      }
      return depth[sink] >= 0;
    }
    // Every extra pair of hops needs a distinct task, limiting stack depth.
    function push(u, amount) {
      if (u === sink) return amount;
      for (; next[u] < adj[u].length; next[u]++) {
        const e = adj[u][next[u]];
        if (!e.left || depth[e.to] !== depth[u] + 1) continue;
        const sent = push(e.to, Math.min(amount, e.left));
        if (sent) {
          e.left -= sent;
          adj[e.to][e.rev].left += sent;
          return sent;
        }
      }
      return 0;
    }
    while (layers()) {
      next.fill(0);
      while (push(source, Number.MAX_SAFE_INTEGER)) { /* drain this layer graph */ }
    }
    return depth;
  }
  return { connect, run };
}

function splitTime({ open, jobs }) {
  const points = new Set(open.flat());
  for (const {windows} of jobs) for (const [a, b] of windows) {
    points.add(a);
    points.add(b);
  }
  const t = [...points].sort((a,b) => a - b);
  const blocks = [];
  for (let i = 0; i+1 < t.length; i++) {
    const a = t[i], b = t[i+1];
    if (open.some(([x, y]) => x <= a && b <= y)) blocks.push({a, b, flows:[]});
  }
  return blocks;
}

export function solve(text) {
  const data = parse(text);
  const blocks = splitTime(data);
  const source = data.jobs.length + blocks.length, sink = source + 1;
  const graph = network(sink + 1);
  data.jobs.forEach((job, i) => graph.connect(source, i, job.need));
  blocks.forEach(({a, b, flows}, k) => {
    const index = data.jobs.length + k;
    graph.connect(index, sink, b - a);
    for (const [i, job] of data.jobs.entries()) {
      if (job.windows.some(([x, y]) => x <= a && b <= y)) {
        // This edge can never saturate, so a reachable task brings every
        // eligible time block to its side of the final residual cut.
        const flow = graph.connect(i, index, data.demand + 1);
        flows.push({ id: job.id, flow });
      }
    }
  });
  const depth = graph.run(source, sink);
  const cut = data.jobs.filter((_, i) => depth[i] !== -1).map(job => job.id);
  const work = [];
  for (const {a, flows} of blocks) {
    let cursor = a;
    for (const {id, flow} of flows) {
      if (!flow.left) continue;
      const end = cursor + flow.left;
      const prev = work.at(-1);
      if (prev?.id === id && prev.end === cursor) prev.end = end;
      else work.push({id, start:cursor, end});
      cursor = end;
    }
  }
  const lines = ["slotproof 1"];
  for (const {id, start, end} of work) lines.push(`work ${id} ${stamp(start)} ${stamp(end)}`);
  if (cut.length) lines.push("cut " + cut.join(" "));
  return lines.join("\n") + "\n";
}

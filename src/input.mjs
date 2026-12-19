// Shared input grammar. All instants after parsing are integers in UTC minutes.
export const LIMIT = { problem: 96 * 1024, proof: 8 * 1024 * 1024, tasks: 64, pairs: 256 };

export class InputError extends Error {
  constructor(line, reason) {
    super(line ? `Line ${line}: ${reason}` : reason);
    this.name = "InputError";
    this.line = line;
  }
}

export function insist(ok, line, reason) {
  if (!ok) throw new InputError(line, reason);
}

export function* records(text, proof = false) {
  const max = proof ? LIMIT.proof : LIMIT.problem;
  insist(typeof text === "string", 0, "Expected text.");
  insist(text.length <= max && new TextEncoder().encode(text).length <= max,
    0, `Input exceeds ${max} UTF-8 bytes.`);
  const source = text.replace(/^\uFEFF/, "");
  const bound = proof ? 32768 : 2048;
  let start = 0;
  for (let n = 1; start < source.length; n++) {
    insist(n <= bound, n, `At most ${bound} lines.`);
    const newline = source.indexOf("\n", start);
    const end = newline === -1 ? source.length : newline;
    const raw = source.slice(start, newline >= 0 && source[end - 1] === "\r" ? end - 1 : end);
    start = end + 1;
    insist(!/[\u0000-\u0008\u000b-\u001f\u007f\u0085\u2028\u2029\ufeff\p{Cs}]/u.test(raw),
      n, "Unexpected control character, malformed Unicode or bare CR.");
    const line = raw.replace(/^[ \t]+/, "");
    if (line && line[0] !== "#") {
      // A malformed long line cannot create millions of substrings.
      insist(line.length <= 20000, n, "Record exceeds 20,000 UTF-16 units.");
      yield [n, line.split(/[ \t]+/).filter(Boolean)];
    }
  }
}

function offset(raw, n) {
  if (raw === "Z") return 0;
  const fields = /^([+-])(\d\d):([0-5]\d)$/.exec(raw);
  insist(fields && raw !== "-00:00", n, "Use Z or a known offset such as +08:00.");
  const total = +fields[2] * 60 + +fields[3];
  insist(total <= 840, n, "Offset beyond ±14:00.");
  return fields[1] === "-" ? -total : total;
}

function midnight(date, n) {
  insist(/^\d{4}-\d\d-\d\d$/.test(date) && !date.startsWith("0000"), n, "Expected YYYY-MM-DD.");
  const ms = Date.parse(date + "T00:00:00Z");
  // Date.parse can roll Feb 29 over to Mar 1. Reject any such normalization.
  insist(Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === date, n, "Invalid calendar date.");
  return ms / 60000;
}

const first = midnight("0001-01-01", 0);
const last = midnight("9999-12-31", 0) + 1439;

export function stamp(minute) {
  return new Date(minute * 60000).toISOString().slice(0, 16) + "Z";
}

export function instant(value, n, day = null) {
  const parts = /^(?:(\d{4}-\d\d-\d\d)T)?([01]\d|2[0-3]):([0-5]\d)(Z|[+-]\d\d:\d\d)?$/.exec(value);
  insist(parts && !!parts[1] === !!parts[4], n, "Expected HH:MM or YYYY-MM-DDTHH:MM with Z or offset.");
  insist(parts[1] || day, n, "Short times need a day header.");
  const base = parts[1] ? midnight(parts[1], n) - offset(parts[4], n) : day.start;
  const result = base + Number(parts[2]) * 60 + Number(parts[3]);
  insist(result >= first && result <= last, n, "UTC time outside years 0001–9999.");
  return result;
}

export function union(pairs) {
  const out = [];
  for (const [a, b] of [...pairs].sort((x, y) => x[0] - y[0])) {
    const prev = out.at(-1);
    if (!prev || a > prev[1]) out.push([a, b]);
    else prev[1] = Math.max(prev[1], b);
  }
  return out;
}

export function taskId(raw, n) {
  const id = raw.normalize("NFC");
  insist(/^[\p{L}\p{Nd}][\p{L}\p{Nd}\p{M}._-]{0,39}$/u.test(id), n, "Invalid task ID (1–40 characters).");
  return id;
}

export function parse(text) {
  const open = [], jobs = [], ids = new Set();
  let day = null, count = 0, demand = 0;
  for (const [line, [kind, ...args]] of records(text)) {
    if (kind === "day") {
      insist(!day && count === 0 && args.length === 2, line, "Use a single initial day YYYY-MM-DD OFFSET.");
      const zone = offset(args[1], line);
      day = { start: midnight(args[0], line) - zone, zone, label: args[1], date: args[0] };
      continue;
    }
    insist(kind === "open" || kind === "task", line, "Use day, open or task.");
    let job;
    if (kind === "task") {
      insist(jobs.length < LIMIT.tasks, line, `At most ${LIMIT.tasks} tasks.`);
      insist(args.length >= 4, line, "Use task ID MINUTES START END.");
      const id = taskId(args.shift(), line);
      insist(!ids.has(id), line, `Duplicate task ${id}.`);
      ids.add(id);
      const size = args.shift();
      insist(/^[1-9]\d{0,6}$/.test(size) && +size <= 1000000, line, "Minutes must be an integer from 1 to 1000000.");
      demand += +size;
      job = { id, need: +size, line };
    }
    insist(args.length && args.length % 2 === 0, line, "Supply one or more start/end pairs.");
    count += args.length / 2;
    insist(count <= LIMIT.pairs, line, `At most ${LIMIT.pairs} time pairs in total.`);
    const windows = [];
    for (let i = 0; i < args.length; i += 2) {
      const a = instant(args[i], line, day), b = instant(args[i+1], line, day);
      insist(a < b, line, "End must follow start. For midnight use the next date.");
      windows.push([a, b]);
    }
    if (job) jobs.push({ ...job, windows: union(windows) });
    else open.push(...windows);
  }
  insist(open.length > 0 && jobs.length > 0, 0, "Include both open time and at least one task.");
  return { day, open: union(open), jobs, demand };
}

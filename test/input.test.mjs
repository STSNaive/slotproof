import test from "node:test";
import assert from "node:assert/strict";
import { parse, stamp, instant, InputError, LIMIT } from "../src/input.mjs";

const base = "day 2026-12-20 +08:00\nopen 09:00 12:00\ntask A 40 09:00 10:00";
test("fixed offsets, midnight and Gregorian leap years", () => {
  assert.equal(stamp(instant("2000-03-01T00:00+14:00", 1)), "2000-02-29T10:00Z");
  assert.equal(stamp(instant("1999-12-31T23:59-00:01", 1)), "2000-01-01T00:00Z");
  for (const s of ["0001-01-01T00:00Z", "0099-06-19T07:05Z", "9999-12-31T23:59Z"]) {
    assert.equal(stamp(instant(s, 1)), s);
  }
  assert.equal(instant("2026-11-01T01:30-05:00", 1) - instant("2026-11-01T01:30-04:00", 1), 60);
});

test("invalid dates, incomplete offsets and ambiguous times fail", () => {
  for (const s of ["1900-02-29T00:00Z", "2026-04-31T09:00Z", "2026-01-01T08:00",
    "2020-01-01T24:00Z", "2020-01-01T08:60Z", "2020-01-01T08:00:00Z", "08:00Z",
    "0000-01-01T00:00Z", "0001-01-01T00:00+00:01", "9999-12-31T23:59-14:00",
    "2000-01-01T12:00+14:01", "2000-01-01T12:00-00:00", "09:00"]) {
    assert.throws(() => instant(s, 7), { name:"InputError", line:7 }, s);
  }
});

test("tabs, BOM, CRLF, UTF-8, comments and merged windows", () => {
  const p = parse("\uFEFF# day\r\n" + base.replaceAll("\n", "\r\n").replace(" A ", "\t调试\t") +
    "\r\nopen 08:00 09:00 08:30 08:50\r\n");
  assert.equal(p.jobs[0].id, "调试");
  assert.equal(p.open.length, 1);
  assert.equal(p.open[0][1]-p.open[0][0], 240);
  assert.equal(stamp(p.open[0][0]), "2026-12-20T00:00Z");
});

test("reject empty, duplicate, malformed and out-of-policy records", () => {
  for (const s of ["", "#comment", "open", "task", base.replace("open", "foo"),
    base + "\nopen 12:00", base + "\nday 2026-12-01 Z",
    base + "\ntask A 10 13:00 14:00", base + "\nopen 17:00 17:00",
    base.replace("09:00 10:00", "11:00 09:00"), base.replace(" A ", " ! "),
    base.replace(" A ", " é ") + "\ntask e\u0301 10 13:00 14:00",
    base.replace(" A ", " A\u202e "), base + "\u00a0", base + "\r", base + "\0", base + "\ud800",
    ...["1e1","0","-1","00","1.5","+2","1000001","Infinity","1n"].map(v => base.replace("40", v))]) {
    assert.throws(() => parse(s), InputError, JSON.stringify(s));
  }
});

test("limits apply to UTF-8 bytes, record count, jobs and intervals", () => {
  assert.throws(() => parse("#" + "字".repeat(LIMIT.problem / 3)), /bytes/);
  assert.throws(() => parse("\n".repeat(2048)+base), /lines/);
  assert.throws(() => parse(base + "\nopen " + "09:00 10:00 ".repeat(255)), /pairs/);
  const add = n => Array.from({length:n}, (_,i) => `\ntask B${i} 1 00:00 01:00`).join("");
  assert.equal(parse(base + add(63)).jobs.length, 64);
  assert.throws(() => parse(base + add(64)), /64 tasks/);
});

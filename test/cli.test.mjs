import { spawnSync } from "node:child_process";
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

function cli(args, input="") {
  return spawnSync(process.execPath, ["slotproof.mjs", ...args],
    { encoding:"utf8", input, cwd:fileURLToPath(new URL("../", import.meta.url)) });
}

test("certificates can be piped between separate processes", () => {
  const file = "examples/squeeze.txt";
  const a = cli(["solve", file]);
  assert.equal(a.status, 0);
  assert.match(a.stderr, /minimum shortfall 15 min/);
  assert.match(a.stdout, /^slotproof 1\n/);
  const b = cli(["verify",file,"-"],a.stdout);
  assert.equal(b.status, 0);
  assert.equal(b.stdout,a.stderr);
  assert.equal(b.stderr,"");
});

test("bad UTF-8, big streams, unknown flags, missing files, bad proofs exit 2", () => {
  for (const [args, input, why] of [
    [["solve","-"], Buffer.from([35,255]), /UTF-8/],
    [["solve","-"], "x".repeat(98305), /bytes/],
    [["solve","missing-file"], "", /ENOENT/],
    [["verify","-","-"], "", /Usage/],
    [["--test"], "", /Usage/],
    [["verify","examples/fits.txt","-"], "slotproof 1", /Incomplete/],
  ]) {
    const x = cli(args,input);
    assert.equal(x.status,2);
    assert.match(x.stderr,why);
    assert.equal(x.stdout,"");
  }
});

test("usage and short help require no problem", () => {
  for (const flag of ["--help", "-h"]) {
    const result = cli([flag]);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /solve PROBLEM/);
    assert.equal(result.stderr, "");
  }
});

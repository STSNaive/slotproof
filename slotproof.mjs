#!/usr/bin/env node
import { createReadStream } from "node:fs";
import { stdout, stderr, stdin, argv } from "node:process";
import { InputError, LIMIT } from "./src/input.mjs";
import { solve } from "./src/solve.mjs";
import { verify } from "./src/verify.mjs";

const help = "Usage: node slotproof.mjs solve PROBLEM\n       node slotproof.mjs verify PROBLEM CERTIFICATE\nUse - for one input on stdin.";
async function load(path, max) {
  const stream = path === "-" ? stdin : createReadStream(path);
  const decoder = new TextDecoder("utf-8", { fatal:true, ignoreBOM:true });
  let size = 0, text = "";
  try {
    for await (const chunk of stream) {
      size += chunk.byteLength;
      if (size > max) throw new InputError(0, `Input exceeds ${max} UTF-8 bytes.`);
      text += decoder.decode(chunk, {stream:true});
    }
    return text + decoder.decode();
  } catch (e) {
    if (e instanceof TypeError) throw new InputError(0, "Invalid UTF-8.");
    if (e.code) throw new InputError(0, `Cannot read input (${e.code}).`);
    throw e;
  }
}

async function main(args) {
  const [command, path, cert] = args;
  if (args.length === 1 && ["--help", "-h"].includes(command)) {
    stdout.write(help + "\n");
    return;
  }
  const auto = command === "solve" && args.length === 2;
  if (!auto && !(command === "verify" && args.length === 3 && (path !== "-" || cert !== "-"))) {
    throw new InputError(0, help);
  }
  const text = await load(path, LIMIT.problem);
  const proof = auto ? solve(text) : await load(cert, LIMIT.proof);
  const {assigned, demand, deficit, cut} = verify(text, proof);
  if (auto) stdout.write(proof);
  const summary = deficit
    ? `minimum shortfall ${deficit} min (${cut.ids.join(", ")}: ${cut.needed} need, ${cut.capacity} available)`
    : "all tasks fit";
  (auto ? stderr : stdout).write(`Verified ${assigned}/${demand} min, ${summary}.\n`);
}

main(argv.slice(2)).catch(error => {
  const expected = error instanceof InputError;
  stderr.write((expected ? "Input error: " : "Internal error: ") + error.message + "\n");
  process.exitCode = expected ? 2 : 1;
});

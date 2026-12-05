// Checks the simulation in index.html and prints every number the article takes from it.
// Run: node check.mjs
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";

const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const code = html.split("/*SIM-START*/")[1].split("/*SIM-END*/")[0];
const {simulate, MODES, PRICES} = new Function(code + "return {simulate, MODES, PRICES};")();

const base = {S: 10000, Q: 200, A: 300, R: 2000, calls: 3, sessions: 1, machines: 1, routing: "sticky", ...PRICES[0]};
const run = (mode, extra = {}) => simulate({...base, ...MODES[mode].set, ...extra});
const show = (label, r) => {
  const t = r.totals;
  console.log(label.padEnd(44), `read ${t.read}  write ${t.write}  plain ${t.plain}  cost $${t.cost.toFixed(6)}  saving ${(t.save * 100).toFixed(1)}%`);
  return t;
};

console.log("Worked example (Claude Sonnet 4.5 prices from the paper)");
const none = show("No cache", run("none"));
const full = show("Full context", run("full"));
const sys = show("System prompt only", run("system"));
const excl = show("Exclude tool results", run("exclude"));
assert.deepEqual(run("full").rows.map(r => r.len), [10200, 12500, 14800, 17100]);
assert.equal(none.read + none.write, 0);
assert.equal(none.cost.toFixed(4), "0.1638");
assert.deepEqual([sys.read, sys.write, sys.plain], [30000, 10000, 14600]);
assert.equal(sys.cost.toFixed(4), "0.0903");
assert.deepEqual([full.read, full.write, full.plain], [37500, 17100, 0]);
assert.equal(full.cost.toFixed(6), "0.075375");
assert.deepEqual(excl, sys);

console.log("\nWhat breaks a cache");
const early = show("Full context, value at start of system", run("full", {sysOn: true, sysAt: 0}));
const late = show("Full context, value at end of system", run("full", {sysOn: true, sysAt: 100}));
assert.equal(early.write, 54600);
assert.equal(late.read, 0);
assert.ok(early.save < 0 && late.save < 0);
const half = show("System only, value halfway, boundary at end", run("system", {sysAt: 50}));
assert.equal(half.read, 0);

console.log("\nOne request only: a write nobody reads");
const one = show("Full context, zero tool calls", run("full", {calls: 0}));
assert.ok(one.save < 0);

console.log("\nSharing and routing (system prompt only)");
const two = show("2 sessions, 1 machine", run("system", {sessions: 2}));
assert.equal(two.write, 10000);
const rr = show("1 session, 4 machines, round robin", run("system", {machines: 4, routing: "rr"}));
assert.equal(rr.read, 0);
const rr2 = show("2 sessions, 4 machines, round robin", run("system", {sessions: 2, machines: 4, routing: "rr"}));
assert.equal(rr2.write, 40000);
show("2 sessions, 4 machines, same machine", run("system", {sessions: 2, machines: 4}));

console.log("\nMinimum length");
assert.equal(run("system", {S: 500}).totals.write, 0);
console.log("500-token system prompt, 1024 minimum: nothing cached");

console.log("\nDefault page (10 tool calls)");
for (const m of Object.keys(MODES)) show(MODES[m].name, run(m, {calls: 10}));

console.log("\nGPT-5.2 prices from the paper, 3 tool calls");
for (const m of ["full", "system"]) show(MODES[m].name, run(m, {...PRICES[1]}));

console.log("\nall checks passed");

import assert from "node:assert/strict";
import test from "node:test";
import { calculateAverageRop, calculateBitRun, roundTo } from "../calculations.js";

test("calculates bit run and average ROP to two decimal places", () => {
  const bitRun = calculateBitRun(100.25, 125.5);
  assert.equal(bitRun, 25.25);
  assert.equal(calculateAverageRop(bitRun, 5), 5.05);
});

test("does not calculate bit run when a depth is missing", () => {
  assert.equal(calculateBitRun("", 125.5), null);
  assert.equal(calculateBitRun(100.25, null), null);
});

test("does not calculate average ROP without positive hours and a valid bit run", () => {
  assert.equal(calculateAverageRop(25, 0), null);
  assert.equal(calculateAverageRop(25, null), null);
  assert.equal(calculateAverageRop(-1, 2), null);
});

test("rounds floating-point sums without representation noise", () => {
  assert.equal(roundTo(0.1 + 0.2), 0.3);
});

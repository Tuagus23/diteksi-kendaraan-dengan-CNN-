import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizePlate,
  isPlate,
} from "../src/lib/plate-text.ts";
test("normalization preserves characters entered by the user", () => {
  assert.equal(normalizePlate(" dk 1234 abc "), "DK1234ABC");
  assert.equal(normalizePlate("DK12O4ABC"), "DK12O4ABC");
  assert.equal(isPlate("DK12O4ABC"), false);
  assert.equal(isPlate("DK 1234 ABC"), true);
  for (const invalid of [
    "DK",
    "1234",
    "DK1234",
    "DK1234ABC9999",
    "DK1234ABC!",
    "DK00000ABC",
  ])
    assert.equal(isPlate(invalid), false);
});

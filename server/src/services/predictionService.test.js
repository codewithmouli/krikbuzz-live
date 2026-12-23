
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  getActualBucket,
  calculatePoints
} = require("./predictionService");

// ========================================
// TEST 1: Actual run bucket calculation
// ========================================

test("0 runs should belong to ZERO_TO_FIVE", () => {
  assert.equal(getActualBucket(0), "ZERO_TO_FIVE");
});

test("5 runs should belong to ZERO_TO_FIVE", () => {
  assert.equal(getActualBucket(5), "ZERO_TO_FIVE");
});

test("6 runs should belong to SIX_TO_TEN", () => {
  assert.equal(getActualBucket(6), "SIX_TO_TEN");
});

test("10 runs should belong to SIX_TO_TEN", () => {
  assert.equal(getActualBucket(10), "SIX_TO_TEN");
});

test("11 runs should belong to ELEVEN_PLUS", () => {
  assert.equal(getActualBucket(11), "ELEVEN_PLUS");
});

test("20 runs should belong to ELEVEN_PLUS", () => {
  assert.equal(getActualBucket(20), "ELEVEN_PLUS");
});

// ========================================
// TEST 2: Prediction points calculation
// ========================================

test("Exact prediction should award 10 points", () => {
  assert.equal(
    calculatePoints("SIX_TO_TEN", "SIX_TO_TEN"),
    10
  );
});

test("Adjacent lower bucket should award 3 points", () => {
  assert.equal(
    calculatePoints("SIX_TO_TEN", "ZERO_TO_FIVE"),
    3
  );
});

test("Adjacent higher bucket should award 3 points", () => {
  assert.equal(
    calculatePoints("SIX_TO_TEN", "ELEVEN_PLUS"),
    3
  );
});

test("Completely incorrect prediction should award 0 points", () => {
  assert.equal(
    calculatePoints("ZERO_TO_FIVE", "ELEVEN_PLUS"),
    0
  );
});

test("Reverse completely incorrect prediction should award 0 points", () => {
  assert.equal(
    calculatePoints("ELEVEN_PLUS", "ZERO_TO_FIVE"),
    0
  );
});

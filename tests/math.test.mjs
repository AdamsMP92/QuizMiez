import assert from "node:assert/strict";
import test from "node:test";
import { checkMathAnswer, makeMathQuestions } from "../docs/math.mjs";

const defaults = { operation: "divide", kind: "integer", difficulty: "easy", range: 10, count: 10 };
const operations = ["add", "subtract", "multiply", "divide"];

test("All operations respect the range, level and answer format", () => {
  for (const range of [10, 20, 50, 100, 1000]) {
    for (const difficulty of ["easy", "medium", "hard"]) {
      for (const kind of ["integer", "fraction"]) {
        for (const operation of operations) {
          const questions = makeMathQuestions({ ...defaults, range, difficulty, kind, operation });
          assert.equal(questions.length, defaults.count);
          for (const question of questions) {
            const { left: [a, b], right: [c, d], split, expected, prompt } = question;
            assert.ok([a, b, c, d].every((v) => Number.isInteger(v) && Math.abs(v) <= range));
            assert.equal(split, kind === "fraction" || operation === "divide");
            if (operation === "divide") assert.notEqual(c, 0);
            if (kind === "integer") {
              assert.equal(b, 1);
              assert.equal(d, 1);
              if (difficulty === "easy") assert.ok(c <= 10);
              if (difficulty === "medium") assert.ok(a >= 2 && c >= 2);
            } else {
              assert.ok(b > 1 && d > 1);
              assert.equal(b === d, difficulty === "easy");
              if (difficulty === "easy") assert.ok(a > 0 && c > 0);
            }
            assert.equal(a < 0 || c < 0, difficulty === "hard");
            if (difficulty === "easy") assert.ok(!expected.startsWith("−"), prompt);
            assert.match(expected, /^−?\d+(\/[1-9]\d*)?$/);
            const [n, den = "1"] = expected.split("/");
            assert.ok(checkMathAnswer(question, n, den).correct, prompt);
          }
        }
      }
    }
  }
});

test("Fraction operations reduce the solution and normalize negative signs", () => {
  const answers = ["5/6", "1/6", "1/6", "3/2"];
  for (const [i, operation] of operations.entries()) {
    const options = { ...defaults, kind: "fraction", difficulty: "medium", operation, count: 1 };
    const [q] = makeMathQuestions(options, () => 0);
    assert.deepEqual(q.left, [1, 2]);
    assert.deepEqual(q.right, [1, 3]);
    assert.equal(q.expected, answers[i]);
  }
  const [negative] = makeMathQuestions({ ...defaults, kind: "fraction", difficulty: "hard", count: 1 }, () => 0);
  assert.equal(negative.prompt, "1/2 ÷ (−1/3)");
  assert.equal(negative.expected, "−3/2");
});

test("Even easy fractions use the selected range for numerators", () => {
  const [q] = makeMathQuestions({ ...defaults, kind: "fraction", range: 50, count: 1 }, () => 0.999);
  assert.deepEqual(q.left, [50, 10]);
  assert.deepEqual(q.right, [50, 10]);
});

test("Repeated draws are retried but a small pool cannot stall a long round", () => {
  const values = [0, 0, 0, 0, 0.6, 0.7];
  const questions = makeMathQuestions({ ...defaults, count: 2 }, () => values.shift() ?? 0);
  assert.deepEqual(questions.map((q) => q.prompt), ["0 ÷ 1", "6 ÷ 8"]);
  assert.deepEqual(questions.map((q) => q.expected), ["0", "3/4"]);
  const long = makeMathQuestions({ ...defaults, operation: "subtract", count: 100 }, () => 0);
  assert.equal(long.length, 100);
});

test("Equivalent fractions, signs, zero and large integers are checked exactly", () => {
  const q = { split: true, expected: "−3/4" };
  assert.deepEqual(checkMathAnswer(q, "−3", "4"), { correct: true, given: "−3/4", reduced: true });
  assert.deepEqual(checkMathAnswer(q, "-6", "8"), { correct: true, given: "−6/8", reduced: false });
  assert.ok(checkMathAnswer(q, " 3 ", "-4").correct);
  assert.ok(!checkMathAnswer(q, "-3", "-4").correct);
  assert.ok(checkMathAnswer(q, "-30000000000000000", "40000000000000000").correct);
  assert.ok(!checkMathAnswer(q, "-30000000000000001", "40000000000000000").correct);
  assert.ok(checkMathAnswer({ split: true, expected: "0" }, "0", "7").correct);
  assert.deepEqual(checkMathAnswer({ split: true, expected: "3" }, "3", "1"),
    { correct: true, given: "3/1", reduced: true });
  assert.ok(checkMathAnswer({ split: false, expected: "−8" }, "-8").correct);
});

test("Invalid inputs identify the field to correct without grading an answer", () => {
  const q = { split: true, expected: "1/2" };
  for (const text of ["", " ", "−", "0.5", "1,5", "1e2", "0x10", "1/2", "2 4"]) {
    assert.equal(checkMathAnswer(q, text, "2").field, "numerator");
    assert.equal(checkMathAnswer(q, "1", text).field, "denominator");
  }
  for (const text of ["0", "-0", "+00"]) {
    const result = checkMathAnswer(q, "1", text);
    assert.equal(result.field, "denominator");
    assert.match(result.error, /0/);
    assert.equal(result.correct, undefined);
  }
});

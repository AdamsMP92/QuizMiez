import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  checkAnswer, grammarExercises, makeQuestions, poolFor, questionFor, reopenQuestion, saveAnswer,
} from "../docs/training.mjs";

const options = { mode: "article", exercise: "definite", topic: "Stadt", difficulty: "all", count: 60 };
const sets = new Map(Object.keys(grammarExercises).filter((key) => key !== "definite").map((key) => [
  key, JSON.parse(readFileSync(new URL("../docs/grammar/" + key + ".json", import.meta.url), "utf8")),
]));

test("Grammar starts with the existing definite article exercise and its vocabulary topic", () => {
  const { entries } = JSON.parse(readFileSync(new URL("../docs/dictionary.json", import.meta.url), "utf8"));
  const nouns = poolFor(entries, options);
  assert.ok(nouns.length >= 10);
  for (const noun of nouns) {
    const { expected, prompt } = questionFor(noun, options);
    assert.equal(noun.topic, "Stadt");
    assert.ok(["der", "die", "das"].includes(expected));
    assert.equal(expected + " " + prompt, noun.german);
  }
});

test("Eight cloze exercises have distinct prompts, one gap and one correct choice", () => {
  assert.deepEqual([...sets.keys()], [
    "indefinite", "plural", "verbs", "comparison", "opposites", "spelling", "cases", "endings",
  ]);
  const prompts = new Set();
  for (const [exercise, entries] of sets) {
    const settings = { ...options, exercise };
    const pool = poolFor(entries, settings);
    assert.equal(pool.length, 60, exercise);
    for (const { entry, prompt, expected, choices } of makeQuestions(pool, settings)) {
      assert.equal(prompt.split("___").length, 2, prompt);
      assert.equal(prompts.has(prompt), false, prompt);
      prompts.add(prompt);
      assert.ok(entry.explanation.trim(), prompt);
      assert.equal(expected, entry.answer);
      assert.equal(choices.length, 4, prompt);
      assert.equal(new Set(choices.map((s) => s.normalize().trim())).size, 4, prompt);
      assert.ok(choices.every((s) => s && s.trim() === s), prompt);
      const question = { entry, prompt, expected, choices };
      assert.deepEqual(choices.filter((s) => checkAnswer(question, s) === "correct"), [expected], prompt);
    }
  }
  assert.equal(prompts.size, 480);
});

test("Difficulty selects 20 tasks independently of the old vocabulary topic, including on retry", () => {
  for (const [exercise, entries] of sets) {
    for (const difficulty of ["easy", "medium", "hard"]) {
      const settings = { ...options, exercise, difficulty };
      const pool = poolFor(entries, settings);
      assert.equal(pool.length, 20, exercise + " " + difficulty);
      const questions = makeQuestions(pool, settings);
      assert.equal(questions.length, 20);
      assert.ok(questions.every(({ entry }) => entry.level === difficulty));
      const [missed] = questions;
      const [retry] = makeQuestions([missed.entry], settings);
      assert.equal(retry.prompt, missed.prompt);
      assert.deepEqual(new Set(retry.choices), new Set(missed.choices));
    }
  }
});

test("A spelling mistake in capitalization can be corrected without losing the previous point", () => {
  const settings = { ...options, exercise: "spelling" };
  const spelling = sets.get("spelling");
  const entry = spelling.find((item) => item.answer === "Malen");
  const question = questionFor(entry, settings);
  const round = {
    options: settings, questions: [questionFor(spelling[0], settings), question],
    answers: [], index: 0, correct: 0,
  };
  saveAnswer(round, { correct: true });
  round.index++;
  const before = structuredClone(round);
  assert.ok(question.choices.includes("malen"));
  assert.equal(checkAnswer(question, "malen"), "wrong");
  saveAnswer(round, { given: "malen", correct: false });
  assert.ok(reopenQuestion(round));
  assert.deepEqual(round, before);
  assert.equal(checkAnswer(question, "Malen"), "correct");
  saveAnswer(round, { given: "Malen", correct: true });
  assert.equal(round.correct, 2);
  assert.equal(reopenQuestion(round), false);
});

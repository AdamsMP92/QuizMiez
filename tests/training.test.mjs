import assert from "node:assert/strict";
import test from "node:test";
import { checkAnswer, makeQuestions, poolFor, questionFor } from "../docs/training.mjs";

const key = { topic: "Haus", wordType: "Nomen", english: "the key", german: "der Schlüssel" };
const open = { topic: "Haus", wordType: "Verben", english: "to open", german: "öffnen" };
const tree = { topic: "Natur", wordType: "Nomen", english: "the tree", german: "der Baum" };
const settings = { mode: "write", topic: "Alle", wordType: "Alle", direction: "en-de", count: 2 };

test("Topic and word type filters apply together", () => {
  const entries = [key, open, tree];
  assert.deepEqual(poolFor(entries, settings), entries);
  assert.deepEqual(poolFor(entries, { ...settings, topic: "Haus", wordType: "Nomen" }), [key]);
  assert.deepEqual(poolFor(entries, { ...settings, mode: "cards", wordType: "Verben" }), [open]);
});

test("Article rounds keep the topic and only use nouns with a definite article", () => {
  const quiz = { mode: "article", topic: "Haus", direction: "de-en", wordType: "Verben", count: 10 };
  const bread = { ...key, english: "the sandwich", german: "das belegte Brot" };
  const entries = [open, tree, bread, { ...key, german: "Schlüssel" }, { ...key, german: "der" }];
  const questions = makeQuestions(poolFor(entries, quiz), quiz);
  assert.deepEqual(questions, [{ entry: bread, prompt: "belegte Brot", expected: "das" }]);
  assert.equal(checkAnswer(questions[0], "das"), "correct");
  assert.equal(checkAnswer(questions[0], "der"), "wrong");
});

test("Flashcards and typed questions use the selected direction", () => {
  for (const mode of ["write", "cards"]) {
    const opts = { ...settings, mode };
    assert.deepEqual(questionFor(key, opts), { entry: key, prompt: "the key", expected: "der Schlüssel" });
    const reverse = questionFor(key, { ...opts, direction: "de-en" });
    assert.deepEqual(reverse, { entry: key, prompt: "der Schlüssel", expected: "the key" });
    assert.equal(checkAnswer(reverse, "key"), "wrong");
  }
});

test("Typed German answers distinguish article errors and normalize accents, case and spaces", () => {
  const question = questionFor(key, settings);
  assert.equal(checkAnswer(question, " DER   Schlu\u0308ssel "), "correct");
  assert.equal(checkAnswer(question, "Schlüssel"), "article");
  assert.equal(checkAnswer(question, "die Schlüssel"), "article");
  assert.equal(checkAnswer(question, "der Schlussel"), "wrong");
  assert.equal(checkAnswer(question, ""), "wrong");
  assert.equal(checkAnswer(questionFor(open, settings), "der öffnen"), "wrong");
});

test("A round samples without replacement and preserves the source pool", () => {
  const pool = Object.freeze([key, open, tree]);
  const questions = makeQuestions(pool, settings);
  assert.equal(questions.length, 2);
  assert.equal(new Set(questions.map((q) => q.entry)).size, 2);
  assert.deepEqual(makeQuestions([], settings), []);
});

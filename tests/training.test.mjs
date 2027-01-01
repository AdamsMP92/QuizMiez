import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  canCorrectAnswer, checkAnswer, makeQuestions, poolFor, questionFor, quizEntries, quizFiles,
  reopenQuestion, saveAnswer, shortcutDigit,
} from "../docs/training.mjs";

const key = { topic: "Haus", wordType: "Nomen", english: "the key", german: "der Schlüssel" };
const open = { topic: "Haus", wordType: "Verben", english: "to open", german: "öffnen" };
const tree = { topic: "Natur", wordType: "Nomen", english: "the tree", german: "der Baum" };
const settings = { mode: "write", topic: "Alle", wordType: "Alle", direction: "en-de", count: 2 };

test("Number keys, numpad and remote codes give the same shortcut", () => {
  for (const digit of ["1", "2", "3", "4", "8", "9"]) {
    assert.equal(shortcutDigit({ key: digit }), digit);
    assert.equal(shortcutDigit({ key: "Unidentified", code: "Digit" + digit }), digit);
    assert.equal(shortcutDigit({ code: "Numpad" + digit }), digit);
    assert.equal(shortcutDigit({ keyCode: 48 + Number(digit) }), digit);
    assert.equal(shortcutDigit({ keyCode: 96 + Number(digit) }), digit);
  }
});

test("Shortcuts ignore held keys, modifiers, text composition and navigation keys", () => {
  for (const flag of ["repeat", "altKey", "ctrlKey", "metaKey", "shiftKey", "isComposing", "defaultPrevented"]) {
    assert.equal(shortcutDigit({ key: "9", [flag]: true }), undefined);
  }
  assert.equal(shortcutDigit({ key: "PageUp", code: "Numpad9" }), undefined);
  assert.equal(shortcutDigit({ key: "ArrowRight", keyCode: 39 }), undefined);
  assert.equal(shortcutDigit({ key: "Unidentified", keyCode: 13 }), undefined);
});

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

test("Correcting the last answer preserves the exercise, drafts and earlier score", () => {
  for (const mode of ["write", "article", "math"]) {
    const round = {
      options: { mode }, questions: [{}, {}], index: 0, answers: [], correct: 0,
      draft: "3", denominator: "5", hint: true,
    };
    assert.equal(reopenQuestion(round), false);
    saveAnswer(round, { correct: true });
    assert.equal(reopenQuestion(round), false);
    round.index++;
    const before = structuredClone(round);
    for (const given of ["", "wrong", "wrong again"]) {
      assert.ok(saveAnswer(round, { correct: false, given }));
      assert.ok(canCorrectAnswer(round));
      assert.ok(reopenQuestion(round));
      assert.equal(reopenQuestion(round), false);
      assert.deepEqual(round, before);
    }
    assert.ok(saveAnswer(round, { correct: true }));
    assert.equal(saveAnswer(round, { correct: true }), false);
    assert.equal(reopenQuestion(round), false);
    assert.equal(round.correct, 2);
    assert.equal(round.answers.length, 2);
    assert.ok(round.answers.every((answer) => answer.correct));
  }
});

test("A correction cannot remove a previous miss or change flashcards or the Germany quiz", () => {
  for (const mode of ["write", "cards", "germany"]) {
    const round = { options: { mode }, questions: [{}, {}], index: 0, answers: [], correct: 0 };
    saveAnswer(round, { correct: false });
    if (mode === "write") round.index++;
    assert.equal(canCorrectAnswer(round), false);
    assert.equal(reopenQuestion(round), false);
    assert.equal(round.answers.length, 1);
  }
});

const lists = quizFiles.map((name) =>
  JSON.parse(readFileSync(new URL("../docs/quiz/" + name + ".json", import.meta.url), "utf8")));
const questionsPerCategory = {
  "Bundesländer": 160,
  "Städte": 80,
  "Flüsse": 80,
  "Persönlichkeiten": 120,
  "Inseln": 80,
  "Berge": 80,
  "Sehenswürdigkeiten": 80,
  "Deutsche Geschichte": 180,
  "Europäische Hauptstädte": 80,
  "Pflanzen und Blumen": 80,
  "Politik": 280,
  "Gesellschaft und Alltag": 120,
  "Kultur und Traditionen": 100,
  "Europa und EU": 80,
};
const quizSettings = {
  mode: "germany",
  topic: "Alle",
  count: Object.values(questionsPerCategory).reduce((sum, count) => sum + count, 0),
};

test("Each Deutschlandquiz question has four distinct choices and one correct answer", () => {
  const entries = quizEntries(lists);
  const prompts = entries.map((entry) => entry.question.normalize().trim().toLowerCase());
  assert.equal(new Set(prompts).size, quizSettings.count);
  for (const entry of entries) {
    const question = questionFor(entry, quizSettings);
    const { choices, expected, prompt } = question;
    assert.equal(prompt, entry.question);
    assert.match(prompt, /\?$/);
    assert.equal(expected, entry.answer);
    assert.equal(choices.length, 4, prompt);
    assert.equal(new Set(choices.map((s) => s.trim().normalize().toLowerCase())).size, 4, prompt);
    assert.ok(choices.every((s) => s.trim()), prompt);
    assert.deepEqual(choices.filter((s) => checkAnswer(question, s) === "correct"), [entry.answer], prompt);
    assert.ok(entry.explanation.trim(), prompt);
    assert.equal(new URL(entry.source).protocol, "https:", prompt);
  }
});

test("Deutschlandquiz supports mixed rounds, category filters and retrying missed questions", () => {
  assert.deepEqual(lists.map((list) => list.category), Object.keys(questionsPerCategory));
  const entries = quizEntries(lists);
  const mixed = makeQuestions(poolFor(entries, quizSettings), quizSettings);
  assert.equal(mixed.length, quizSettings.count);
  assert.equal(new Set(mixed.map((q) => q.prompt)).size, quizSettings.count);
  for (const { category } of lists) {
    const options = { ...quizSettings, topic: category, count: 10 };
    const pool = poolFor(entries, options);
    assert.equal(pool.length, questionsPerCategory[category], category);
    assert.ok(pool.every((entry) => entry.topic === category));
    const questions = makeQuestions(pool, options);
    assert.equal(questions.length, 10);
    const [missed] = questions;
    const [retry] = makeQuestions([missed.entry], options);
    assert.equal(retry.prompt, missed.prompt);
    assert.deepEqual(new Set(retry.choices), new Set(missed.choices));
  }
});

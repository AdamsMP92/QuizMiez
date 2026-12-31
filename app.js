import {
  canCorrectAnswer, checkAnswer, makeQuestions, poolFor, quizEntries, quizFiles,
  reopenQuestion, saveAnswer, shortcutDigit,
} from "./training.mjs?v=7cfff98e6eff23ae08df46501ae0255c1e88351f";
import { checkMathAnswer, makeMathQuestions } from "./math.mjs?v=7cfff98e6eff23ae08df46501ae0255c1e88351f";

const $ = (selector) => document.querySelector(selector);
const modes = document.querySelectorAll("#modes button");
const choiceButtons = {
  article: [...document.querySelectorAll("#articles button")],
  germany: [...document.querySelectorAll("#quizChoices button")],
};
const input = $("#answer");
const settings = $("#settings");
const topicSelect = $("#topicSelect");
const wordTypeSelect = $("#wordTypeSelect");
const directionSelect = $("#directionSelect");
const countInput = $("#countInput");
const mathKind = $("#mathKind");
const operations = document.querySelectorAll("#operations button");
const difficulty = $("#difficulty");
const range = $("#range");
const numerator = $("#numerator");
const denominator = $("#denominator");
const colors = document.querySelectorAll("#colors input");
const colorKey = "vokabeltrainer.farbe";
const defaultColors = { write: "salbei", cards: "lavendel", article: "pfirsich", germany: "himmelblau", math: "salbei" };

const topicNames = { Behoerden: "Behörden", Gefuehle: "Gefühle", Koerper: "Körper" };
const topicLabel = (topic) => topicNames[topic] ?? topic;
const topicIcons = {
  Haus: "house", Natur: "leaf", Stadt: "city",
  Bundesländer: "pin", Städte: "city", Flüsse: "waves", Persönlichkeiten: "person",
  Inseln: "lighthouse", Berge: "mountains", Sehenswürdigkeiten: "landmark", "Deutsche Geschichte": "history",
  "Europäische Hauptstädte": "globe", "Pflanzen und Blumen": "leaf",
};
const wordTypes = { Nomen: "Nomen", Verben: "Verb", Adjektive: "Adjektiv" };
const defaults = {
  write: { topic: "Haus", wordType: "Alle" },
  cards: { topic: "Natur", wordType: "Nomen" },
  article: { topic: "Stadt", wordType: "Nomen" },
  germany: { topic: "Alle", wordType: "Alle" },
  math: { operation: "divide", kind: "integer", difficulty: "easy", range: 10 },
};

let dictionary;
let quiz;
let mode = "write";
let preferredColor;
const rounds = {};
const mathRounds = new Map();
let round;

function applyColor() {
  const color = preferredColor ?? defaultColors[mode];
  document.body.dataset.color = color;
  for (const input of colors) input.checked = input.value === color;
  document.querySelector('meta[name="theme-color"]').content =
    getComputedStyle(document.body).backgroundColor;
}

function restoreColor() {
  try {
    const saved = localStorage.getItem(colorKey) ?? localStorage.getItem("vokabeltrainer.kartenfarbe");
    if ([...colors].some((input) => input.value === saved)) preferredColor = saved;
  } catch {
    // Training also works when the browser blocks storage.
  }
  applyColor();
}

// Selecting the current mode's default explicitly also makes it the shared color.
$("#colors").addEventListener("click", (event) => {
  if (!event.target.matches("input")) return;
  preferredColor = event.target.value;
  applyColor();
  try {
    localStorage.setItem(colorKey, preferredColor);
  } catch {
    // The chosen color still applies to the current session.
  }
});

function availableEntries(options) {
  return poolFor(options.mode === "germany" ? quiz.entries : dictionary.entries, options);
}

function startRound(options, retry) {
  const questions = options.mode === "math"
    ? retry ?? makeMathQuestions(options)
    : makeQuestions(retry?.map((q) => q.entry) ?? availableEntries(options), options);
  round = {
    options, questions, index: 0, answers: [], correct: 0,
    draft: "", denominator: "", hint: false, flipped: false,
  };
  rounds[mode] = round;
  render();
}

// Switching a calculation or number type keeps the draft for the previous exercise.
function switchMath(operation, kind) {
  const options = round.options;
  if (operation === options.operation && kind === options.kind) return;
  mathRounds.set(options.kind + options.operation, round);
  const saved = mathRounds.get(kind + operation);
  if (saved) {
    round = rounds.math = saved;
    render();
  } else {
    startRound({ ...options, kind, operation });
  }
}

async function loadQuiz() {
  const lists = await Promise.all(quizFiles.map(async (name) => {
    const response = await fetch(`quiz/${name}.json?v=7cfff98e6eff23ae08df46501ae0255c1e88351f`);
    if (!response.ok) throw new Error(name + " · HTTP " + response.status);
    return response.json();
  }));
  return { entries: quizEntries(lists), categories: lists.map((list) => list.category) };
}

async function selectMode(nextMode) {
  mode = nextMode;
  document.body.dataset.mode = mode;
  for (const button of modes) {
    button.setAttribute("aria-pressed", String(button.value === mode));
  }
  applyColor();

  const isQuiz = mode === "germany";
  const math = mode === "math";
  $("#mathControls").hidden = $("#mathNote").hidden = !math;
  $("#translationNote").hidden = isQuiz || math;
  $("#quizNote").hidden = !isQuiz;
  if (isQuiz && !quiz) {
    $("#training").hidden = $("#results").hidden = true;
    $("#configure").disabled = true;
    $("#inventory").textContent = "";
    $("#loading").hidden = false;
    $("#reload").hidden = true;
    $("#loadText").textContent = "Fragen werden geladen …";
    const quizButton = $('#modes button[value="germany"]');
    quizButton.disabled = true;
    try {
      quiz = await loadQuiz();
    } catch (error) {
      console.error(error);
      if (mode === "germany") {
        $("#loadText").textContent = "Die Quizfragen konnten nicht geladen werden.";
        $("#reload").hidden = false;
      }
      return;
    } finally {
      quizButton.disabled = false;
    }
    if (mode !== "germany") return;
  }
  $("#loading").hidden = true;
  $("#configure").disabled = false;
  if (!math) {
    $("#inventory").textContent = isQuiz
      ? quiz.entries.length + " Fragen · " + quiz.categories.length + " Kategorien"
      : dictionary.total.toLocaleString("de-DE") + " Einträge · " + dictionary.topics.length + " Themen";
  }

  // Each mode keeps its current question, including an unfinished answer.
  if (rounds[mode]) {
    round = rounds[mode];
    render();
  } else {
    const options = { mode, ...defaults[mode], direction: "en-de", count: 10 };
    if (!math && !availableEntries(options).length) {
      options.topic = "Alle";
      options.wordType = "Alle";
    }
    startRound(options);
  }
}

function readOptions() {
  if (mode === "math") {
    return {
      ...round.options, difficulty: difficulty.value, range: Number(range.value),
      count: countInput.valueAsNumber,
    };
  }
  return {
    mode,
    topic: topicSelect.value,
    wordType: wordTypeSelect.value,
    direction: directionSelect.value,
    count: countInput.valueAsNumber,
  };
}

function updateAvailable() {
  if (mode === "math") {
    countInput.max = 100;
    const fractions = round.options.kind === "fraction";
    const hints = {
      easy: fractions ? "Gleiche Nenner bis 10 und keine negativen Ergebnisse." : "Die zweite Zahl ist höchstens 10. Ergebnisse sind nie negativ.",
      medium: fractions ? "Verschiedene Nenner. Bei Minus kann das Ergebnis negativ sein." : "Beide Zahlen sind mindestens 2. Bei Minus kann das Ergebnis negativ sein.",
      hard: fractions ? "Verschiedene Nenner und negative Brüche." : "Auch negative Zahlen in der Aufgabe.",
    };
    const limit = fractions ? "Der Zahlenbereich gilt für die Zähler." : "Der Zahlenbereich gilt für die Aufgabe.";
    $("#available").textContent = hints[difficulty.value] + " " + limit + " Das Ergebnis darf größer sein.";
    $("#settingsForm button[type=submit]").disabled = false;
    return;
  }
  const available = availableEntries(readOptions()).length;
  countInput.max = available;
  if (countInput.valueAsNumber > available) countInput.value = available;
  const unit = mode === "germany" ? "Fragen" : mode === "article" ? "Nomen mit Artikel" : "Einträge";
  $("#available").textContent = available.toLocaleString("de-DE") + " " + unit + " verfügbar";
  $("#settingsForm button[type=submit]").disabled = !available;
}

function openSettings() {
  const { topic, wordType, direction, count } = round.options;
  const isQuiz = mode === "germany";
  const math = mode === "math";
  difficulty.parentElement.hidden = range.parentElement.hidden = !math;
  topicSelect.parentElement.hidden = math;
  directionSelect.parentElement.hidden = wordTypeSelect.parentElement.hidden = isQuiz || math || mode === "article";
  countInput.value = count;
  if (math) {
    difficulty.value = round.options.difficulty;
    range.value = round.options.range;
    $("#countLabel").textContent = "Aufgaben pro Runde";
  } else {
    configureVocabulary(topic, wordType, direction);
  }
  updateAvailable();
  settings.showModal();
  (math ? difficulty : topicSelect).focus();
}

function configureVocabulary(topic, wordType, direction) {
  const isQuiz = mode === "germany";
  $("#topicLabel").textContent = isQuiz ? "Kategorie" : "Thema";
  $("#countLabel").textContent = isQuiz ? "Fragen pro Runde" : "Wörter pro Runde";
  const topics = isQuiz ? quiz.categories : dictionary.topics.map((item) => item.name);
  topicSelect.replaceChildren(new Option(isQuiz ? "Alle Kategorien" : "Alle Themen", "Alle"));
  for (const name of topics) topicSelect.add(new Option(topicLabel(name), name));
  topicSelect.value = topic;
  wordTypeSelect.value = wordType;
  directionSelect.value = direction;
}

function renderStatus() {
  const total = round.questions.length;
  const cards = mode === "cards";
  const unit = { germany: "Frage", cards: "Karte", math: "Aufgabe" }[mode] ?? "Wort";
  $("#position").textContent = unit + " " + (round.index + 1) + " von " + total;
  $("#score").textContent = round.correct + (cards ? " gewusst" : " richtig");
  const bar = $("#progress");
  bar.replaceChildren();
  bar.classList.toggle("continuous", total > 20);
  if (total > 20) {
    bar.style.setProperty("--done", (100 * round.answers.length / total) + "%");
    return;
  }
  for (let i = 0; i < total; i++) {
    const segment = document.createElement("i");
    if (round.answers[i]) segment.className = round.answers[i].correct ? "hit" : "miss";
    else if (i === round.index) segment.className = "current";
    bar.append(segment);
  }
}

function renderQuestion({ entry, prompt, expected }, answer) {
  const article = mode === "article";
  const isQuiz = mode === "germany";
  const reversed = round.options.direction === "de-en";
  const german = isQuiz || article || (round.flipped !== reversed);
  const title = $("#word");
  const before = $("#beforeWord");
  const meaning = $("#meaning");

  $("#topic").textContent = topicLabel(entry.topic);
  $("#topicIcon").setAttribute("href", "#" + (topicIcons[entry.topic] ?? "book"));
  $("#wordType").hidden = isQuiz;
  $("#wordType").textContent = wordTypes[entry.wordType] ?? "";
  $("#direction").hidden = isQuiz || article;
  $("#source").textContent = reversed ? "DE" : "EN";
  $("#target").textContent = reversed ? "EN" : "DE";

  before.hidden = !(article || round.flipped);
  before.textContent = article ? "Welcher Artikel passt?" : round.flipped ? prompt : "";
  before.lang = article || reversed ? "de" : "en";
  meaning.hidden = !article;
  meaning.textContent = article ? entry.english : "";
  title.textContent = article && answer ? entry.german : round.flipped ? expected : prompt;
  title.lang = german ? "de" : "en";
  const length = article ? entry.german.length : title.textContent.length;
  title.className = isQuiz ? "quiz" : length > 17 ? "long" : length > 11 ? "medium" : "";
  title.classList.toggle("blank", article && !answer);
}

function renderWriting({ entry, expected }, answer) {
  const german = round.options.direction === "en-de";
  const noun = german && entry.wordType === "Nomen";
  const label = german ? (noun ? "Deutsch mit Artikel" : "Auf Deutsch") : "Auf Englisch";
  const hint = noun ? expected.replace(/^(der|die|das) /i, "") : expected.replace(/^(the|to) /i, "");
  input.placeholder = answer && !round.draft ? "Keine Antwort" : label;
  input.lang = german ? "de" : "en";
  input.setAttribute("aria-label", "Deine Übersetzung · " + label);
  input.value = round.draft;
  input.readOnly = Boolean(answer);
  input.required = !answer;
  input.setCustomValidity("");
  input.classList.toggle("correct", Boolean(answer?.correct));
  $("#tools").hidden = Boolean(answer);
  $("#writeActions").hidden = Boolean(answer);
  $("#characters").hidden = !german;
  $("#hint").disabled = round.hint;
  $("#hint span").textContent = round.hint ? hint.charAt(0) + "…" : "Tipp";
}

function renderChoices({ choices, expected }, answer) {
  for (const [index, button] of choiceButtons[mode].entries()) {
    if (choices) {
      button.value = choices[index];
      button.querySelector("span").textContent = button.value;
    }
    button.disabled = Boolean(answer);
    button.classList.toggle("correct", Boolean(answer) && button.value === expected);
    button.classList.toggle("wrong", Boolean(answer && !answer.correct && button.value === answer.given));
  }
}

function renderMathControls() {
  const options = round.options;
  mathKind.value = options.kind;
  for (const button of operations) {
    button.setAttribute("aria-pressed", String(button.value === options.operation));
  }
  const level = difficulty.querySelector(`option[value="${options.difficulty}"]`).textContent;
  $("#inventory").textContent = level + " · Zahlen bis " + options.range.toLocaleString("de-DE");
  $("#mathNote").textContent = round.questions[0].split
    ? "Bei ganzen Ergebnissen gibst du als Nenner 1 ein."
    : "Über „Runde anpassen“ wählst du Schwierigkeit und Zahlenbereich.";
}

function term([top, bottom], fraction, parenthesize = false) {
  const operand = document.createElement("span");
  const number = String(top).replace("-", "−");
  if (fraction) {
    const above = document.createElement("span");
    const below = document.createElement("span");
    above.textContent = number;
    below.textContent = bottom;
    operand.className = "fraction";
    operand.append(above, below);
  } else {
    operand.textContent = number;
  }
  if (!parenthesize || top >= 0) return operand;
  const group = document.createElement("span");
  group.append("(", operand, ")");
  return group;
}

function clearMathError() {
  $("#mathError").textContent = "";
  numerator.removeAttribute("aria-invalid");
  denominator.removeAttribute("aria-invalid");
}

function renderMath({ left, operator, right, prompt, split }, answer) {
  const fractions = round.options.kind === "fraction";
  const expression = $("#expression");
  const sign = document.createElement("span");
  const equals = document.createElement("span");
  sign.textContent = operator;
  equals.textContent = "=";
  sign.className = equals.className = "operator";
  expression.replaceChildren(term(left, fractions), sign, term(right, fractions, true), equals);
  expression.setAttribute("aria-label", prompt + " gleich");
  numerator.placeholder = split ? "Zähler" : "Ergebnis";
  numerator.setAttribute("aria-label", numerator.placeholder);
  numerator.enterKeyHint = split ? "next" : "done";
  numerator.value = round.draft;
  denominator.parentElement.hidden = denominator.disabled = !split;
  denominator.value = round.denominator;
  numerator.readOnly = denominator.readOnly = Boolean(answer);
  $("#mathActions").hidden = Boolean(answer);
  clearMathError();
}

function renderFeedback(question, answer) {
  const note = $("#feedback");
  note.replaceChildren();
  $("#feedbackActions").hidden = !answer;
  const correction = $("#correction");
  correction.hidden = !canCorrectAnswer(round);
  if (!answer) return;

  for (const [button, digit] of [[correction, "8"], [$("#next"), "9"]]) {
    if (mode === "write") button.removeAttribute("aria-keyshortcuts");
    else button.setAttribute("aria-keyshortcuts", digit);
  }
  $("#next span").textContent = round.index + 1 === round.questions.length ? "Auswertung" : "Weiter";
  note.classList.toggle("correct", answer.correct);
  if (mode === "math") {
    if (answer.correct) {
      note.textContent = answer.reduced ? "Richtig!" : "Richtig! Gekürzt ergibt das " + question.expected + ".";
    } else {
      note.textContent = (answer.given ? "Richtig wäre " : "Die Lösung ist ") + question.expected + ".";
    }
    return;
  }
  if (mode === "germany") {
    const line = document.createElement("span");
    const verdict = document.createElement("strong");
    verdict.textContent = answer.correct ? "Richtig!" : "Richtig wäre „" + question.expected + "“.";
    const link = document.createElement("a");
    link.href = question.entry.source;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Quelle ↗";
    line.append(verdict, " " + question.entry.explanation + " ", link);
    note.append(line);
    return;
  }
  if (mode === "article") {
    note.textContent = answer.correct ? "Richtig!" : "Hier passt „" + question.expected + "“.";
    return;
  }
  let message = "Die Lösung ist ";
  if (answer.correct) message = "Richtig! ";
  else if (answer.articleError) message = "Das Wort stimmt. Mit Artikel heißt es ";
  else if (answer.given) message = "Richtig wäre ";
  const line = document.createElement("span");
  const solution = document.createElement("strong");
  solution.lang = input.lang;
  solution.textContent = question.expected;
  line.append(message, solution);
  note.append(line);
}

function render() {
  const question = round.questions[round.index];
  const math = mode === "math";
  if (math) renderMathControls();
  $("#training").hidden = !question;
  $("#results").hidden = Boolean(question);
  if (!question) {
    renderResults();
    return;
  }

  const answer = round.answers[round.index];
  renderStatus();
  $(".metadata").hidden = $(".question").hidden = math;
  $("#mathForm").hidden = !math;
  if (math) renderMath(question, answer);
  else renderQuestion(question, answer);
  $("#answerForm").hidden = mode !== "write";
  $("#flashActions").hidden = mode !== "cards";
  $("#articles").hidden = mode !== "article";
  $("#quizChoices").hidden = mode !== "germany";
  if (mode === "write") renderWriting(question, answer);
  if (choiceButtons[mode]) renderChoices(question, answer);
  if (mode === "cards") {
    $("#flip").hidden = round.flipped;
    $("#unknown").hidden = !round.flipped;
    $("#known").hidden = !round.flipped;
  }
  renderFeedback(question, answer);
}

function focusExercise() {
  if ($("#training").hidden) $("#resultHeading").focus();
  else if (mode === "write") input.focus();
  else if (mode === "math") numerator.focus();
  else if (mode === "cards") $("#flip").focus();
  else {
    choiceButtons[mode][0].focus();
    // On small screens the previous explanation may have scrolled the question out of view.
    if (mode === "germany" && $("#training").getBoundingClientRect().top < 0) {
      $("#training").scrollIntoView({ block: "start" });
    }
  }
}

function advance() {
  if (!round.answers[round.index]) return;
  round.index++;
  round.draft = "";
  round.denominator = "";
  round.hint = false;
  round.flipped = false;
  render();
  focusExercise();
}

function grade(given, known) {
  const question = round.questions[round.index];
  if (!question || round.answers[round.index]) return;
  const result = mode === "cards" ? null : checkAnswer(question, given);
  const correct = mode === "cards" ? known : result === "correct";
  recordAnswer({ correct, given, articleError: result === "article" });
}

function recordAnswer(answer) {
  if (!saveAnswer(round, answer)) return;
  if (mode === "cards") {
    advance();
  } else {
    render();
    $("#next").focus();
  }
}

function renderResults() {
  const cards = mode === "cards";
  const total = round.questions.length;
  const missed = round.answers.filter((answer) => !answer.correct);
  const percent = Math.round(round.correct * 100 / total);
  $("#resultCount").textContent = round.correct + " von " + total;
  $("#statistics").textContent = cards
    ? percent + " % gewusst · " + missed.length + " zum Wiederholen"
    : percent + " % richtig · " + missed.length + " falsch";
  $("#retry").hidden = !missed.length;
  $("#retry span").textContent = cards ? "Karten wiederholen" : "Fehler wiederholen";
  $("#restart").className = missed.length ? "outline" : "primary";
  $("#mistakes").replaceChildren(...missed.map(({ question, given }) => {
    const { entry, prompt, expected } = question;
    const item = document.createElement("li");
    const solution = document.createElement("strong");
    const details = document.createElement("small");
    solution.textContent = mode === "article" ? entry.german : expected;
    const info = [];
    if (entry) info.push(topicLabel(entry.topic));
    if (entry?.wordType) info.push(wordTypes[entry.wordType]);
    if (!cards) info.push("Deine Antwort „" + (given || "–") + "“");
    details.textContent = info.join(" · ");
    const task = mode === "article" ? entry.english : prompt;
    item.append(task + (mode === "math" ? " = " : " → "), solution, details);
    return item;
  }));
}

for (const button of modes) {
  button.addEventListener("click", () => selectMode(button.value).catch(showLoadError));
}
$("#configure").addEventListener("click", openSettings);
$("#close").addEventListener("click", () => settings.close());
$("#cancel").addEventListener("click", () => settings.close());
topicSelect.addEventListener("change", updateAvailable);
wordTypeSelect.addEventListener("change", updateAvailable);
difficulty.addEventListener("change", updateAvailable);
$("#settingsForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const options = readOptions();
  if (mode === "math" && ["difficulty", "range", "count"].some((key) => round.options[key] !== options[key])) {
    mathRounds.clear();
  }
  settings.close();
  startRound(options);
  focusExercise();
});

for (const button of operations) {
  button.addEventListener("click", () => switchMath(button.value, mathKind.value));
}
mathKind.addEventListener("change", () => switchMath(round.options.operation, mathKind.value));
$("#mathForm").addEventListener("input", () => {
  clearMathError();
  round.draft = numerator.value;
  round.denominator = denominator.value;
});
$("#sign").addEventListener("click", () => {
  const text = numerator.value.trim();
  numerator.value = /^[-−]/.test(text) ? text.slice(1) : "-" + text.replace(/^\+/, "");
  numerator.dispatchEvent(new Event("input", { bubbles: true }));
  numerator.focus();
});
$("#mathSkip").addEventListener("click", () => {
  round.draft = round.denominator = "";
  recordAnswer({ correct: false, given: "" });
});
$("#mathForm").addEventListener("submit", (event) => {
  event.preventDefault();
  submitMath();
});

function submitMath(fromNumerator = false) {
  if (round.answers[round.index]) return;
  const question = round.questions[round.index];
  const answer = checkMathAnswer(question, numerator.value, denominator.value);
  if (fromNumerator && answer.field === "denominator" && !denominator.value) {
    denominator.focus();
    return;
  }
  if (answer.error) {
    const field = answer.field === "numerator" ? numerator : denominator;
    $("#mathError").textContent = answer.error;
    field.setAttribute("aria-invalid", "true");
    field.focus();
    field.select();
    return;
  }
  recordAnswer(answer);
}

function handleMathKeys(event, digit) {
  const { target, key } = event;
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey ||
      event.metaKey || event.shiftKey) return;
  const inField = target === numerator || target === denominator;
  if (digit && (!inField || !key || key === "Unidentified")) {
    // Let normal text entry handle digits. TV remotes may only send key codes.
    event.preventDefault();
    const field = inField ? target : numerator;
    field.focus();
    field.setRangeText(digit, field.selectionStart, field.selectionEnd, "end");
    field.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  if (!inField) return;
  const down = target === numerator && key === "ArrowDown";
  const up = target === denominator && key === "ArrowUp";
  if (!denominator.disabled && (up || down)) {
    event.preventDefault();
    const field = up ? numerator : denominator;
    field.focus();
    field.select();
  }
  if (key === "Enter" || key === "OK" || event.keyCode === 13) {
    event.preventDefault();
    if (!event.repeat) submitMath(target === numerator);
  }
}

input.addEventListener("input", () => {
  round.draft = input.value;
  input.setCustomValidity("");
});
$("#answerForm").addEventListener("submit", (event) => {
  event.preventDefault();
  if (round.answers[round.index]) return advance();
  if (!input.value.trim()) {
    input.setCustomValidity("Bitte gib eine Antwort ein.");
    input.reportValidity();
    return;
  }
  round.draft = input.value;
  grade(input.value);
});
$("#skip").addEventListener("click", () => {
  round.draft = "";
  grade("");
});
$("#hint").addEventListener("click", () => {
  round.hint = true;
  renderWriting(round.questions[round.index]);
  input.focus();
});
for (const button of document.querySelectorAll("#characters button")) {
  button.addEventListener("mousedown", (event) => event.preventDefault());
  button.addEventListener("click", () => {
    if (input.value.length < input.maxLength || input.selectionStart !== input.selectionEnd) {
      input.setRangeText(button.textContent, input.selectionStart, input.selectionEnd, "end");
      input.dispatchEvent(new Event("input"));
    }
    input.focus();
  });
}

$("#flip").addEventListener("click", () => {
  round.flipped = true;
  render();
  $("#known").focus();
});
$("#unknown").addEventListener("click", () => grade("", false));
$("#known").addEventListener("click", () => grade("", true));
for (const button of Object.values(choiceButtons).flat()) {
  button.addEventListener("click", () => grade(button.value));
}
document.addEventListener("keydown", (event) => {
  if (mode === "write" || settings.open || $("#training").hidden) return;
  const digit = shortcutDigit(event);
  if (mode === "math") {
    if (event.repeat && ["Enter", "OK", "8", "9"].includes(event.key)) {
      event.preventDefault();
      return;
    }
    if (!round.answers[round.index]) return handleMathKeys(event, digit);
  }
  if (!digit) return;
  // Several modes share the same numbers. Only activate a visible, enabled action.
  for (const button of document.querySelectorAll(`#training button[aria-keyshortcuts="${digit}"]:enabled`)) {
    if (button.closest("[hidden]")) continue;
    event.preventDefault();
    button.click();
    return;
  }
});

$("#correction").addEventListener("click", () => {
  if (!reopenQuestion(round)) return;
  render();
  focusExercise();
  if (mode === "math") numerator.select();
});
$("#next").addEventListener("click", advance);
$("#retry").addEventListener("click", () => {
  const missed = round.answers.filter((a) => !a.correct).map((a) => a.question);
  startRound(round.options, missed);
  focusExercise();
});
$("#restart").addEventListener("click", () => {
  startRound(round.options);
  focusExercise();
});
$("#reload").addEventListener("click", () => {
  if (mode === "germany" && !quiz) return selectMode(mode).catch(showLoadError);
  location.reload();
});

async function init() {
  restoreColor();
  $("#loadText").textContent = "Wörter werden geladen …";
  const response = await fetch("dictionary.json?v=7cfff98e6eff23ae08df46501ae0255c1e88351f");
  if (!response.ok) throw new Error("Wörterbuch · HTTP " + response.status);
  dictionary = await response.json();
  if (!dictionary.entries?.length) throw new Error("Das Wörterbuch ist leer.");

  wordTypeSelect.add(new Option("Alle Wortarten", "Alle"));
  for (const type of dictionary.wordTypes) wordTypeSelect.add(new Option(type, type));

  $("#colors").hidden = false;
  for (const button of modes) button.disabled = false;
  const links = { "#deutschlandquiz": "germany", "#rechenquiz": "math" };
  await selectMode(links[location.hash] ?? "write");
}

function showLoadError(error) {
  console.error(error);
  $("#training").hidden = $("#results").hidden = true;
  $("#configure").disabled = true;
  $("#loading").hidden = false;
  $("#loadText").textContent = dictionary
    ? "Die Aufgabe konnte nicht angezeigt werden. Bitte lade die Seite neu."
    : "Das Wörterbuch konnte nicht geladen werden.";
  $("#reload").hidden = false;
}

init().catch(showLoadError);

import { checkAnswer, makeQuestions, poolFor, quizEntries, quizFiles, shortcutDigit } from "./training.mjs?v=067fe7f295392a97516eb98f5ca315ecdfd06604";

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
const colors = document.querySelectorAll("#colors input");
const colorKey = "vokabeltrainer.farbe";
const defaultColors = { write: "salbei", cards: "lavendel", article: "pfirsich", germany: "himmelblau" };

const topicNames = { Behoerden: "Behörden", Gefuehle: "Gefühle", Koerper: "Körper" };
const topicLabel = (topic) => topicNames[topic] ?? topic;
const topicIcons = {
  Haus: "house", Natur: "leaf", Stadt: "city",
  Bundesländer: "pin", Städte: "city", Flüsse: "waves", Persönlichkeiten: "person",
  Inseln: "lighthouse", Berge: "mountains", Sehenswürdigkeiten: "landmark", "Deutsche Geschichte": "history",
};
const wordTypes = { Nomen: "Nomen", Verben: "Verb", Adjektive: "Adjektiv" };
const defaults = {
  write: { topic: "Haus", wordType: "Alle" },
  cards: { topic: "Natur", wordType: "Nomen" },
  article: { topic: "Stadt", wordType: "Nomen" },
  germany: { topic: "Alle", wordType: "Alle" },
};

let dictionary;
let quiz;
let mode = "write";
let preferredColor;
const rounds = {};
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

function startRound(options, pool = availableEntries(options)) {
  const questions = makeQuestions(pool, options);
  round = {
    options, questions, index: 0, answers: [], correct: 0,
    draft: "", hint: false, flipped: false,
  };
  rounds[mode] = round;
  render();
}

async function loadQuiz() {
  const lists = await Promise.all(quizFiles.map(async (name) => {
    const response = await fetch(`quiz/${name}.json?v=067fe7f295392a97516eb98f5ca315ecdfd06604`);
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
  $("#translationNote").hidden = isQuiz;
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
  $("#inventory").textContent = isQuiz
    ? quiz.entries.length + " Fragen · " + quiz.categories.length + " Kategorien"
    : dictionary.total.toLocaleString("de-DE") + " Einträge · " + dictionary.topics.length + " Themen";

  // Each mode keeps its current question, including an unfinished answer.
  if (rounds[mode]) {
    round = rounds[mode];
    render();
  } else {
    const options = { mode, ...defaults[mode], direction: "en-de", count: 10 };
    if (!availableEntries(options).length) {
      options.topic = "Alle";
      options.wordType = "Alle";
    }
    startRound(options);
  }
}

function readOptions() {
  return {
    mode,
    topic: topicSelect.value,
    wordType: wordTypeSelect.value,
    direction: directionSelect.value,
    count: countInput.valueAsNumber,
  };
}

function updateAvailable() {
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
  $("#topicLabel").textContent = isQuiz ? "Kategorie" : "Thema";
  $("#countLabel").textContent = isQuiz ? "Fragen pro Runde" : "Wörter pro Runde";
  const topics = isQuiz ? quiz.categories : dictionary.topics.map((item) => item.name);
  topicSelect.replaceChildren(new Option(isQuiz ? "Alle Kategorien" : "Alle Themen", "Alle"));
  for (const name of topics) topicSelect.add(new Option(topicLabel(name), name));
  topicSelect.value = topic;
  wordTypeSelect.value = wordType;
  directionSelect.value = direction;
  countInput.value = count;
  directionSelect.parentElement.hidden = isQuiz || mode === "article";
  wordTypeSelect.parentElement.hidden = isQuiz || mode === "article";
  updateAvailable();
  settings.showModal();
  topicSelect.focus();
}

function renderStatus() {
  const total = round.questions.length;
  const cards = mode === "cards";
  const unit = mode === "germany" ? "Frage" : cards ? "Karte" : "Wort";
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

function renderFeedback(question, answer) {
  const note = $("#feedback");
  note.replaceChildren();
  const next = $("#next");
  next.hidden = !answer;
  if (!answer) return;

  if (choiceButtons[mode]) next.setAttribute("aria-keyshortcuts", "9");
  else next.removeAttribute("aria-keyshortcuts");
  $("#next span").textContent = round.index + 1 === round.questions.length ? "Auswertung" : "Weiter";
  note.classList.toggle("correct", answer.correct);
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
  $("#training").hidden = !question;
  $("#results").hidden = Boolean(question);
  if (!question) {
    renderResults();
    return;
  }

  const answer = round.answers[round.index];
  renderStatus();
  renderQuestion(question, answer);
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
  round.answers.push({ question, correct, given, articleError: result === "article" });
  if (correct) round.correct++;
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
    details.textContent = topicLabel(entry.topic);
    if (entry.wordType) details.textContent += " · " + wordTypes[entry.wordType];
    if (!cards) details.textContent += " · Deine Antwort „" + (given || "–") + "“";
    item.append((mode === "article" ? entry.english : prompt) + " → ", solution, details);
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
$("#settingsForm").addEventListener("submit", (event) => {
  event.preventDefault();
  settings.close();
  startRound(readOptions());
  focusExercise();
});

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
  if (!digit) return;
  // Several modes share the same numbers. Only activate a visible, enabled action.
  for (const button of document.querySelectorAll(`#training button[aria-keyshortcuts="${digit}"]:enabled`)) {
    if (button.closest("[hidden]")) continue;
    event.preventDefault();
    button.click();
    return;
  }
});

$("#next").addEventListener("click", advance);
$("#retry").addEventListener("click", () => {
  const missed = round.answers.filter((a) => !a.correct).map((a) => a.question.entry);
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
  const response = await fetch("dictionary.json?v=067fe7f295392a97516eb98f5ca315ecdfd06604");
  if (!response.ok) throw new Error("Wörterbuch · HTTP " + response.status);
  dictionary = await response.json();
  if (!dictionary.entries?.length) throw new Error("Das Wörterbuch ist leer.");

  wordTypeSelect.add(new Option("Alle Wortarten", "Alle"));
  for (const type of dictionary.wordTypes) wordTypeSelect.add(new Option(type, type));

  $("#colors").hidden = false;
  for (const button of modes) button.disabled = false;
  await selectMode(location.hash === "#deutschlandquiz" ? "germany" : "write");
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

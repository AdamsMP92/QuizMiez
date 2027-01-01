import {
  canCorrectAnswer, checkAnswer, grammarExercises, isCloze, makeQuestions, poolFor, quizEntries, quizFiles,
  reopenQuestion, saveAnswer, shortcutDigit,
} from "./training.mjs?v=c55dbc234aa7dc72b0b0edc5d98be9ff9c582b57";
import { checkMathAnswer, makeMathQuestions } from "./math.mjs?v=c55dbc234aa7dc72b0b0edc5d98be9ff9c582b57";

const $ = (selector) => document.querySelector(selector);
const modeButtons = document.querySelectorAll("#modes button, #vocabularyTabs button");
const articleButtons = document.querySelectorAll("#articles button");
const quizButtons = document.querySelectorAll("#quizChoices button");
const input = $("#answer");
const settings = $("#settings");
const topicSelect = $("#topicSelect");
const wordTypeSelect = $("#wordTypeSelect");
const directionSelect = $("#directionSelect");
const countInput = $("#countInput");
const grammarTabs = $("#grammarTabs");
const grammarFilter = $("#grammarFilter");
const grammarExercise = $("#grammarExercise");
const grammarDifficulty = $("#grammarDifficulty");
const mathKind = $("#mathKind");
const operations = document.querySelectorAll("#operations button");
const difficulty = $("#difficulty");
const range = $("#range");
const numerator = $("#numerator");
const denominator = $("#denominator");
const colors = document.querySelectorAll("#colors input");
const colorKey = "vokabeltrainer.farbe";
const quizSound = $("#quizSound");
const soundKey = "vokabeltrainer.toene";
const QuizAudioContext = window.AudioContext ?? window.webkitAudioContext;
const defaultColors = { write: "salbei", cards: "salbei", article: "pfirsich", germany: "himmelblau", math: "salbei" };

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
  article: { exercise: "definite", topic: "Stadt", wordType: "Nomen", difficulty: "all" },
  germany: { topic: "Alle", wordType: "Alle" },
  math: { operation: "divide", kind: "integer", difficulty: "easy", range: 10 },
};

let dictionary;
let quiz;
let quizAudio;
let grammar;
let mode = "write";
let vocabularyMode = "write";
let preferredColor;
const rounds = {};
const mathRounds = new Map();
const grammarRounds = new Map();
const articleRules = {
  der: "Im Nominativ steht „der“ vor männlichen Nomen in der Einzahl.",
  die: "Im Nominativ steht „die“ vor weiblichen Nomen in der Einzahl und vor allen Nomen in der Mehrzahl.",
  das: "Im Nominativ steht „das“ vor sächlichen Nomen in der Einzahl.",
};
let round;

function applyColor() {
  const color = preferredColor ?? defaultColors[mode];
  document.body.dataset.color = color;
  for (const input of colors) input.checked = input.value === color;
  document.querySelector('meta[name="theme-color"]').content =
    getComputedStyle(document.body).backgroundColor;
}

function restorePreferences() {
  try {
    const saved = localStorage.getItem(colorKey) ?? localStorage.getItem("vokabeltrainer.kartenfarbe");
    if ([...colors].some((input) => input.value === saved)) preferredColor = saved;
    const sound = localStorage.getItem(soundKey) ?? localStorage.getItem("vokabeltrainer.deutschlandquiz.toene");
    quizSound.checked = sound !== "false";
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

function stopQuizSounds() {
  if (!quizAudio) return;
  quizAudio.close().catch(() => {});
  quizAudio = null;
}

quizSound.addEventListener("change", () => {
  if (!quizSound.checked) stopQuizSounds();
  try {
    localStorage.setItem(soundKey, String(quizSound.checked));
  } catch {
    // Keep the switch usable even when storage is blocked.
  }
});

async function playQuizTone(answer) {
  if (!quizSound.checked || !QuizAudioContext) return;
  try {
    // Create or resume audio during the answer gesture, including on Safari.
    if (!quizAudio) quizAudio = new QuizAudioContext();
    const audio = quizAudio;
    if (audio.state !== "running") await audio.resume();
    // Flashcards advance automatically, even while the audio context is resuming.
    const index = mode === "cards" ? round.answers.length - 1 : round.index;
    if (audio !== quizAudio || round.answers[index] !== answer) return;

    const now = audio.currentTime;
    function tone(delay, duration, pitch, endPitch = pitch) {
      const start = now + delay;
      const end = start + duration;
      const wave = audio.createOscillator();
      const volume = audio.createGain();
      wave.frequency.setValueAtTime(pitch, start);
      wave.frequency.exponentialRampToValueAtTime(endPitch, end);
      volume.gain.setValueAtTime(0, start);
      volume.gain.linearRampToValueAtTime(0.1, start + 0.012);
      volume.gain.exponentialRampToValueAtTime(0.0001, end);
      wave.connect(volume);
      volume.connect(audio.destination);
      wave.start(start);
      wave.stop(end);
    }

    if (answer.correct) {
      tone(0, 0.18, 580);
      tone(0.105, 0.28, 870);
    } else {
      tone(0, 0.34, 380, 210);
    }
  } catch {
    // Audio may be unavailable. The visual feedback still works.
  }
}

function availableEntries(options) {
  if (isCloze(options)) return poolFor(grammar[options.exercise], options);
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
  if (mode === "article") grammarRounds.set(options.exercise, round);
  render();
}

function startGrammar(options) {
  // A level or topic can have fewer tasks than the previous selection.
  const count = Math.min(options.count, availableEntries(options).length);
  startRound({ ...options, count });
}

function switchGrammar(exercise) {
  if (exercise === round.options.exercise) return;
  const saved = grammarRounds.get(exercise);
  if (saved) {
    round = rounds.article = saved;
    render();
    return;
  }
  startGrammar({ ...round.options, exercise });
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
    const response = await fetch(`quiz/${name}.json?v=c55dbc234aa7dc72b0b0edc5d98be9ff9c582b57`);
    if (!response.ok) throw new Error(name + " · HTTP " + response.status);
    return response.json();
  }));
  return { entries: quizEntries(lists), categories: lists.map((list) => list.category) };
}

async function loadGrammar() {
  const names = Object.keys(grammarExercises).filter((name) => name !== "definite");
  return Object.fromEntries(await Promise.all(names.map(async (name) => {
    const response = await fetch(`grammar/${name}.json?v=c55dbc234aa7dc72b0b0edc5d98be9ff9c582b57`);
    if (!response.ok) throw new Error(name + " · HTTP " + response.status);
    return [name, await response.json()];
  })));
}

async function selectMode(nextMode) {
  // The vocabulary tab returns to the last exercise. Each exercise keeps its own round.
  mode = nextMode === "vocabulary" ? vocabularyMode : nextMode;
  const isVocabulary = mode === "write" || mode === "cards";
  if (isVocabulary) vocabularyMode = mode;
  $("#vocabularyTabs").hidden = !isVocabulary;
  document.body.dataset.mode = mode;
  for (const button of modeButtons) {
    const active = button.value === "vocabulary" ? isVocabulary : button.value === mode;
    button.setAttribute("aria-pressed", String(active));
  }
  applyColor();

  const isQuiz = mode === "germany";
  const math = mode === "math";
  const isGrammar = mode === "article";
  $("#mathControls").hidden = $("#mathNote").hidden = !math;
  $("#grammarControls").hidden = !isGrammar || !grammar;
  $("#translationNote").hidden = !isVocabulary;
  $("#quizNote").hidden = !isQuiz;
  if ((isQuiz && !quiz) || (isGrammar && !grammar)) {
    $("#training").hidden = $("#results").hidden = $("#grammarNote").hidden = true;
    $("#configure").disabled = true;
    $("#inventory").textContent = "";
    $("#loading").hidden = false;
    $("#reload").hidden = true;
    $("#loadText").textContent = isGrammar ? "Grammatikübungen werden geladen …" : "Fragen werden geladen …";
    const quizButton = $(`#modes button[value="${nextMode}"]`);
    quizButton.disabled = true;
    try {
      if (isGrammar) grammar = await loadGrammar();
      else quiz = await loadQuiz();
    } catch (error) {
      console.error(error);
      if (mode === nextMode) {
        $("#loadText").textContent = isGrammar
          ? "Die Grammatikübungen konnten nicht geladen werden."
          : "Die Quizfragen konnten nicht geladen werden.";
        $("#reload").hidden = false;
      }
      return;
    } finally {
      quizButton.disabled = false;
    }
    if (mode !== nextMode) return;
    $("#grammarControls").hidden = !isGrammar;
  }
  $("#loading").hidden = true;
  $("#configure").disabled = false;
  if (!math && !isGrammar) {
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
  if (mode === "article") {
    return {
      ...round.options, exercise: grammarExercise.value, difficulty: grammarDifficulty.value,
      topic: topicSelect.value, count: countInput.valueAsNumber,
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
  const options = readOptions();
  const available = availableEntries(options).length;
  countInput.max = available;
  if (countInput.valueAsNumber > available) countInput.value = available;
  const units = { germany: "Fragen", article: isCloze(options) ? "Aufgaben" : "Nomen mit Artikel" };
  const unit = units[mode] ?? "Einträge";
  $("#available").textContent = available.toLocaleString("de-DE") + " " + unit + " verfügbar";
  $("#settingsForm button[type=submit]").disabled = !available;
}

function openSettings() {
  const { topic, wordType, direction, count } = round.options;
  const isQuiz = mode === "germany";
  const math = mode === "math";
  difficulty.parentElement.hidden = range.parentElement.hidden = !math;
  grammarExercise.parentElement.hidden = mode !== "article";
  grammarDifficulty.parentElement.hidden = true;
  topicSelect.parentElement.hidden = math;
  directionSelect.parentElement.hidden = wordTypeSelect.parentElement.hidden = isQuiz || math || mode === "article";
  countInput.value = count;
  if (math) {
    difficulty.value = round.options.difficulty;
    range.value = round.options.range;
    $("#countLabel").textContent = "Aufgaben pro Runde";
  } else {
    configureVocabulary(topic, wordType, direction);
    if (mode === "article") {
      grammarExercise.value = round.options.exercise;
      grammarDifficulty.value = round.options.difficulty;
      configureGrammar();
    }
  }
  updateAvailable();
  settings.showModal();
  (math ? difficulty : mode === "article" ? grammarExercise : topicSelect).focus();
}

function configureGrammar() {
  const definite = grammarExercise.value === "definite";
  grammarDifficulty.parentElement.hidden = definite;
  topicSelect.parentElement.hidden = !definite;
  $("#countLabel").textContent = "Aufgaben pro Runde";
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
  const unit = { germany: "Frage", cards: "Karte", math: "Aufgabe", article: "Aufgabe" }[mode] ?? "Wort";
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
  const cloze = isCloze(round.options);
  const isQuiz = mode === "germany";
  const reversed = round.options.direction === "de-en";
  const german = isQuiz || article || (round.flipped !== reversed);
  const title = $("#word");
  const before = $("#beforeWord");
  const meaning = $("#meaning");

  const exercise = round.options.exercise;
  $("#topic").textContent = cloze ? grammarExercises[exercise].name : topicLabel(entry.topic);
  $("#topicIcon").setAttribute("href", "#" + (topicIcons[entry.topic] ?? "book"));
  $("#wordType").hidden = isQuiz;
  $("#wordType").textContent = cloze
    ? grammarDifficulty.querySelector(`option[value="${entry.level}"]`).textContent
    : wordTypes[entry.wordType] ?? "";
  $("#direction").hidden = isQuiz || article;
  $("#source").textContent = reversed ? "DE" : "EN";
  $("#target").textContent = reversed ? "EN" : "DE";

  const instructions = {
    definite: "Welcher Artikel passt?",
    plural: "Bilde die Mehrzahl des genannten Nomens.",
    spelling: "Wie schreibt man das in Deutschland?",
  };
  before.textContent = article ? instructions[exercise] ?? "" : round.flipped ? prompt : "";
  before.hidden = !before.textContent;
  before.lang = article || reversed ? "de" : "en";
  meaning.hidden = !article || cloze;
  meaning.textContent = meaning.hidden ? "" : entry.english;
  title.lang = german ? "de" : "en";
  if (cloze) {
    title.className = "cloze";
    renderGap(title, prompt, answer ? expected : null);
    return;
  }
  title.textContent = article && answer ? entry.german : round.flipped ? expected : prompt;
  const length = article ? entry.german.length : title.textContent.length;
  title.className = isQuiz ? "quiz" : length > 17 ? "long" : length > 11 ? "medium" : "";
  title.classList.toggle("blank", article && !answer);
}

function renderGap(container, prompt, solution) {
  const [before, after] = prompt.split("___");
  const gap = document.createElement("strong");
  gap.className = solution ? "solution" : "gap";
  if (solution) gap.textContent = solution;
  else {
    const label = document.createElement("span");
    label.className = "sr-only";
    label.textContent = "Lücke";
    gap.append(label);
  }
  container.replaceChildren(before, gap, after);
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
  $("#writeActions button").hidden = Boolean(answer);
  $("#characters").hidden = !german;
  $("#hint").disabled = round.hint;
  $("#hint span").textContent = round.hint ? hint.charAt(0) + "…" : "Tipp";
}

function renderChoices({ choices, expected }, answer) {
  const buttons = choices ? quizButtons : articleButtons;
  $("#quizChoices").classList.toggle("long-choices", Boolean(choices?.some((choice) => choice.length > 11)));
  for (const [index, button] of buttons.entries()) {
    if (choices) {
      button.value = choices[index];
      button.querySelector("span").textContent = button.value;
    }
    button.disabled = Boolean(answer);
    button.classList.toggle("correct", Boolean(answer) && button.value === expected);
    button.classList.toggle("wrong", Boolean(answer && !answer.correct && button.value === answer.given));
  }
}

function renderGrammarControls() {
  const options = round.options;
  const cloze = isCloze(options);
  for (const button of grammarTabs.children) {
    button.setAttribute("aria-pressed", String(button.value === options.exercise));
  }
  if (grammarFilter.dataset.kind !== (cloze ? "level" : "topic")) {
    grammarFilter.dataset.kind = cloze ? "level" : "topic";
    grammarFilter.setAttribute("aria-label", cloze ? "Schwierigkeit" : "Thema");
    if (cloze) {
      grammarFilter.replaceChildren(...Array.from(grammarDifficulty.options, (option) => option.cloneNode(true)));
    } else {
      grammarFilter.replaceChildren(new Option("Alle Themen", "Alle"));
      for (const { name } of dictionary.topics) grammarFilter.add(new Option(topicLabel(name), name));
    }
  }
  grammarFilter.value = cloze ? options.difficulty : options.topic;
  $("#inventory").textContent = cloze
    ? grammar[options.exercise].length + " Aufgaben · 3 Stufen"
    : dictionary.topics.length + " Themen · der, die, das";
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

function setShortcut(button, enabled) {
  if (enabled) button.setAttribute("aria-keyshortcuts", button.querySelector("kbd").textContent);
  else button.removeAttribute("aria-keyshortcuts");
}

function renderFeedback(question, answer) {
  const note = $("#feedback");
  note.replaceChildren();
  $("#feedbackActions").hidden = !answer;
  const correction = $("#correction");
  correction.hidden = !canCorrectAnswer(round);
  if (!answer) return;

  setShortcut(correction, mode !== "write");
  setShortcut($("#next"), mode !== "write");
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
  if (mode === "germany" || mode === "article") {
    const line = document.createElement("span");
    const verdict = document.createElement("strong");
    verdict.textContent = answer.correct ? "Richtig!" : "Richtig wäre „" + question.expected + "“.";
    line.append(verdict, " " + (question.entry.explanation ?? articleRules[question.expected]));
    if (mode === "germany") {
      const link = document.createElement("a");
      link.href = question.entry.source;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Quelle ↗";
      line.append(" ", link);
    }
    note.append(line);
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
  if (mode === "article") renderGrammarControls();
  $("#training").hidden = !question;
  $("#results").hidden = Boolean(question);
  $("#grammarNote").hidden = mode !== "article" || !question;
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
  $("#articles").hidden = mode !== "article" || isCloze(round.options);
  $("#quizChoices").hidden = !question.choices;
  if (mode === "write") renderWriting(question, answer);
  if (mode === "article" || mode === "germany") renderChoices(question, answer);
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
    $(".choices:not([hidden]) button").focus();
    // On small screens the previous explanation may have scrolled the question out of view.
    if ($("#training").getBoundingClientRect().top < 0) {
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
  playQuizTone(round.answers[round.index]);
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
    const details = document.createElement("small");
    if (isCloze(round.options)) {
      renderGap(item, prompt, expected);
      details.textContent = "Deine Antwort „" + given + "“ · " + entry.explanation;
      item.append(details);
      return item;
    }
    const solution = document.createElement("strong");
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

for (const button of modeButtons) {
  button.addEventListener("click", () => selectMode(button.value).catch(showLoadError));
}
$("#configure").addEventListener("click", openSettings);
$("#close").addEventListener("click", () => settings.close());
$("#cancel").addEventListener("click", () => settings.close());
topicSelect.addEventListener("change", updateAvailable);
wordTypeSelect.addEventListener("change", updateAvailable);
difficulty.addEventListener("change", updateAvailable);
grammarDifficulty.addEventListener("change", updateAvailable);
grammarExercise.addEventListener("change", () => {
  configureGrammar();
  updateAvailable();
});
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

for (const [key, { name, short }] of Object.entries(grammarExercises)) {
  const button = document.createElement("button");
  button.type = "button";
  button.value = key;
  button.setAttribute("aria-label", name);
  button.textContent = name;
  if (short) {
    const full = document.createElement("span");
    const compact = document.createElement("span");
    full.textContent = name;
    compact.textContent = short;
    button.replaceChildren(full, compact);
  }
  button.addEventListener("click", () => switchGrammar(key));
  grammarTabs.append(button);
  grammarExercise.add(new Option(name, key));
}
grammarFilter.addEventListener("change", () => {
  const filter = isCloze(round.options) ? "difficulty" : "topic";
  startGrammar({ ...round.options, [filter]: grammarFilter.value });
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
for (const button of [...articleButtons, ...quizButtons]) {
  button.addEventListener("click", () => grade(button.value));
}
document.addEventListener("keydown", (event) => {
  if (settings.open) return;
  const inResults = !$("#results").hidden;
  if (!inResults && mode === "write") return;
  const section = inResults ? $("#results") : $("#training");
  if (section.hidden) return;
  const digit = shortcutDigit(event);
  if (!inResults && mode === "math") {
    if (event.repeat && ["Enter", "OK", "8", "9"].includes(event.key)) {
      event.preventDefault();
      return;
    }
    if (!round.answers[round.index]) return handleMathKeys(event, digit);
  }
  if (!digit) return;
  // Several modes share the same numbers. Only activate a visible, enabled action.
  for (const button of section.querySelectorAll(`button[aria-keyshortcuts="${digit}"]:enabled`)) {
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
  if ((mode === "germany" && !quiz) || (mode === "article" && !grammar)) {
    return selectMode(mode).catch(showLoadError);
  }
  location.reload();
});

async function init() {
  restorePreferences();
  $("#loadText").textContent = "Wörter werden geladen …";
  const response = await fetch("dictionary.json?v=c55dbc234aa7dc72b0b0edc5d98be9ff9c582b57");
  if (!response.ok) throw new Error("Wörterbuch · HTTP " + response.status);
  dictionary = await response.json();
  if (!dictionary.entries?.length) throw new Error("Das Wörterbuch ist leer.");

  wordTypeSelect.add(new Option("Alle Wortarten", "Alle"));
  for (const type of dictionary.wordTypes) wordTypeSelect.add(new Option(type, type));

  $("#colors").hidden = false;
  $("#quizSoundControl").hidden = !QuizAudioContext;
  for (const button of modeButtons) button.disabled = false;
  const links = {
    "#vokabelquiz": "vocabulary", "#schreiben": "write", "#karteikarten": "cards",
    "#grammatikquiz": "article", "#artikelquiz": "article", "#deutschlandquiz": "germany", "#rechenquiz": "math",
  };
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

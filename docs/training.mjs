const nounWithArticle = /^(der|die|das)\s+(\S.*)$/i;

export function shortcutDigit(event) {
  if (event.defaultPrevented || event.repeat || event.isComposing ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key && event.key !== "Unidentified") {
    return /^\d$/.test(event.key) ? event.key : undefined;
  }

  // Some TV browsers only report a physical key or a legacy key code.
  const key = /^(?:Digit|Numpad)(\d)$/.exec(event.code);
  if (key) return key[1];
  const code = event.keyCode;
  if (code >= 48 && code <= 57) return String(code - 48);
  if (code >= 96 && code <= 105) return String(code - 96);
}

export const quizFiles = [
  "bundeslaender", "staedte", "fluesse", "persoenlichkeiten",
  "inseln", "berge", "sehenswuerdigkeiten", "geschichte",
  "europaeische_hauptstaedte", "pflanzen_und_blumen", "politik",
  "gesellschaft_und_alltag", "kultur_und_traditionen", "europa_und_eu",
];

export const grammarExercises = {
  definite:   { name: "Bestimmte Artikel", short: "der / die / das" },
  indefinite: { name: "Unbestimmte Artikel", short: "ein / eine" },
  plural:     { name: "Pluralbildung", short: "Plural" },
  verbs:      { name: "Verbkonjugation", short: "Verben" },
  comparison: { name: "Steigerung" },
  opposites:  { name: "Gegensätze" },
  spelling:   { name: "Rechtschreibung", short: "Richtig schreiben" },
  cases:      { name: "Präpositionen & Fälle", short: "Fälle" },
  endings:    { name: "Adjektivendungen", short: "Endungen" },
};

export function isCloze({ mode, exercise = "definite" }) {
  return mode === "article" && exercise !== "definite";
}

export function quizEntries(lists) {
  return lists.flatMap(({ category, questions }) =>
    questions.map((question) => ({ ...question, topic: category })));
}

export function poolFor(entries, options) {
  const { mode, topic, wordType, difficulty = "all" } = options;
  if (isCloze(options)) {
    return entries.filter((entry) => difficulty === "all" || entry.level === difficulty);
  }
  return entries.filter((entry) => {
    if (topic !== "Alle" && entry.topic !== topic) return false;
    if (mode === "germany") return true;
    if (mode === "article") {
      return entry.wordType === "Nomen" && nounWithArticle.test(entry.german);
    }
    return wordType === "Alle" || entry.wordType === wordType;
  });
}

export function questionFor(entry, options) {
  const { mode, direction } = options;
  if (mode === "germany" || isCloze(options)) {
    const choices = shuffle([entry.answer, ...entry.distractors]);
    return { entry, prompt: entry.question ?? entry.prompt, expected: entry.answer, choices };
  }
  if (mode === "article") {
    const [, article, noun] = entry.german.match(nounWithArticle);
    return { entry, prompt: noun, expected: article.toLowerCase() };
  }
  if (direction === "de-en") {
    return { entry, prompt: entry.german, expected: entry.english };
  }
  return { entry, prompt: entry.english, expected: entry.german };
}

function shuffle(items) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function makeQuestions(pool, settings) {
  return shuffle(pool).slice(0, settings.count).map((entry) => questionFor(entry, settings));
}

export function saveAnswer(round, answer) {
  const question = round.questions[round.index];
  if (!question || round.answers.length !== round.index) return false;
  round.answers.push({ question, ...answer });
  if (answer.correct) round.correct++;
  return true;
}

export function canCorrectAnswer({ options, answers, index }) {
  return ["write", "article", "math"].includes(options.mode) && answers[index]?.correct === false;
}

export function reopenQuestion(round) {
  if (!canCorrectAnswer(round)) return false;
  // Only the current miss is discarded. It never added a point.
  round.answers.pop();
  return true;
}

function normalize(text) {
  return text.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");
}

export function checkAnswer({ entry, expected, choices }, given) {
  // Capitalization can be the only difference between two spelling choices.
  if (choices) return given === expected ? "correct" : "wrong";
  const answer = normalize(given);
  const solution = normalize(expected);
  if (answer === solution) return "correct";

  if (entry.wordType === "Nomen" && expected === entry.german) {
    const noun = solution.match(nounWithArticle)?.[2];
    if (noun && (answer === noun || answer.match(nounWithArticle)?.[2] === noun)) {
      return "article";
    }
  }
  return "wrong";
}

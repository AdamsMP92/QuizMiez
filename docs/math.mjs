const operations = {
  add:      { symbol: "+", result: (a, b, c, d) => [a * d + c * b, b * d] },
  subtract: { symbol: "−", result: (a, b, c, d) => [a * d - c * b, b * d] },
  multiply: { symbol: "×", result: (a, b, c, d) => [a * c, b * d] },
  divide:   { symbol: "÷", result: (a, b, c, d) => [a * d, b * c] },
};
const denominatorLimit = { easy: 10, medium: 12, hard: 20 };

function format(n, d, fraction) {
  return (fraction ? n + "/" + d : String(n)).replace(/-/g, "−");
}

// Keep the sign on the numerator. The gcd also reduces zero to 0/1.
function simplify(n, d) {
  if (d < 0) [n, d] = [-n, -d];
  let a = n < 0 ? -n : n;
  let b = d;
  while (b) [a, b] = [b, a % b];
  return format(n / a, d / a, d !== a);
}

function makeQuestion({ operation, kind, difficulty, range }, pick) {
  const fraction = kind === "fraction";
  const easy = difficulty === "easy";
  const hard = difficulty === "hard";
  const maxDenominator = Math.min(range, denominatorLimit[difficulty]);
  const b = fraction ? pick(2, maxDenominator) : 1;
  let d = b;
  if (fraction && !easy) {
    // Sample all denominators except b without a rejection loop.
    d = pick(2, maxDenominator - 1);
    if (d >= b) d++;
  }

  // Keep the selected range meaningful even with small, common denominators.
  const min = fraction || hard ? 1 : easy ? 0 : 2;
  const rightLimit = easy && !fraction ? Math.min(10, range) : range;
  let a = pick(min, range);
  let c = pick(operation === "divide" ? Math.max(1, min) : min, rightLimit);
  if (easy && operation === "subtract" && a < c) [a, c] = [c, a];
  if (hard) {
    if (pick(0, 1)) a = -a;
    if (a > 0 || pick(0, 1)) c = -c;
  }

  const { symbol, result } = operations[operation];
  const right = format(c, d, fraction);
  const prompt = format(a, b, fraction) + " " + symbol + " " + (c < 0 ? "(" + right + ")" : right);
  return {
    left: [a, b], right: [c, d], operator: symbol, split: fraction || operation === "divide",
    prompt, expected: simplify(...result(a, b, c, d)),
  };
}

export function makeMathQuestions(options, random = Math.random) {
  const pick = (min, max) => min + Math.floor(random() * (max - min + 1));
  const seen = new Set();
  return Array.from({ length: options.count }, () => {
    let question = makeQuestion(options, pick);
    // A long round can exceed the number of tasks in a small range.
    for (let i = 0; i < 64 && seen.has(question.prompt); i++) question = makeQuestion(options, pick);
    seen.add(question.prompt);
    return question;
  });
}

function integer(text) {
  const value = text.trim().replace("−", "-");
  if (/^[+-]?\d+$/.test(value)) return BigInt(value);
}

export function checkMathAnswer({ split, expected }, numeratorText = "", denominatorText = "") {
  const n = integer(numeratorText);
  if (n === undefined) {
    const empty = split ? "Bitte Zähler eingeben." : "Bitte Ergebnis eingeben.";
    return { field: "numerator", error: numeratorText.trim() ? "Bitte nur ganze Zahlen eingeben." : empty };
  }
  const d = split ? integer(denominatorText) : BigInt(1);
  if (d === undefined) {
    return { field: "denominator", error: denominatorText.trim() ? "Bitte nur ganze Zahlen eingeben." : "Bitte Nenner eingeben." };
  }
  if (!d) return { field: "denominator", error: "Der Nenner darf nicht 0 sein." };

  const given = format(n, d, split);
  const value = simplify(n, d);
  return { correct: value === expected, given, reduced: given === value || d === BigInt(1) };
}

// Stops the AI from inventing facts.
// An AI answer is only accepted if every number and every name in it can be found in the facts we gave it.

const NUMBER_WORDS =
  /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|fifty|hundred|thousand|twice|double|triple|half|dozen)\b/gi;

// Words that may start with a capital letter in the middle of a sentence without being a name.
const OK_CAPITALS = new Set(["i", "ok", "t20", "odi"]);

export function isGrounded(answer: string, facts: unknown, question = "") {
  const allowedText = `${JSON.stringify(facts)} ${question}`.toLowerCase();

  // 1. Every number in the answer must be in the facts (or the question).
  const numbers = answer.match(/\d+(\.\d+)?/g) ?? [];
  if (numbers.some((number) => !allowedText.match(new RegExp(`(^|[^\\d.])${number.replace(".", "\\.")}($|[^\\d])`)))) return false;

  // 2. Spelled-out numbers ("seventy") are not allowed unless the facts or question have them.
  const words = answer.match(NUMBER_WORDS) ?? [];
  if (words.some((word) => !allowedText.includes(word.toLowerCase()))) return false;

  // 3. Every capitalised word inside a sentence (a name) must be in the facts.
  for (const sentence of answer.split(/(?<=[.!?])\s+/)) {
    const insideWords = sentence.split(/\s+/).slice(1); // the first word is always capitalised
    for (const raw of insideWords) {
      const word = raw.replace(/[^A-Za-z0-9]/g, "");
      if (/^[A-Z][a-z]+$/.test(word) && !OK_CAPITALS.has(word.toLowerCase()) && !allowedText.includes(word.toLowerCase())) {
        return false;
      }
    }
  }
  return true;
}

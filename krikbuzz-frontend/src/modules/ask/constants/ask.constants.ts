export const QUESTION_IDEAS = [
  "What's the score?",
  "Who is the top scorer?",
  "Who is the best bowler?",
  "How many sixes so far?",
  "What happened on the last ball?",
  "What is the run rate?",
];
export const MAX_QUESTION_LENGTH = 300;
export const HISTORY_KEY = "krikbuzz:ask-history";
export const MAX_HISTORY = 20;

export const CAN_ANSWER = ["The score and the target", "Run rate and wickets", "Top scorer and best bowler", "Fours, sixes and extras", "The last ball", "How a named player is doing"];
export const CANNOT_ANSWER = ["Who will win (no guessing)", "Weather or the pitch", "Other matches or past seasons", "Anything not in this match's data"];

export const SOURCE_TEXT = { data: "From the match data", ai: "Worded by AI, checked against the match data", refused: "Not in the match data" } as const;

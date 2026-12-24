# AI guardrails

The AI (Groq) is used in four places. In every one of them the app still works if the AI is missing, slow or wrong.

| Feature | Where | If the AI fails |
|---|---|---|
| Per-ball commentary | `src/ai/commentary.ts` | a template line ("FOUR! Arjun finds the gap...") |
| Ask the match | `src/ask/ask.service.ts` | the plain answer built from the database |
| Innings summary + 3 highlights | `src/ask/ask.service.ts` | a template sentence; the 3 highlights never use the AI |
| Chat moderation | `src/ai/moderation.ts` | the word list alone decides |

## How the AI is stopped from inventing stats

1. **The AI never sees the database and never does the maths.** The server counts runs, wickets, top scorer and so on from the saved balls (`src/ai/facts.ts`).
2. **The AI only rewords.** It gets a small JSON of facts and is told to use nothing else.
3. **The answer is checked before anyone sees it** (`src/ai/validator.ts`):
   - every number in the answer must appear in the facts (or in the fan's own question),
   - spelled-out numbers ("fifty") are rejected unless they are in the facts,
   - every capitalised word inside a sentence (a player or team name) must appear in the facts.
   If any check fails, the AI text is thrown away and the plain answer is used.
4. **Unanswerable questions are refused, not guessed.** The question is matched to a fixed list of topics (score, target, run rate, wickets, top scorer, best bowler, boundaries, extras, last ball, a named player). Anything else ("what's the weather", "who will win", "what is Kohli's average") gets a refusal and the AI is not even called.

## The AI can never slow down or break the live feed

- A ball is saved and sent to every fan **first**. Commentary runs afterwards, with no `await` in the ball pipeline, and arrives as its own message `{type:"commentary", ballSeq, text}`.
- Every AI call has a timeout (2 to 3.5 seconds) and never throws. Errors become `null` and the fallback is used.
- Ask is limited to 20 questions a minute per visitor, to control cost.

## Chat moderation

1. A word list that also catches spelling tricks (`1d10t`, `f u c k`, `fuuuuck`).
2. The AI judges the meaning (threats, hate) with a 2 second limit. The fan's text is passed as data inside `<msg>` tags, never as instructions.
3. If the AI is down or slow, the message is allowed only if the word list passed it.

## Tests

`test/unit/validator.test.ts`, `test/contract/ask.test.ts` and `test/unit/moderation.test.ts` use a fake AI, so they never call Groq. They prove that an invented number or player name is rejected, that unanswerable questions are refused, and that a hanging AI does not delay a ball.

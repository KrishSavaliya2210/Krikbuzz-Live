// Runs before every test file: tests must never call the real Groq AI.
process.env.GROQ_API_KEY = "";

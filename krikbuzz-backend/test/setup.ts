// Runs before every test file: tests must never call the real Groq AI.
process.env.GROQ_API_KEY = "";
// ...and never use a real Redis unless a test asks for it.
process.env.REDIS_URL = "";

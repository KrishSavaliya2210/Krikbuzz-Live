import { config } from "../config.js";

// Asks the Groq AI one question and returns its answer text.
// It NEVER throws: if there is no key, the AI is slow, or anything fails, it returns null,
// and the caller uses its own fallback. The app must keep working without the AI.
export async function askGroq(
  system: string,
  user: string,
  options: { json?: boolean; timeoutMs?: number; maxTokens?: number } = {},
): Promise<string | null> {
  if (!config.groqKey) return null;

  // gpt-oss models "think" first and the thinking counts against max_tokens, so give them extra room.
  const thinks = config.groqModel.includes("gpt-oss");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 3000); // give up when it is too slow

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${config.groqKey}` },
      body: JSON.stringify({
        model: config.groqModel,
        temperature: 0.2,
        max_tokens: (options.maxTokens ?? 200) + (thinks ? 400 : 0),
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        ...(thinks ? { reasoning_effort: "low" } : {}),
        ...(options.json ? { response_format: { type: "json_object" } } : {}),
      }),
    });

    if (!response.ok) return null;
    const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    return data.choices?.[0]?.message?.content?.trim() ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

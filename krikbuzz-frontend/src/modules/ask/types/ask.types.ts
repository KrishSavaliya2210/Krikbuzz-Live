export type AskAnswer = { answer: string; source: "ai" | "data" | "refused" };
export type AskItem = { id: string; question: string; answer: AskAnswer };

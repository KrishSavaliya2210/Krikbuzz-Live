export type User = { id: string; role: "fan" | "admin"; name: string };
export type AuthBody = { email: string; password: string; name?: string };
export type AuthResult = { token: string; user: User };

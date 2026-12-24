import { apiFetch } from "../../../lib/api";
import type { AuthBody, AuthResult, User } from "../types/auth.types";

export const login = (body: AuthBody) => apiFetch<AuthResult>("/auth/login", { method: "POST", body });
export const signup = (body: AuthBody) => apiFetch<AuthResult>("/auth/signup", { method: "POST", body });
export const getMe = () => apiFetch<{ user: User }>("/auth/me").then((data) => data.user);
